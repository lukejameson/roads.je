import {
  db,
  officialClosures,
  officialSigns,
  apiCache,
  busStops,
  busRoutes,
  roadRestrictions,
  schoolZones,
  roadEmbargos,
  adhocNotices,
  type NewOfficialClosure,
  type NewOfficialSign,
  type NewBusStop,
  type NewBusRoute,
  type NewRoadRestriction,
  type NewSchoolZone,
  type NewRoadEmbargo,
  type NewAdhocNotice,
} from "./db";
import { eq, lt, notInArray, sql } from "drizzle-orm";
import { config } from "./env";
import proj4 from "proj4";

// Jersey ArcGIS API returns coordinates in Jersey Grid (EPSG:3109)
// We need to transform to WGS84 for storage and display
// Jersey Transverse Mercator projection
const JERSEY_GRID =
  "+proj=tmerc +lat_0=49.225 +lon_0=-2.135 +k=0.9999999 +x_0=40000 +y_0=70000 +ellps=WGS84 +units=m +no_defs";
const WGS84 = "EPSG:4326";

// Register the projection
proj4.defs("EPSG:3109", JERSEY_GRID);

// Request deduplication - track in-flight refresh operations
const inFlightRefreshes = new Map<string, Promise<void>>();

// ArcGIS API field names for Layer 3 (line geometry - road segments) - Jersey
interface ArcGISFeature {
  attributes: {
    FID: number;
    JOBID: string | null; // Job ID to link with signs
    S_DATE: string | null; // Format: "YYYYMMDD HHMM"
    E_DATE: string | null; // Format: "YYYYMMDD HHMM"
    STATUS: string | null;
    Type: string | null;
    Location: string | null;
    Promoter: string | null;
    WorkType: string | null;
    Authority: string | null;
    TIA: string | null;
    Timing: string | null;
    DESCRIPT: string | null;
    PROJID: string | null; // Project ID to link with Layer 4
  };
  geometry?: {
    paths?: number[][][];
  };
  // Merged data from Layer 4 (populated by fetchAllOfficialClosures)
  layer4Data?: {
    projectDescription: string | null; // PROJDESC - the detailed description
    contractor: string | null; // Contractor or PROJCONTRA
    info: string | null; // Additional info
  };
}

// ArcGIS API field names for Layer 4 (polygon geometry - better description data)
interface ArcGISLayer4Feature {
  attributes: {
    PROJID: string | null; // Project ID to link with Layer 3
    S_DATE: string | null;
    E_DATE: string | null;
    Status: string | null;
    JOBTYPE: string | null;
    Location: string | null;
    PROJDESC: string | null; // Project description - the detailed description!
    DESCRIPT: string | null;
    PROJCONTRA: string | null;
    Contractor: string | null;
    WorkType: string | null;
    TIA: string | null;
    Timing: string | null;
    Info: string | null;
  };
  geometry?: {
    rings?: number[][][];
  };
}

interface ArcGISResponse {
  features: ArcGISFeature[];
  exceededTransferLimit?: boolean;
}

interface ArcGISLayer4Response {
  features: ArcGISLayer4Feature[];
  exceededTransferLimit?: boolean;
}

// Signs layer (Layer 1) - point features for arrows and road signs
interface ArcGISSignFeature {
  attributes: {
    FID: number;
    JOBID: string | null;
    S_DATE: string | null;
    E_DATE: string | null;
    Type: number; // 101-118 for directional arrows, 201-205 for road signs
    Status: string | null;
    TIA: string | null;
    Timing: string | null;
  };
  geometry?: {
    x: number;
    y: number;
  };
}

interface ArcGISSignResponse {
  features: ArcGISSignFeature[];
  exceededTransferLimit?: boolean;
}

const CACHE_KEY_PREFIX = "official_closures";
const SIGNS_CACHE_KEY_PREFIX = "official_signs";

function getCacheKey(dateFrom: string, dateTo: string): string {
  return `${CACHE_KEY_PREFIX}:${dateFrom}:${dateTo}`;
}

function getSignsCacheKey(dateFrom: string, dateTo: string): string {
  return `${SIGNS_CACHE_KEY_PREFIX}:${dateFrom}:${dateTo}`;
}

