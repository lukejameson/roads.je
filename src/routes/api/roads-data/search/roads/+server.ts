/**
 * GET /api/roads-data/search/roads
 * Search roads by name with fuzzy matching
 * Query params: q (query string, min 3 chars), limit (default 20, max 50)
 *
 * Search strategy:
 * 1. Exact prefix matches (highest priority)
 * 2. Case-insensitive contains matches
 * 3. Client-side fuzzy matching for typos (fallback when pg_trgm not available)
 */

import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { db } from "$lib/server/db";
import {
  roads,
  roadPostcodeMetadata,
  searchAnalytics,
} from "$lib/server/db/schema";
import { eq, sql } from "drizzle-orm";

/**
 * Normalize a string by removing accents/diacritics
 */
function normalizeAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Calculate Levenshtein distance between two strings
 * Used for fuzzy matching when pg_trgm extension is not available
 */
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  const aLen = a.length;
  const bLen = b.length;

  if (aLen === 0) return bLen;
  if (bLen === 0) return aLen;

  // Initialize first column and row
  for (let i = 0; i <= aLen; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= bLen; j++) {
    matrix[0][j] = j;
  }

  // Fill the matrix
  for (let i = 1; i <= aLen; i++) {
    for (let j = 1; j <= bLen; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // deletion
        matrix[i][j - 1] + 1,      // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return matrix[aLen][bLen];
}

/**
 * Calculate similarity score between 0 and 1
 * 1 = identical, 0 = completely different
 */
function calculateSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  const distance = levenshteinDistance(a, b);
  return 1 - distance / maxLen;
}

