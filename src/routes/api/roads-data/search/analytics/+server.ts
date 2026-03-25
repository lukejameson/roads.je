/**
 * POST /api/roads-data/search/analytics
 * Log search analytics for tracking searches that return no results
 */

import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { db } from "$lib/server/db";
import { searchAnalytics } from "$lib/server/db/schema";

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { query, resultCount } = body;

    // Validate input
    if (typeof query !== "string" || query.length === 0) {
      return error(400, "Invalid query");
    }

    // Insert analytics record
    await db.insert(searchAnalytics).values({
      query: query.trim(),
      resultCount: resultCount || 0,
    });

    return json({ success: true });
  } catch (err) {
    console.error("Error logging search analytics:", err);
    // Return success anyway to not break the client
    return json({ success: false });
  }
};