// Fetch from Layer 3 (line geometry - road segments) - Jersey uses Layer 3 for roadworks
// Note: Jersey ArcGIS doesn't support resultOffset/resultRecordCount pagination
// Uses simple single request - may be limited to 2000 records
export async function fetchFromArcGIS(
  dateFrom: string,
  dateTo: string,
): Promise<ArcGISResponse> {
  const layerId = 3; // Layer 3 = Roadworks (Jersey)

  // Convert dates to ArcGIS format (YYYYMMDD with time)
  const fromDate = dateFrom.replace(/-/g, "");
  const toDate = dateTo.replace(/-/g, "");

  // Filter: closure is active within the date range
  const whereClause = `(E_DATE >= '${fromDate} 0000' OR E_DATE IS NULL) AND (S_DATE <= '${toDate} 2359' OR S_DATE IS NULL)`;

  // Simple single request - Jersey ArcGIS doesn't support pagination
  const url = new URL(`${config.arcgis.apiUrl}/${layerId}/query`);
  url.searchParams.set("where", whereClause);
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  console.log(`[ArcGIS Layer ${layerId}] Fetching closures: ${url.toString().substring(0, 150)}...`);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Layer ${layerId} API error: ${response.status}`);
  }

  const data = await response.json();

  if (data.error) {
    console.error(`[ArcGIS Layer ${layerId}] API Error:`, data.error);
    throw new Error(`ArcGIS API error: ${data.error.message}`);
  }

  if (data.exceededTransferLimit) {
    console.warn(`[ArcGIS Layer ${layerId}] Hit transfer limit! Some closures may be missing. Consider narrowing date range.`);
  }

  console.log(`[ArcGIS Layer ${layerId}] Fetched ${data.features?.length || 0} records`);
  return { features: data.features || [], exceededTransferLimit: data.exceededTransferLimit };
}

// Fetch from Layer 4 (polygon geometry - better description data)
export async function fetchFromArcGISLayer4(
  dateFrom: string,
  dateTo: string,
): Promise<ArcGISLayer4Response> {
  const baseUrl = new URL(`${config.arcgis.apiUrl}/4/query`);

  // Convert dates to ArcGIS format (YYYYMMDD with time)
  const fromDate = dateFrom.replace(/-/g, "");
  const toDate = dateTo.replace(/-/g, "");

  // Filter: same date range, approved/in-progress/planned status
  // Consistent datetime format: YYYYMMDD HHMM
  const whereClause = `S_DATE <= '${toDate} 2359' AND E_DATE >= '${fromDate} 0000' AND Status IN ('Approved','In Progress','Planned (reserved)')`;

  baseUrl.searchParams.set("where", whereClause);
  baseUrl.searchParams.set(
    "outFields",
    "PROJID,PROJDESC,DESCRIPT,Contractor,PROJCONTRA,Info",
  );
  baseUrl.searchParams.set("returnGeometry", "false"); // Don't need polygon geometry
  baseUrl.searchParams.set("f", "json");

  const response = await fetch(baseUrl.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Layer 4 API error: ${response.status}`);
  }

  const data = await response.json();

  if (data.error) {
    console.error(`[ArcGIS Layer 4] API Error:`, data.error);
    throw new Error(`ArcGIS API error: ${data.error.message}`);
  }

  if (data.exceededTransferLimit) {
    console.warn(
      `[ArcGIS Layer 4] Hit 2000 record limit! Some closures may be missing.`,
    );
  }

  return { features: data.features || [] };
}

export async function fetchAllOfficialClosures(
  dateFrom: string,
  dateTo: string,
): Promise<ArcGISFeature[]> {
  // Fetch from both Layer 3 (line geometry) and Layer 4 (better description data) in parallel
  const [layer3Data, layer4Data] = await Promise.all([
    fetchFromArcGIS(dateFrom, dateTo),
    fetchFromArcGISLayer4(dateFrom, dateTo),
  ]);

  if (!layer3Data.features || !Array.isArray(layer3Data.features)) {
    throw new Error(
      `ArcGIS API returned unexpected response: ${JSON.stringify(layer3Data)}`,
    );
  }

  // Create a map of Layer 4 data by PROJID for quick lookup
  const layer4Map = new Map<string, ArcGISLayer4Feature>();
  if (layer4Data.features && Array.isArray(layer4Data.features)) {
    for (const feature of layer4Data.features) {
      const projId = feature.attributes.PROJID;
      if (projId) {
        layer4Map.set(projId, feature);
      }
    }
  }

  // Merge Layer 4 data into Layer 3 features
  const mergedFeatures = layer3Data.features.map((feature) => {
    const projId = feature.attributes.PROJID;
    if (projId && layer4Map.has(projId)) {
      const layer4Feature = layer4Map.get(projId)!;
      return {
        ...feature,
        layer4Data: {
          projectDescription:
            layer4Feature.attributes.PROJDESC ||
            layer4Feature.attributes.DESCRIPT,
          contractor:
            layer4Feature.attributes.Contractor ||
            layer4Feature.attributes.PROJCONTRA,
          info: layer4Feature.attributes.Info,
        },
      };
    }
    return feature;
  });

  return mergedFeatures;
}

