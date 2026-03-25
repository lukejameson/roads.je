export type ClosureType =
  | "accident"
  | "tree_down"
  | "flooding"
  | "event"
  | "roadworks"
  | "other";
export type Severity = "low" | "medium" | "high";
export type ClosureStatus = "active" | "resolved" | "hidden";
export type VoteType = "confirm" | "dispute" | "resolved";
export type OfficialDisputeReason =
  | "road_open"
  | "wrong_dates"
  | "wrong_location"
  | "other";

export interface OfficialClosure {
  id: string;
  fid: number;
  jobId: string | null;
  startDate: Date | string | null;
  endDate: Date | string | null;
  status: string | null;
  type: string | null;
  location: string | null;
  promoter: string | null;
  workType: string | null;
  authority: string | null;
  tia: string | null;
  timing: string | null;
  description: string | null;
  busRoutesAffected: string | null;
  info: string | null;
  projId?: string | null;
  geometry: GeoJSONGeometry | null;
  fetchedAt: Date | string;
  updatedAt: Date | string;
  voteCounts?: VoteCounts;
  userVote?: VoteType;
}

export type TIALevel = "Low" | "Medium" | "High";

export interface OfficialSign {
  id: string;
  fid: number;
  jobId: string | null;
  startDate: Date | string | null;
  endDate: Date | string | null;
  signType: number; // 101-108, 111-118, 121-128, 131-138 for directional arrows; 201-205 for road signs
  status: string | null;
  tia: string | null;
  timing: string | null;
  latitude: string;
  longitude: string;
  fetchedAt: Date | string;
  updatedAt: Date | string;
}

// Sign type ranges:
// 101-108: Arrows pointing in cardinal/ordinal directions (8 directions, 45° increments)
// 111-118: Arrows pointing in intermediate directions (8 directions, 22.5° increments)
// 121-128: Additional arrow variants (mapped to 101-108 rotations)
// 131-138: Additional arrow variants (mapped to 111-118 rotations)
// 201-205: Road signs (closed, diversion markers, etc.)
export const SIGN_TYPE_ROTATIONS: Record<number, number> = {
  // Arrow directions (degrees clockwise from north)
  // Cardinal/ordinal directions (45° increments)
  101: 0, // N
  102: 45, // NE
  103: 90, // E
  104: 135, // SE
  105: 180, // S
  106: 225, // SW
  107: 270, // W
  108: 315, // NW
  // Intermediate directions (22.5° increments)
  111: 22.5, // NNE
  112: 67.5, // ENE
  113: 112.5, // ESE
  114: 157.5, // SSE
  115: 202.5, // SSW
  116: 247.5, // WSW
  117: 292.5, // WNW
  118: 337.5, // NNW
  // Additional arrow variants (120s range - cardinal/ordinal)
  121: 0, // N variant
  122: 45, // NE variant
  123: 90, // E variant
  124: 315, // NW variant
  125: 180, // S variant
  126: 225, // SW variant
  127: 270, // W variant
  128: 315, // NW variant
  // Additional arrow variants (130s range - intermediate)
  131: 22.5, // NNE variant
  132: 67.5, // ENE variant
  133: 112.5, // ESE variant
  134: 157.5, // SSE variant
  135: 202.5, // SSW variant
  136: 247.5, // WSW variant
  137: 292.5, // WNW variant
  138: 337.5, // NNW variant
};

/**
 * Determine arrow type based on ArcGIS sign type number
 * Returns 'diversion' for diversion arrows (yellow), 'oneway' for one-way arrows (blue),
 * or null for non-arrow signs
 */
export function getArrowType(signType: number): "diversion" | "oneway" | null {
  // Diversion arrows (yellow): 111-118, 131-138
  if (
    (signType >= 111 && signType <= 118) ||
    (signType >= 131 && signType <= 138)
  ) {
    return "diversion";
  }

  // One-way arrows (blue): 101-108, 121-128
  if (
    (signType >= 101 && signType <= 108) ||
    (signType >= 121 && signType <= 128)
  ) {
    return "oneway";
  }

  // Road signs (201-205): no arrow
  return null;
}

export function isArrowSign(signType: number): boolean {
  return getArrowType(signType) !== null;
}

export function isRoadSign(signType: number): boolean {
  return signType >= 201 && signType <= 205;
}