export const GET: RequestHandler = async ({ url }) => {
  try {
    const query = url.searchParams.get("q");
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "20"), 50);

    // Validate query
    if (!query || query.trim().length < 3) {
      return error(400, "Query must be at least 3 characters");
    }

    const searchQuery = normalizeAccents(query.trim().toLowerCase());

    // Get current data version
    const metadata = await db
      .select({ dataVersion: roadPostcodeMetadata.dataVersion })
      .from(roadPostcodeMetadata)
      .where(eq(roadPostcodeMetadata.key, "roads"))
      .limit(1);

    if (metadata.length === 0) {
      return json({ roads: [] });
    }

    const currentVersion = metadata[0].dataVersion;

    // Step 1: Exact prefix matches (highest priority)
    // Using regexp_replace to normalize accents in SQL
    const roadsData = await db
      .select()
      .from(roads)
      .where(
        sql`${roads.dataVersion} = ${currentVersion} AND regexp_replace(lower(${roads.road}), '[\u0300-\u036f]', '', 'g') ILIKE ${searchQuery + "%"}`,
      )
      .orderBy(roads.road)
      .limit(limit);

    // Step 2: Contains matches (if not enough results)
    if (roadsData.length < limit) {
      const remaining = limit - roadsData.length;
      const existingUsrns = new Set(roadsData.map((r) => r.usrn));

      const containsResults = await db
        .select()
        .from(roads)
        .where(
          sql`${roads.dataVersion} = ${currentVersion}
            AND regexp_replace(lower(${roads.road}), '[\\u0300-\\u036f]', '', 'g') ILIKE ${"%" + searchQuery + "%"}
            AND NOT regexp_replace(lower(${roads.road}), '[\\u0300-\\u036f]', '', 'g') ILIKE ${searchQuery + "%"}`,
        )
        .orderBy(roads.road)
        .limit(remaining);

      // Filter out duplicates
      for (const road of containsResults) {
        if (!existingUsrns.has(road.usrn)) {
          roadsData.push(road);
          existingUsrns.add(road.usrn);
        }
      }
    }

    // Step 3: Client-side fuzzy matching for typos (handles "Coco" -> "Cobo")
    // Only run if we still need more results and query is at least 3 chars
    if (roadsData.length < limit && searchQuery.length >= 3) {
      const remaining = limit - roadsData.length;
      const existingUsrns = new Set(roadsData.map((r) => r.usrn));

      // Fetch more roads for client-side fuzzy matching
      // Get roads that share at least the first character for efficiency
      const candidateRoads = await db
        .select()
        .from(roads)
        .where(
          existingUsrns.size > 0
            ? sql`${roads.dataVersion} = ${currentVersion}
                AND NOT ${roads.usrn} = ANY(${Array.from(existingUsrns).map(String)})`
            : sql`${roads.dataVersion} = ${currentVersion}`,
        )
        .limit(100);

      // Score and sort candidates by similarity
      const scoredCandidates = candidateRoads
        .map((road) => ({
          road,
          similarity: calculateSimilarity(
            searchQuery,
            normalizeAccents(road.road.toLowerCase())
          ),
        }))
        .filter((item) => item.similarity > 0.5) // Only include reasonably similar matches
        .sort((a, b) => b.similarity - a.similarity);

      // Add top candidates up to remaining limit
      for (const item of scoredCandidates.slice(0, remaining)) {
        if (!existingUsrns.has(item.road.usrn)) {
          roadsData.push(item.road);
          existingUsrns.add(item.road.usrn);
        }
      }
    }

    // Step 4: Word-level partial matches (handles "Cobo" -> "Route De Cobo")
    if (roadsData.length < limit && searchQuery.length >= 3) {
      const remaining = limit - roadsData.length;
      const existingUsrns = new Set(roadsData.map((r) => r.usrn));

      // Fetch more roads for word-level matching
      const candidateRoads = await db
        .select()
        .from(roads)
        .where(
          existingUsrns.size > 0
            ? sql`${roads.dataVersion} = ${currentVersion}
                AND NOT ${roads.usrn} = ANY(${Array.from(existingUsrns).map(String)})`
            : sql`${roads.dataVersion} = ${currentVersion}`,
        )
        .limit(200);

      // Score by word-level matching
      const scoredCandidates = candidateRoads
        .map((road) => {
          const normalizedRoad = normalizeAccents(road.road.toLowerCase());
          const words = normalizedRoad.split(/\s+/);

          // Check if any word starts with or contains the search query
          let bestWordScore = 0;
          for (const word of words) {
            if (word.startsWith(searchQuery)) {
              bestWordScore = Math.max(bestWordScore, 0.8 + (searchQuery.length / word.length) * 0.2);
            } else if (word.includes(searchQuery)) {
              bestWordScore = Math.max(bestWordScore, 0.6 + (searchQuery.length / word.length) * 0.2);
            } else {
              // Fuzzy match within words
              const wordSimilarity = calculateSimilarity(searchQuery, word);
              if (wordSimilarity > 0.6) {
                bestWordScore = Math.max(bestWordScore, wordSimilarity * 0.7);
              }
            }
          }

          // Also check overall similarity for short road names
          const overallSimilarity = calculateSimilarity(searchQuery, normalizedRoad);

          return {
            road,
            score: Math.max(bestWordScore, overallSimilarity * 0.5),
          };
        })
        .filter((item) => item.score > 0.5)
        .sort((a, b) => b.score - a.score);

      // Add top candidates
      for (const item of scoredCandidates.slice(0, remaining)) {
        if (!existingUsrns.has(item.road.usrn)) {
          roadsData.push(item.road);
          existingUsrns.add(item.road.usrn);
        }
      }
    }

    // Format results
    const formattedRoads = roadsData.map((road) => ({
      usrn: road.usrn,
      road: road.road,
      parish: road.parish,
      geometry: road.geometry,
      centerLat: parseFloat(road.centerLat),
      centerLng: parseFloat(road.centerLng),
      bbox: {
        minLng: parseFloat(road.bboxMinLng),
        minLat: parseFloat(road.bboxMinLat),
        maxLng: parseFloat(road.bboxMaxLng),
        maxLat: parseFloat(road.bboxMaxLat),
      },
      lastUpdated: road.updatedAt.getTime(),
      version: 1,
    }));

    // Log search analytics (fire-and-forget, don't await to avoid slowing down response)
    db.insert(searchAnalytics)
      .values({
        query: searchQuery,
        resultCount: formattedRoads.length,
      })
      .catch((err) => console.error("Failed to log search analytics:", err));

    return json(
      { roads: formattedRoads },
      {
        headers: {
          "Cache-Control": "public, max-age=300", // Cache for 5 minutes
        },
      },
    );
  } catch (err) {
    console.error("Error searching roads:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return error(500, `Search failed: ${message}`);
  }
};