// Parse ArcGIS date string format "YYYYMMDD HHMM" to Date
function parseArcGISDate(dateStr: string | null): Date | null {
  if (!dateStr || dateStr.trim() === "") return null;

  // Format: "20240402 0800" -> year=2024, month=04, day=02, hour=08, minute=00
  const match = dateStr.match(/^(\d{4})(\d{2})(\d{2})\s+(\d{2})(\d{2})$/);
  if (!match) {
    console.warn(`[ArcGIS] Could not parse date: "${dateStr}"`);
    return null;
  }

  const [, year, month, day, hour, minute] = match;
  const date = new Date(
    parseInt(year),
    parseInt(month) - 1, // JS months are 0-indexed
    parseInt(day),
    parseInt(hour),
    parseInt(minute),
  );
  return date;
}

// Transform coordinates from Jersey Grid to WGS84
function transformCoordinate(coord: number[]): number[] {
  const [x, y] = coord;
  const [lng, lat] = proj4("EPSG:3109", WGS84, [x, y]);
  return [lng, lat];
}

// Transform all paths in geometry (now just returns as-is for Jersey/WGS84)
function transformGeometry(paths: number[][][]): number[][][] {
  return paths.map((path) => path.map((coord) => transformCoordinate(coord)));
}

// Parse bus routes from description and return cleaned description
function parseBusRoutesFromDescription(rawDescription: string | null): {
  description: string | null;
  busRoutesAffected: string | null;
} {
  if (!rawDescription) {
    return { description: null, busRoutesAffected: null };
  }

  // Pattern: "Bus Routes Affected: ..." followed by route info until end
  // The routes are semicolon-separated, so we capture everything after the label
  // Examples: "Asbestos in road to be cleared.; Bus Routes Affected: LBHS 1A;LBHS 1B;LV HS 4A - -"
  const busRoutesMatch = rawDescription.match(
    /;?\s*Bus Routes Affected:\s*(.+?)(?:\s*-\s*-\s*)?$/i,
  );

  if (busRoutesMatch) {
    // Extract bus routes and clean up
    let busRoutes = busRoutesMatch[1].trim();
    // Remove trailing " - -" if present
    busRoutes = busRoutes.replace(/\s*-\s*-\s*$/, "").trim();
    // Clean up any remaining semicolons at the end
    busRoutes = busRoutes.replace(/;\s*$/, "").trim();

    // Remove the bus routes section from description
    let cleanDescription = rawDescription
      .replace(/;?\s*Bus Routes Affected:\s*.+?(?:\s*-\s*-\s*)?$/i, "")
      .trim();
    // Remove trailing semicolons and periods
    cleanDescription = cleanDescription.replace(/[;.]\s*$/, "").trim();

    return {
      description: cleanDescription || null,
      busRoutesAffected: busRoutes || null,
    };
  }

  return { description: rawDescription, busRoutesAffected: null };
}

function convertFeatureToRecord(
  feature: ArcGISFeature,
): Omit<NewOfficialClosure, "id"> {
  const { attributes, geometry, layer4Data } = feature;

  // Transform Jersey Grid coordinates to WGS84
  const transformedGeometry = geometry?.paths
    ? {
        type: "MultiLineString" as const,
        coordinates: transformGeometry(geometry.paths),
      }
    : null;

  const startDate = parseArcGISDate(attributes.S_DATE);
  const endDate = parseArcGISDate(attributes.E_DATE);

  // Use Layer 4 data for description and contractor when available
  // Layer 4 has better data (PROJDESC instead of generic "Works")
  const rawDescription = layer4Data?.projectDescription || attributes.DESCRIPT;
  const promoter = layer4Data?.contractor || attributes.Promoter;

  // Parse out bus routes from description
  const { description, busRoutesAffected } =
    parseBusRoutesFromDescription(rawDescription);

  // Get info field from Layer 4, clean up if it's just whitespace or dashes
  let info = layer4Data?.info?.trim() || null;
  if (info && /^[\s\-]*$/.test(info)) {
    info = null;
  }

  return {
    fid: attributes.FID,
    jobId: attributes.JOBID,
    startDate,
    endDate,
    status: attributes.STATUS,
    type: attributes.Type,
    location: attributes.Location,
    promoter,
    workType: attributes.WorkType,
    authority: attributes.Authority,
    tia: attributes.TIA,
    timing: attributes.Timing,
    description,
    busRoutesAffected,
    info,
    projId: attributes.PROJID ?? null,
    geometry: transformedGeometry,
    fetchedAt: new Date(),
    updatedAt: new Date(),
  };
}

