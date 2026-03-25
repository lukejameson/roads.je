import type { PageServerLoad } from "./$types";
import { env } from "$env/dynamic/public";
import {
  db,
  officialClosures,
  officialSigns,
  userClosures,
  photos,
  votes,
  officialClosureVotes,
  siteSettings,
  busStops,
  busRoutes,
  roadRestrictions,
  schoolZones,
  roadEmbargos,
} from "$lib/server/db";
import { and, eq, gte, lte, or, isNull, ne, sql, inArray } from "drizzle-orm";
import {
  refreshOfficialClosures,
  refreshOfficialSigns,
  isCacheValid,
} from "$lib/server/arcgis";
import { getCached } from "$lib/server/cache";
import type { VoteType } from "$lib/types";
import {
  shouldFilterFinishedOfficialClosure,
  shouldFilterFinishedOfficialSign,
} from "$lib/types";

// Default layer visibility settings
const DEFAULT_LAYER_VISIBILITY = {
  busStops: false,
  busRoutes: false,
  roadRestrictions: false,
  schoolZones: false,
  roadEmbargos: false,
};

interface LayerVisibility {
  busStops: boolean;
  busRoutes: boolean;
  roadRestrictions: boolean;
  schoolZones: boolean;
  roadEmbargos: boolean;
}