export interface UserClosure {
  id: string;
  userId: string | null;
  submittedBy: string | null;
  locationName: string;
  latitude: string;
  longitude: string;
  geometry: GeoJSONGeometry | null;
  type: ClosureType;
  severity: Severity;
  description: string | null;
  startTime: Date | string;
  endTime: Date | string | null;
  trustScore: number;
  status: ClosureStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  resolvedAt: Date | string | null;
  photos?: Photo[];
  voteCounts?: VoteCounts;
  userVote?: VoteType;
}

export interface Photo {
  id: string;
  url: string;
}

export interface VoteCounts {
  confirm: number;
  dispute: number;
  resolved: number;
}

export interface GeoJSONGeometry {
  type: string;
  coordinates: number[][][] | number[];
}

export interface MapFilters {
  showOfficial: boolean;
  showUser: boolean;
  types: ClosureType[];
  severities: Severity[];
  tiaLevels: TIALevel[];
  dateFrom: string | null;
  dateTo: string | null;
  minTrustScore: number;
  searchQuery: string;
  showTimeInactive: boolean; // Show closures that have ended or haven't started yet
}

export interface User {
  id: string;
  email: string;
  username?: string | null;
  role: "user" | "admin";
  emailVerified?: boolean;
  reputationScore?: number;
  createdAt?: Date | string;
}

// Comment types
export type ReportReason =
  | "spam"
  | "harassment"
  | "misinformation"
  | "inappropriate"
  | "other";

export interface CommentAuthor {
  id: string;
  username: string | null;
}

export interface CommentData {
  id: string;
  content: string;
  author: CommentAuthor;
  createdAt: string;
  isOwner: boolean;
  canDelete: boolean;
}

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam",
  harassment: "Harassment",
  misinformation: "Misinformation",
  inappropriate: "Inappropriate Content",
  other: "Other",
};

export const OFFICIAL_DISPUTE_REASON_LABELS: Record<
  OfficialDisputeReason,
  string
> = {
  road_open: "Road is actually open",
  wrong_dates: "Wrong dates/times",
  wrong_location: "Wrong location",
  other: "Other issue",
};

export const CLOSURE_TYPE_LABELS: Record<ClosureType, string> = {
  accident: "Accident",
  tree_down: "Tree Down",
  flooding: "Flooding",
  event: "Event",
  roadworks: "Roadworks",
  other: "Other",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const CLOSURE_TYPE_COLORS: Record<ClosureType, string> = {
  accident: "#ef4444",
  tree_down: "#84cc16",
  flooding: "#3b82f6",
  event: "#a855f7",
  roadworks: "#f97316",
  other: "#6b7280",
};

export const SEVERITY_COLORS: Record<Severity, string> = {
  low: "#22c55e",
  medium: "#f59e0b",
  high: "#ef4444",
};

// Jersey map settings
export const GUERNSEY_CENTER: [number, number] = [-2.125, 49.214];
export const GUERNSEY_ZOOM = 12;
export const GUERNSEY_BOUNDS: [[number, number], [number, number]] = [
  [-2.80, 48.90], // Southwest
  [-1.50, 49.55], // Northeast
];
export const GUERNSEY_MIN_ZOOM_DESKTOP = 8;
export const GUERNSEY_MIN_ZOOM_MOBILE = 8;

export const TIA_LABELS: Record<TIALevel, string> = {
  Low: "Low Impact",
  Medium: "Medium Impact",
  High: "High Impact",
};

/**
 * Check if an official closure should be filtered out due to "Finished" status
 * This is for closures that are truly complete and shouldn't be shown at all,
 * separate from time-based "finished" status which is computed from dates.
 *
 * @param closure - The official closure to check
 * @returns true if the closure should be filtered out (not shown)
 */
export function shouldFilterFinishedOfficialClosure(closure: {
  status: string | null;
}): boolean {
  return closure.status !== null && closure.status.toLowerCase() === "finished";
}

/**
 * Check if an official sign should be filtered out due to inactive status
 * Signs with "Finished" status are complete and shouldn't be shown.
 *
 * @param sign - The official sign to check
 * @returns true if the sign should be filtered out (not shown)
 */
export function shouldFilterFinishedOfficialSign(sign: {
  status: string | null;
}): boolean {
  return sign.status !== null && sign.status.toLowerCase() === "finished";
}