async function refreshOfficialClosuresInternal(
  dateFrom: string,
  dateTo: string,
): Promise<void> {
  const features = await fetchAllOfficialClosures(dateFrom, dateTo);
  const cacheKey = getCacheKey(dateFrom, dateTo);

  // Upsert records (insert or update if fid already exists)
  if (features.length > 0) {
    const records = features.map(convertFeatureToRecord);

    // Insert in batches of 100 with conflict resolution
    for (let i = 0; i < records.length; i += 100) {
      const batch = records.slice(i, i + 100);
      await db
        .insert(officialClosures)
        .values(batch)
        .onConflictDoUpdate({
          target: officialClosures.fid,
          set: {
            jobId: sql`excluded.job_id`,
            startDate: sql`excluded.s_date`,
            endDate: sql`excluded.e_date`,
            status: sql`excluded.status`,
            type: sql`excluded.type`,
            location: sql`excluded.location`,
            promoter: sql`excluded.promoter`,
            workType: sql`excluded.work_type`,
            authority: sql`excluded.authority`,
            tia: sql`excluded.tia`,
            timing: sql`excluded.timing`,
            description: sql`excluded.description`,
            busRoutesAffected: sql`excluded.bus_routes_affected`,
            info: sql`excluded.info`,
            projId: sql`excluded.proj_id`,
            geometry: sql`excluded.geometry`,
            fetchedAt: sql`excluded.fetched_at`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    }
  }

  // Update cache timestamp
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + config.cache.ttlMinutes * 60 * 1000,
  );

  await db.delete(apiCache).where(eq(apiCache.cacheKey, cacheKey));
  await db.insert(apiCache).values({
    cacheKey: cacheKey,
    data: {
      lastFetch: now.toISOString(),
      count: features.length,
      dateFrom,
      dateTo,
    },
    expiresAt,
  });
}

export async function refreshOfficialClosures(
  dateFrom: string,
  dateTo: string,
): Promise<void> {
  const key = `closures:${dateFrom}:${dateTo}`;

  // Check if refresh is already in progress
  const existing = inFlightRefreshes.get(key);
  if (existing) {
    return existing;
  }

  // Start new refresh and track it
  const promise = refreshOfficialClosuresInternal(dateFrom, dateTo).finally(
    () => {
      inFlightRefreshes.delete(key);
    },
  );

  inFlightRefreshes.set(key, promise);
  return promise;
}

export async function isCacheValid(
  dateFrom: string,
  dateTo: string,
): Promise<boolean> {
  const cacheKey = getCacheKey(dateFrom, dateTo);
  const [cache] = await db
    .select()
    .from(apiCache)
    .where(eq(apiCache.cacheKey, cacheKey));

  if (!cache) return false;
  return cache.expiresAt > new Date();
}

/**
 * Clean up expired cache entries from the apiCache table
 * Should be called periodically (e.g., daily via cron)
 * Returns the number of expired entries that were deleted
 */
export async function cleanupExpiredCache(): Promise<number> {
  const now = new Date();

  // Count expired entries before deletion
  const expiredEntries = await db
    .select()
    .from(apiCache)
    .where(lt(apiCache.expiresAt, now));
  const count = expiredEntries.length;

  // Delete expired entries
  if (count > 0) {
    await db.delete(apiCache).where(lt(apiCache.expiresAt, now));
  }

  return count;
}

// --- Signs Layer Functions ---
// Note: Jersey ArcGIS doesn't support resultOffset/resultRecordCount pagination
// Uses simple single request - may be limited to 2000 records
export async function fetchSignsFromArcGIS(
  dateFrom: string,
  dateTo: string,
): Promise<ArcGISSignResponse> {
  const layerId = 1; // Layer 1 = Signs

  const fromDate = dateFrom.replace(/-/g, "");
  const toDate = dateTo.replace(/-/g, "");

  const whereClause = `(E_DATE >= '${fromDate} 0000' OR E_DATE IS NULL) AND (S_DATE <= '${toDate} 2359' OR S_DATE IS NULL)`;

  // Simple single request - Jersey ArcGIS doesn't support pagination
  const url = new URL(`${config.arcgis.apiUrl}/${layerId}/query`);
  url.searchParams.set("where", whereClause);
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  console.log(`[ArcGIS Signs] Fetching signs: ${url.toString().substring(0, 150)}...`);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Signs API error: ${response.status}`);
  }

  const data = await response.json();

  if (data.error) {
    console.error(`[ArcGIS Signs] API Error:`, data.error);
    throw new Error(`ArcGIS API error: ${data.error.message}`);
  }

  if (data.exceededTransferLimit) {
    console.warn(`[ArcGIS Signs] Hit transfer limit! Some signs may be missing. Consider narrowing date range.`);
  }

  console.log(`[ArcGIS Signs] Fetched ${data.features?.length || 0} records`);
  return { features: data.features || [], exceededTransferLimit: data.exceededTransferLimit };
}

export async function fetchAllOfficialSigns(
  dateFrom: string,
  dateTo: string,
): Promise<ArcGISSignFeature[]> {
  const data = await fetchSignsFromArcGIS(dateFrom, dateTo);
  if (!data.features || !Array.isArray(data.features)) {
    throw new Error(
      `ArcGIS Signs API returned unexpected response: ${JSON.stringify(data)}`,
    );
  }
  return data.features;
}

function convertSignFeatureToRecord(
  feature: ArcGISSignFeature,
): Omit<NewOfficialSign, "id"> | null {
  const { attributes, geometry } = feature;

  // Skip if no geometry
  if (
    !geometry ||
    typeof geometry.x !== "number" ||
    typeof geometry.y !== "number"
  ) {
    return null;
  }

  // Transform Jersey Grid coordinates to WGS84
  const [lng, lat] = proj4("EPSG:3109", WGS84, [geometry.x, geometry.y]);

  const startDate = parseArcGISDate(attributes.S_DATE);
  const endDate = parseArcGISDate(attributes.E_DATE);

  return {
    fid: attributes.FID,
    jobId: attributes.JOBID,
    startDate,
    endDate,
    signType: attributes.Type,
    status: attributes.Status,
    tia: attributes.TIA,
    timing: attributes.Timing,
    latitude: lat.toString(),
    longitude: lng.toString(),
    fetchedAt: new Date(),
    updatedAt: new Date(),
  };
}

async function refreshOfficialSignsInternal(
  dateFrom: string,
  dateTo: string,
): Promise<void> {
  const features = await fetchAllOfficialSigns(dateFrom, dateTo);
  const cacheKey = getSignsCacheKey(dateFrom, dateTo);

  // Upsert records (insert or update if fid already exists)
  const records = features
    .map(convertSignFeatureToRecord)
    .filter((r): r is Omit<NewOfficialSign, "id"> => r !== null);

  if (records.length > 0) {
    // Insert in batches of 100 with conflict resolution
    for (let i = 0; i < records.length; i += 100) {
      const batch = records.slice(i, i + 100);
      await db
        .insert(officialSigns)
        .values(batch)
        .onConflictDoUpdate({
          target: officialSigns.fid,
          set: {
            jobId: sql`excluded.job_id`,
            startDate: sql`excluded.s_date`,
            endDate: sql`excluded.e_date`,
            signType: sql`excluded.sign_type`,
            status: sql`excluded.status`,
            tia: sql`excluded.tia`,
            timing: sql`excluded.timing`,
            latitude: sql`excluded.latitude`,
            longitude: sql`excluded.longitude`,
            fetchedAt: sql`excluded.fetched_at`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    }

    // Delete signs that ArcGIS no longer returns — they've been removed or
    // replaced by a new job. Keep only signs whose fid appears in the current fetch.
    const currentFids = records.map((r) => r.fid);
    await db
      .delete(officialSigns)
      .where(notInArray(officialSigns.fid, currentFids));
  }

  // Update cache timestamp
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + config.cache.ttlMinutes * 60 * 1000,
  );

  await db.delete(apiCache).where(eq(apiCache.cacheKey, cacheKey));
  await db.insert(apiCache).values({
    cacheKey: cacheKey,
    data: {
      lastFetch: now.toISOString(),
      count: features.length,
      dateFrom,
      dateTo,
    },
    expiresAt,
  });
}

export async function refreshOfficialSigns(
  dateFrom: string,
  dateTo: string,
): Promise<void> {
  const key = `signs:${dateFrom}:${dateTo}`;

  // Check if refresh is already in progress
  const existing = inFlightRefreshes.get(key);
  if (existing) {
    return existing;
  }

  // Start new refresh and track it
  const promise = refreshOfficialSignsInternal(dateFrom, dateTo).finally(() => {
    inFlightRefreshes.delete(key);
  });

  inFlightRefreshes.set(key, promise);
  return promise;
}

// --- Bus Stops Layer Functions (Layer 9 for Jersey) ---

interface ArcGISBusStopFeature {
  attributes: {
    FID: number;
    NAME: string;
    CODE: number | null;
    // Jersey may not have Origin_Lat/Origin_Lon - use geometry instead
  };
  geometry?: {
    x: number;
    y: number;
  };
}

export async function fetchBusStopsFromArcGIS(): Promise<
  ArcGISBusStopFeature[]
> {
  const url = new URL(`${config.arcgis.apiUrl}/9/query`); // Layer 9 = Bus Stops (Jersey)
  url.searchParams.set("where", "1=1");
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Bus Stops API error: ${response.status}`);
  }

  const data = await response.json();
  return data.features || [];
}