export const load: PageServerLoad = async ({
  url,
  locals,
  getClientAddress,
}) => {
  // Get date range from URL or use defaults (just today by default)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let dateFrom =
    url.searchParams.get("dateFrom") || today.toISOString().split("T")[0];
  let dateTo =
    url.searchParams.get("dateTo") || today.toISOString().split("T")[0];

  // Validate date range (max 30 days to prevent hitting ArcGIS 2000 data point limit)
  const validateFromDate = new Date(dateFrom);
  const validateToDate = new Date(dateTo);
  const daysDiff = Math.ceil(
    (validateToDate.getTime() - validateFromDate.getTime()) /
      (1000 * 60 * 60 * 24),
  );

  if (daysDiff > 30) {
    // Cap the date range to 30 days from dateFrom
    const cappedToDate = new Date(validateFromDate);
    cappedToDate.setDate(validateFromDate.getDate() + 30);
    dateTo = cappedToDate.toISOString().split("T")[0];
    console.warn(
      `[Page Server] Date range exceeded 30 days, capping dateTo to ${dateTo}`,
    );
  }

  // Get user and IP for vote lookup
  const user = locals.user;
  const ip = getClientAddress();

  // Check if cache is valid for this date range, refresh if needed
  const cacheValid = await isCacheValid(dateFrom, dateTo);
  if (!cacheValid) {
    console.log(
      `[Page Server] Cache invalid for ${dateFrom} to ${dateTo}, refreshing ArcGIS data...`,
    );
    await Promise.all([
      refreshOfficialClosures(dateFrom, dateTo),
      refreshOfficialSigns(dateFrom, dateTo),
    ]);
  }

  // Build date filter conditions
  // fromDate at start of day (00:00:00)
  const fromDate = new Date(dateFrom);
  fromDate.setHours(0, 0, 0, 0);
  // toDate at end of day (23:59:59) to include all closures starting that day
  const toDate = new Date(dateTo);
  toDate.setHours(23, 59, 59, 999);

  // Cache key based on date range
  const cacheKey = `closures:${dateFrom}:${dateTo}`;

  // Run all database queries in parallel for speed (cached for 2 minutes)
  // Closure data doesn't change frequently, so longer cache is safe
  const [
    officialData,
    signsData,
    userData,
    allPhotos,
    allVotes,
    allOfficialVotes,
    layerSetting,
  ] = await getCached(
    cacheKey,
    async () => {
      return Promise.all([
        // Official closures - select only columns needed for map rendering
        db
          .select({
            id: officialClosures.id,
            jobId: officialClosures.jobId,
            geometry: officialClosures.geometry,
            type: officialClosures.type,
            workType: officialClosures.workType,
            location: officialClosures.location,
            startDate: officialClosures.startDate,
            endDate: officialClosures.endDate,
            status: officialClosures.status,
            promoter: officialClosures.promoter,
            description: officialClosures.description,
            authority: officialClosures.authority,
            tia: officialClosures.tia,
            timing: officialClosures.timing,
            info: officialClosures.info,
            projId: officialClosures.projId,
          })
          .from(officialClosures)
          .where(
            and(
              or(
                isNull(officialClosures.endDate),
                gte(officialClosures.endDate, fromDate),
              ),
              or(
                isNull(officialClosures.startDate),
                lte(officialClosures.startDate, toDate),
              ),
            ),
          ),

        // Official signs - select only columns needed for map rendering
        db
          .select({
            id: officialSigns.id,
            jobId: officialSigns.jobId,
            longitude: officialSigns.longitude,
            latitude: officialSigns.latitude,
            signType: officialSigns.signType,
            startDate: officialSigns.startDate,
            endDate: officialSigns.endDate,
            status: officialSigns.status,
          })
          .from(officialSigns)
          .where(
            and(
              or(
                isNull(officialSigns.endDate),
                gte(officialSigns.endDate, fromDate),
              ),
              or(
                isNull(officialSigns.startDate),
                lte(officialSigns.startDate, toDate),
              ),
            ),
          ),

        // User closures - select only columns needed for map rendering
        db
          .select({
            id: userClosures.id,
            latitude: userClosures.latitude,
            longitude: userClosures.longitude,
            type: userClosures.type,
            severity: userClosures.severity,
            description: userClosures.description,
            startTime: userClosures.startTime,
            endTime: userClosures.endTime,
            status: userClosures.status,
            trustScore: userClosures.trustScore,
          })
          .from(userClosures)
          .where(
            and(
              ne(userClosures.status, "hidden"),
              or(
                isNull(userClosures.endTime),
                gte(userClosures.endTime, fromDate),
              ),
              lte(userClosures.startTime, toDate),
            ),
          ),

        // All photos (we'll filter in JS - faster than waiting for userIds)
        db.select().from(photos),

        // All user closure vote counts
        db
          .select({
            visitorId: votes.userClosureId,
            voteType: votes.voteType,
            count: sql<number>`count(*)::int`,
          })
          .from(votes)
          .groupBy(votes.userClosureId, votes.voteType),

        // All official closure vote counts
        db
          .select({
            closureId: officialClosureVotes.officialClosureId,
            voteType: officialClosureVotes.voteType,
            count: sql<number>`count(*)::int`,
          })
          .from(officialClosureVotes)
          .groupBy(
            officialClosureVotes.officialClosureId,
            officialClosureVotes.voteType,
          ),

        // Layer visibility settings
        db
          .select()
          .from(siteSettings)
          .where(eq(siteSettings.key, "layer_visibility"))
          .then((rows) => rows[0]),
      ]);
    },
    120 * 1000, // 2 minute cache - closure data is relatively static
  );

  // Get layer visibility
  const visibility =
    (layerSetting?.value as LayerVisibility) || DEFAULT_LAYER_VISIBILITY;

  // Fetch enabled reference layers in parallel
  const referenceLayerPromises: Promise<void>[] = [];
  const referenceLayers: {
    visibility: LayerVisibility;
    busStops?: any[];
    busRoutes?: any[];
    roadRestrictions?: any[];
    schoolZones?: any[];
    roadEmbargos?: any[];
  } = { visibility };

  if (visibility.busStops) {
    referenceLayerPromises.push(
      db
        .select()
        .from(busStops)
        .then((data) => {
          referenceLayers.busStops = data;
        }),
    );
  }

  if (visibility.busRoutes) {
    referenceLayerPromises.push(
      db
        .select()
        .from(busRoutes)
        .then((data) => {
          referenceLayers.busRoutes = data;
        }),
    );
  }

  if (visibility.roadRestrictions) {
    referenceLayerPromises.push(
      db
        .select()
        .from(roadRestrictions)
        .then((data) => {
          referenceLayers.roadRestrictions = data;
        }),
    );
  }

  if (visibility.schoolZones) {
    referenceLayerPromises.push(
      db
        .select()
        .from(schoolZones)
        .then((data) => {
          referenceLayers.schoolZones = data;
        }),
    );
  }

  if (visibility.roadEmbargos) {
    referenceLayerPromises.push(
      db
        .select()
        .from(roadEmbargos)
        .then((data) => {
          referenceLayers.roadEmbargos = data;
        }),
    );
  }

  await Promise.all(referenceLayerPromises);

  // Build lookup maps for O(1) access
  const photosByClosureId = new Map<string, typeof allPhotos>();
  for (const photo of allPhotos) {
    if (photo.userClosureId) {
      const existing = photosByClosureId.get(photo.userClosureId) || [];
      existing.push(photo);
      photosByClosureId.set(photo.userClosureId, existing);
    }
  }

  const votesByClosureId = new Map<string, typeof allVotes>();
  for (const vote of allVotes) {
    const existing = votesByClosureId.get(vote.visitorId) || [];
    existing.push(vote);
    votesByClosureId.set(vote.visitorId, existing);
  }

  // Build lookup map for official closure votes
  const officialVotesByClosureId = new Map<string, typeof allOfficialVotes>();
  for (const vote of allOfficialVotes) {
    const existing = officialVotesByClosureId.get(vote.closureId) || [];
    existing.push(vote);
    officialVotesByClosureId.set(vote.closureId, existing);
  }

  // Query user's own votes for user closures (not cached - user-specific)
  const userVoteMap = new Map<string, VoteType>();
  if (userData.length > 0) {
    const closureIds = userData.map((c) => c.id);
    const userVoteConditions = user
      ? or(
          and(
            inArray(votes.userClosureId, closureIds),
            eq(votes.userId, user.id),
          ),
          and(
            inArray(votes.userClosureId, closureIds),
            eq(votes.ipAddress, ip),
          ),
        )
      : and(inArray(votes.userClosureId, closureIds), eq(votes.ipAddress, ip));

    const userVotes = await db
      .select({
        userClosureId: votes.userClosureId,
        voteType: votes.voteType,
      })
      .from(votes)
      .where(userVoteConditions);

    for (const v of userVotes) {
      userVoteMap.set(v.userClosureId, v.voteType as VoteType);
    }
  }

  // Filter out official closures with status="Finished" (truly complete, shouldn't be shown)
  const filteredOfficialData = officialData.filter((closure) => {
    return !shouldFilterFinishedOfficialClosure(closure);
  });

  // Filter out official signs with status="Finished" (work complete, signs should be removed)
  const filteredSignsData = signsData.filter((sign) => {
    return !shouldFilterFinishedOfficialSign(sign);
  });

  // Query user's own votes for official closures (not cached - user-specific)
  const officialUserVoteMap = new Map<string, VoteType>();
  if (filteredOfficialData.length > 0) {
    const officialIds = filteredOfficialData.map((c) => c.id);
    const officialUserVoteConditions = user
      ? or(
          and(
            inArray(officialClosureVotes.officialClosureId, officialIds),
            eq(officialClosureVotes.userId, user.id),
          ),
          and(
            inArray(officialClosureVotes.officialClosureId, officialIds),
            eq(officialClosureVotes.ipAddress, ip),
          ),
        )
      : and(
          inArray(officialClosureVotes.officialClosureId, officialIds),
          eq(officialClosureVotes.ipAddress, ip),
        );

    const officialUserVotes = await db
      .select({
        officialClosureId: officialClosureVotes.officialClosureId,
        voteType: officialClosureVotes.voteType,
      })
      .from(officialClosureVotes)
      .where(officialUserVoteConditions);

    for (const v of officialUserVotes) {
      officialUserVoteMap.set(v.officialClosureId, v.voteType as VoteType);
    }
  }

  // Combine user closures with photos and votes using lookup maps
  const userClosuresWithData = userData.map((closure) => {
    const closurePhotos = (photosByClosureId.get(closure.id) || []).map(
      (p) => ({ id: p.id, url: `/storage/photos/${p.filename}` }),
    );

    const closureVotes = votesByClosureId.get(closure.id) || [];
    const voteCounts = {
      confirm: closureVotes.find((v) => v.voteType === "confirm")?.count || 0,
      dispute: closureVotes.find((v) => v.voteType === "dispute")?.count || 0,
      resolved: closureVotes.find((v) => v.voteType === "resolved")?.count || 0,
    };

    return {
      ...closure,
      photos: closurePhotos,
      voteCounts,
      userVote: userVoteMap.get(closure.id),
    };
  });

  // Combine official closures with vote data (using filtered data)
  const officialClosuresWithData = filteredOfficialData.map((closure) => {
    const closureVotes = officialVotesByClosureId.get(closure.id) || [];
    const voteCounts = {
      confirm: closureVotes.find((v) => v.voteType === "confirm")?.count || 0,
      dispute: closureVotes.find((v) => v.voteType === "dispute")?.count || 0,
      resolved: closureVotes.find((v) => v.voteType === "resolved")?.count || 0,
    };

    return {
      ...closure,
      voteCounts,
      userVote: officialUserVoteMap.get(closure.id),
    };
  });

  // Deduplicate official closures by jobId and by work fingerprint
  // Multiple road segments or date ranges for the same work should be merged
  const deduplicatedOfficialClosures = [];
  const jobIdMap = new Map<string, (typeof officialClosuresWithData)[0]>();
  const workFingerprintMap = new Map<
    string,
    (typeof officialClosuresWithData)[0]
  >();

  // Helper to create a unique fingerprint for the same work
  const getWorkFingerprint = (
    closure: (typeof officialClosuresWithData)[0],
  ): string => {
    return [
      closure.location?.trim().toLowerCase() || "",
      closure.description?.trim().toLowerCase() || "",
      closure.workType?.trim().toLowerCase() || "",
      closure.promoter?.trim().toLowerCase() || "",
    ].join("|");
  };

  // Helper to merge geometries
  const mergeGeometries = (existing: any, newGeom: any) => {
    if (!existing.geometry || !newGeom) return;

    const existingGeom = existing.geometry as any;

    // Convert single LineString to MultiLineString if needed
    if (existingGeom.type === "LineString") {
      existingGeom.type = "MultiLineString";
      existingGeom.coordinates = [existingGeom.coordinates];
    }

    // Add the new segment to the MultiLineString
    if (newGeom.type === "LineString") {
      existingGeom.coordinates.push(newGeom.coordinates);
    } else if (newGeom.type === "MultiLineString") {
      existingGeom.coordinates.push(...newGeom.coordinates);
    }
  };

  // Helper to merge date ranges (keep earliest start, latest end)
  const mergeDateRanges = (existing: any, closure: any) => {
    if (closure.startDate) {
      const existingStart = existing.startDate
        ? new Date(existing.startDate)
        : null;
      const newStart = new Date(closure.startDate);
      if (!existingStart || newStart < existingStart) {
        existing.startDate = closure.startDate;
      }
    }
    if (closure.endDate) {
      const existingEnd = existing.endDate ? new Date(existing.endDate) : null;
      const newEnd = new Date(closure.endDate);
      if (!existingEnd || newEnd > existingEnd) {
        existing.endDate = closure.endDate;
      }
    }
  };

  // Helper to merge vote counts
  const mergeVotes = (existing: any, closure: any) => {
    existing.voteCounts.confirm += closure.voteCounts.confirm;
    existing.voteCounts.dispute += closure.voteCounts.dispute;
    existing.voteCounts.resolved += closure.voteCounts.resolved;
  };

  // Helper to get closure priority (lower = higher priority)
  // Road closures: 0, Others: 1, Diversions: 2
  const getClosurePriority = (closure: any): number => {
    const workType = closure.workType?.toLowerCase() || "";
    if (workType.includes("closure") && !workType.includes("diversion"))
      return 0;
    if (workType.includes("diversion")) return 2;
    return 1;
  };

  // Sort closures in place to prioritize road closures over diversions
  officialClosuresWithData.sort(
    (a, b) => getClosurePriority(a) - getClosurePriority(b),
  );

  // Track which closures have been added to avoid duplicates
  const addedClosureIds = new Set<string>();
  // Track closures that weren't added to any map (need to be included separately)
  const unmappedClosures: typeof officialClosuresWithData = [];

  for (const closure of officialClosuresWithData) {
    let merged = false;
    let addedToMap = false;

    // Try to merge by jobId first (same job, different road segments)
    if (closure.jobId) {
      const existing = jobIdMap.get(closure.jobId);
      if (existing) {
        mergeGeometries(existing, closure);
        mergeDateRanges(existing, closure);
        mergeVotes(existing, closure);
        merged = true;
      } else {
        // First occurrence with this jobId - add to tracking map
        jobIdMap.set(closure.jobId, closure);
        addedToMap = true;
      }
    }

    // If not merged by jobId, try to merge by work fingerprint (same work, different date ranges)
    if (!merged) {
      const fingerprint = getWorkFingerprint(closure);
      // Skip fingerprint merge if fingerprint is empty or just separators
      if (fingerprint.length > 3) {
        const existing = workFingerprintMap.get(fingerprint);
        if (existing) {
          mergeGeometries(existing, closure);
          mergeDateRanges(existing, closure);
          mergeVotes(existing, closure);
          merged = true;
        } else {
          // New unique closure - add to fingerprint tracking map
          workFingerprintMap.set(fingerprint, closure);
          addedToMap = true;
        }
      }
    }

    // If closure wasn't merged into another AND wasn't added to any map, track it separately
    if (!merged && !addedToMap) {
      unmappedClosures.push(closure);
    }
  }

  // Build final array from both maps, avoiding duplicates
  for (const closure of jobIdMap.values()) {
    deduplicatedOfficialClosures.push(closure);
    addedClosureIds.add(closure.id);
  }

  for (const closure of workFingerprintMap.values()) {
    if (!addedClosureIds.has(closure.id)) {
      deduplicatedOfficialClosures.push(closure);
      addedClosureIds.add(closure.id);
    }
  }

  // Add unmapped closures (those without jobId and with short fingerprints)
  for (const closure of unmappedClosures) {
    if (!addedClosureIds.has(closure.id)) {
      deduplicatedOfficialClosures.push(closure);
    }
  }

  // Get optional center coordinates from URL (for share links)
  const centerLat = url.searchParams.get("lat")
    ? parseFloat(url.searchParams.get("lat")!)
    : null;
  const centerLng = url.searchParams.get("lng")
    ? parseFloat(url.searchParams.get("lng")!)
    : null;
  const centerZoom = url.searchParams.get("zoom")
    ? parseFloat(url.searchParams.get("zoom")!)
    : null;

  return {
    officialClosures: deduplicatedOfficialClosures,
    officialSigns: filteredSignsData,
    userClosures: userClosuresWithData,
    referenceLayers,
    dateFrom,
    dateTo,
    centerLat,
    centerLng,
    centerZoom,
  };
};