export async function refreshBusStops(): Promise<void> {
  const features = await fetchBusStopsFromArcGIS();
  await db.delete(busStops);

  if (features.length > 0) {
    const records: Omit<NewBusStop, "id">[] = features
      .filter((f) => f.geometry)
      .map((f) => {
        // Transform Jersey Grid coordinates to WGS84
        const [lng, lat] = proj4("EPSG:3109", WGS84, [f.geometry!.x, f.geometry!.y]);
        return {
          fid: f.attributes.FID,
          name: f.attributes.NAME || "Unknown Stop",
          code: f.attributes.CODE,
          latitude: lat.toString(),
          longitude: lng.toString(),
          fetchedAt: new Date(),
        };
      });

    for (let i = 0; i < records.length; i += 100) {
      await db.insert(busStops).values(records.slice(i, i + 100));
    }
  }
}

// --- Bus Routes Layer Functions (Layer 15 + 16 for Jersey) ---
// Jersey has:
// - Layer 15: School Bus Routes
// - Layer 16: Regular Bus Routes

interface ArcGISBusRouteFeature {
  attributes: {
    FID: number;
    ROAD_NAME?: string;
    BUS_ROUTE?: string;
  };
  geometry?: {
    paths?: number[][][];
  };
}

async function fetchBusRoutesFromLayer(layerId: number): Promise<ArcGISBusRouteFeature[]> {
  const url = new URL(`${config.arcgis.apiUrl}/${layerId}/query`);
  url.searchParams.set("where", "1=1");
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Bus Routes Layer ${layerId} API error: ${response.status}`);
  }

  const data = await response.json();
  return data.features || [];
}

export async function fetchBusRoutesFromArcGIS(): Promise<
  ArcGISBusRouteFeature[]
> {
  // Jersey has bus routes in both Layer 15 (School Bus) and Layer 16 (Regular Bus)
  const [schoolBusRoutes, regularBusRoutes] = await Promise.all([
    fetchBusRoutesFromLayer(15),
    fetchBusRoutesFromLayer(16),
  ]);

  // Combine and deduplicate by FID
  const seenFids = new Set<number>();
  const combined: ArcGISBusRouteFeature[] = [];

  for (const feature of [...schoolBusRoutes, ...regularBusRoutes]) {
    if (!seenFids.has(feature.attributes.FID)) {
      seenFids.add(feature.attributes.FID);
      combined.push(feature);
    }
  }

  return combined;
}

export async function refreshBusRoutes(): Promise<void> {
  const features = await fetchBusRoutesFromArcGIS();
  await db.delete(busRoutes);

  if (features.length > 0) {
    const records: Omit<NewBusRoute, "id">[] = features
      .filter((f) => f.geometry?.paths)
      .map((f) => ({
        fid: f.attributes.FID,
        routeName: f.attributes.BUS_ROUTE || f.attributes.ROAD_NAME || null,
        geometry: f.geometry?.paths
          ? {
              type: "MultiLineString",
              coordinates: transformGeometry(f.geometry.paths),
            }
          : null,
        fetchedAt: new Date(),
      }));

    for (let i = 0; i < records.length; i += 100) {
      await db.insert(busRoutes).values(records.slice(i, i + 100));
    }
  }
}

// --- Road Restrictions Layer Functions ---
// NOTE: Jersey does NOT have a road restrictions layer (was Layer 16 in Jersey)
// This layer is not available in Jersey's ArcGIS service.
// The database table is kept for compatibility but won't be populated.

interface ArcGISRestrictionFeature {
  attributes: {
    FID: number;
    ROAD_NAME?: string;
    PARISH?: string;
    HEIGHT_RES?: number;
    WIDTH_RES?: string;
    WEIGHT_RES?: number;
    LENGTH_RES?: number;
    ONEWAY?: string;
    BUS_ROUTE?: string;
    LATITUDE?: number;
    LONGITUDE?: number;
  };
  geometry?: {
    paths?: number[][][];
  };
}

export async function fetchRestrictionsFromArcGIS(): Promise<
  ArcGISRestrictionFeature[]
> {
  // Jersey does not have a road restrictions layer
  // Return empty array - the database table will not be populated
  console.warn(
    "[ArcGIS] Road restrictions layer is not available in Jersey ArcGIS service"
  );
  return [];
}

export async function refreshRoadRestrictions(): Promise<void> {
  // Jersey does not have a road restrictions layer
  // Clear any existing data from Jersey migration
  console.warn(
    "[ArcGIS] Road restrictions layer is not available in Jersey ArcGIS service - clearing existing data"
  );
  await db.delete(roadRestrictions);
}

// --- School Zones Layer Functions (Layer 13 for Jersey) ---

interface ArcGISSchoolZoneFeature {
  attributes: {
    FID: number;
    ROAD_NAME?: string;
    PARISH?: string;
    RD_SCHOOL?: string;
  };
  geometry?: {
    paths?: number[][][];
  };
}

export async function fetchSchoolZonesFromArcGIS(): Promise<
  ArcGISSchoolZoneFeature[]
> {
  const url = new URL(`${config.arcgis.apiUrl}/13/query`); // Layer 13 = School Zones (Jersey)
  url.searchParams.set("where", "1=1");
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS School Zones API error: ${response.status}`);
  }

  const data = await response.json();
  return data.features || [];
}

export async function refreshSchoolZones(): Promise<void> {
  const features = await fetchSchoolZonesFromArcGIS();
  await db.delete(schoolZones);

  if (features.length > 0) {
    const records: Omit<NewSchoolZone, "id">[] = features
      .filter((f) => f.geometry?.paths)
      .map((f) => ({
        fid: f.attributes.FID,
        roadName: f.attributes.ROAD_NAME || null,
        parish: f.attributes.PARISH || null,
        isSchoolRoute:
          f.attributes.RD_SCHOOL === "Y" || f.attributes.RD_SCHOOL === "Yes",
        geometry: f.geometry?.paths
          ? {
              type: "MultiLineString",
              coordinates: transformGeometry(f.geometry.paths),
            }
          : null,
        fetchedAt: new Date(),
      }));

    for (let i = 0; i < records.length; i += 100) {
      await db.insert(schoolZones).values(records.slice(i, i + 100));
    }
  }
}

// --- Road Embargos Layer Functions (Layer 2 for Jersey) ---

interface ArcGISEmbargoFeature {
  attributes: {
    FID: number;
    E_ID?: string;
    ROADNAME?: string;
    Timing?: string;
    StartDate?: string;
    Notes?: string;
  };
  geometry?: {
    paths?: number[][][];
  };
}

export async function fetchEmbargosFromArcGIS(): Promise<
  ArcGISEmbargoFeature[]
> {
  const url = new URL(`${config.arcgis.apiUrl}/2/query`); // Layer 2 = Embargos (Jersey)
  url.searchParams.set("where", "1=1");
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Embargos API error: ${response.status}`);
  }

  const data = await response.json();
  return data.features || [];
}

export async function refreshRoadEmbargos(): Promise<void> {
  const features = await fetchEmbargosFromArcGIS();
  await db.delete(roadEmbargos);

  if (features.length > 0) {
    const records: Omit<NewRoadEmbargo, "id">[] = features
      .filter((f) => f.geometry?.paths)
      .map((f) => ({
        fid: f.attributes.FID,
        embargoId: f.attributes.E_ID || null,
        roadName: f.attributes.ROADNAME || null,
        timing: f.attributes.Timing || null,
        startDate: f.attributes.StartDate || null,
        notes: f.attributes.Notes || null,
        geometry: f.geometry?.paths
          ? {
              type: "MultiLineString",
              coordinates: transformGeometry(f.geometry.paths),
            }
          : null,
        fetchedAt: new Date(),
      }));

    for (let i = 0; i < records.length; i += 100) {
      await db.insert(roadEmbargos).values(records.slice(i, i + 100));
    }
  }
}

// --- Adhoc Notices Layer Functions (Layer 0) ---

interface ArcGISAdhocFeature {
  attributes: {
    FID: number;
    JOBID?: string;
    S_DATE?: string;
    E_DATE?: string;
    Status?: string;
    Type?: string;
    Location?: string;
    DESCRIPT?: string;
    [key: string]: any; // Allow other fields we might not know about
  };
  geometry?: {
    x: number;
    y: number;
  };
}

// Note: Jersey ArcGIS doesn't support resultOffset/resultRecordCount pagination
// Uses simple single request - may be limited to 2000 records
export async function fetchAdhocNoticesFromArcGIS(
  dateFrom: string,
  dateTo: string,
): Promise<ArcGISAdhocFeature[]> {
  const layerId = 0; // Layer 0 = Adhoc Notices

  const fromDate = dateFrom.replace(/-/g, "");
  const toDate = dateTo.replace(/-/g, "");

  const whereClause = `(E_DATE >= '${fromDate} 0000' OR E_DATE IS NULL) AND (S_DATE <= '${toDate} 2359' OR S_DATE IS NULL)`;

  // Simple single request - Jersey ArcGIS doesn't support pagination
  const url = new URL(`${config.arcgis.apiUrl}/${layerId}/query`);
  url.searchParams.set("where", whereClause);
  url.searchParams.set("outFields", "*");
  url.searchParams.set("f", "json");

  console.log(`[ArcGIS Adhoc] Fetching notices: ${url.toString().substring(0, 150)}...`);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`ArcGIS Adhoc API error: ${response.status}`);
  }

  const data = await response.json();

  if (data.error) {
    console.error(`[ArcGIS Adhoc] API Error:`, data.error);
    throw new Error(`ArcGIS API error: ${data.error.message}`);
  }

  if (data.exceededTransferLimit) {
    console.warn(`[ArcGIS Adhoc] Hit transfer limit! Some notices may be missing. Consider narrowing date range.`);
  }

  console.log(`[ArcGIS Adhoc] Fetched ${data.features?.length || 0} records`);
  return data.features || [];
}

export async function refreshAdhocNotices(
  dateFrom: string,
  dateTo: string,
): Promise<void> {
  const features = await fetchAdhocNoticesFromArcGIS(dateFrom, dateTo);

  if (features.length > 0) {
    const records: Omit<NewAdhocNotice, "id">[] = features
      .filter(
        (f) =>
          f.geometry &&
          typeof f.geometry.x === "number" &&
          typeof f.geometry.y === "number",
      )
      .map((f) => {
        // Transform Jersey Grid coordinates to WGS84
        const [lng, lat] = proj4("EPSG:3109", WGS84, [f.geometry!.x, f.geometry!.y]);
        const startDate = parseArcGISDate(f.attributes.S_DATE || null);
        const endDate = parseArcGISDate(f.attributes.E_DATE || null);

        return {
          fid: f.attributes.FID,
          jobId: f.attributes.JOBID || null,
          startDate,
          endDate,
          status: f.attributes.Status || null,
          type: f.attributes.Type || null,
          location: f.attributes.Location || null,
          description: f.attributes.DESCRIPT || null,
          latitude: lat.toString(),
          longitude: lng.toString(),
          fetchedAt: new Date(),
          updatedAt: new Date(),
        };
      });

    // Upsert records with conflict resolution
    for (let i = 0; i < records.length; i += 100) {
      const batch = records.slice(i, i + 100);
      await db
        .insert(adhocNotices)
        .values(batch)
        .onConflictDoUpdate({
          target: adhocNotices.fid,
          set: {
            jobId: sql`excluded.job_id`,
            startDate: sql`excluded.s_date`,
            endDate: sql`excluded.e_date`,
            status: sql`excluded.status`,
            type: sql`excluded.type`,
            location: sql`excluded.location`,
            description: sql`excluded.description`,
            latitude: sql`excluded.latitude`,
            longitude: sql`excluded.longitude`,
            fetchedAt: sql`excluded.fetched_at`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    }
  }

  console.log(`[ArcGIS] Refreshed ${features.length} adhoc notices`);
}

// --- Reference Data Refresh (all non-time-sensitive layers) ---

export async function refreshAllReferenceLayers(): Promise<void> {
  console.log("[ArcGIS] Refreshing all reference layers...");
  await Promise.all([
    refreshBusStops(),
    refreshBusRoutes(),
    refreshRoadRestrictions(), // Will clear data since Jersey doesn't have this layer
    refreshSchoolZones(),
    refreshRoadEmbargos(),
  ]);
  console.log("[ArcGIS] All reference layers refreshed");
}
