import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  decimal,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
  boolean,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// Enums
export const closureTypeEnum = pgEnum("closure_type", [
  "accident",
  "tree_down",
  "flooding",
  "event",
  "roadworks",
  "other",
]);
export const severityEnum = pgEnum("severity", ["low", "medium", "high"]);
export const closureStatusEnum = pgEnum("closure_status", [
  "active",
  "resolved",
  "hidden",
]);
export const voteTypeEnum = pgEnum("vote_type", [
  "confirm",
  "dispute",
  "resolved",
]);
export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const commentStatusEnum = pgEnum("comment_status", [
  "visible",
  "hidden",
  "deleted",
]);
export const reportReasonEnum = pgEnum("report_reason", [
  "spam",
  "harassment",
  "misinformation",
  "inappropriate",
  "other",
]);
export const reportStatusEnum = pgEnum("report_status", [
  "pending",
  "reviewed",
  "dismissed",
]);
export const officialDisputeReasonEnum = pgEnum("official_dispute_reason", [
  "road_open",
  "wrong_dates",
  "wrong_location",
  "other",
]);

// Tables
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    username: varchar("username", { length: 30 }).unique(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: userRoleEnum("role").notNull().default("user"),
    reputationScore: integer("reputation_score").notNull().default(0),
    emailVerified: timestamp("email_verified"),
    verificationCode: varchar("verification_code", { length: 6 }),
    verificationCodeExpiresAt: timestamp("verification_code_expires_at"),
    resetToken: varchar("reset_token", { length: 64 }),
    resetTokenExpiresAt: timestamp("reset_token_expires_at"),
    bannedAt: timestamp("banned_at"),
    debugMode: boolean("debug_mode").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    lastLogin: timestamp("last_login"),
  },
  (table) => ({
    emailIdx: index("users_email_idx").on(table.email),
    usernameIdx: index("users_username_idx").on(table.username),
  }),
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("sessions_user_id_idx").on(table.userId),
    expiresAtIdx: index("sessions_expires_at_idx").on(table.expiresAt),
  }),
);

export const officialClosures = pgTable(
  "official_closures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    jobId: varchar("job_id", { length: 255 }),
    startDate: timestamp("s_date"),
    endDate: timestamp("e_date"),
    status: varchar("status", { length: 100 }),
    type: varchar("type", { length: 100 }),
    location: varchar("location", { length: 500 }),
    promoter: varchar("promoter", { length: 255 }),
    workType: varchar("work_type", { length: 255 }),
    authority: varchar("authority", { length: 255 }),
    tia: varchar("tia", { length: 255 }),
    timing: varchar("timing", { length: 255 }),
    description: text("description"),
    busRoutesAffected: text("bus_routes_affected"),
    info: text("info"),
    projId: varchar("proj_id", { length: 255 }),
    geometry: jsonb("geometry"),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    jobIdIdx: index("official_closures_job_id_idx").on(table.jobId),
    startDateIdx: index("official_closures_s_date_idx").on(table.startDate),
    endDateIdx: index("official_closures_e_date_idx").on(table.endDate),
    statusIdx: index("official_closures_status_idx").on(table.status),
    tiaIdx: index("official_closures_tia_idx").on(table.tia),
    fetchedAtIdx: index("official_closures_fetched_at_idx").on(table.fetchedAt),
    projIdIdx: index("official_closures_proj_id_idx").on(table.projId),
  }),
);

export const officialSigns = pgTable(
  "official_signs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    jobId: varchar("job_id", { length: 255 }),
    startDate: timestamp("s_date"),
    endDate: timestamp("e_date"),
    signType: integer("sign_type").notNull(), // 101-118 for arrows, 201-205 for road signs
    status: varchar("status", { length: 100 }),
    tia: varchar("tia", { length: 255 }),
    timing: varchar("timing", { length: 255 }),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    jobIdIdx: index("official_signs_job_id_idx").on(table.jobId),
    signTypeIdx: index("official_signs_sign_type_idx").on(table.signType),
    fetchedAtIdx: index("official_signs_fetched_at_idx").on(table.fetchedAt),
  }),
);

export const userClosures = pgTable(
  "user_closures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    submittedBy: varchar("submitted_by", { length: 30 }), // Username at time of submission (if shared)
    locationName: varchar("location_name", { length: 500 }).notNull(),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    geometry: jsonb("geometry"),
    type: closureTypeEnum("type").notNull(),
    severity: severityEnum("severity").notNull(),
    description: text("description"),
    startTime: timestamp("start_time").notNull(),
    endTime: timestamp("end_time"),
    trustScore: integer("trust_score").notNull().default(1),
    status: closureStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at"),
  },
  (table) => ({
    statusIdx: index("user_closures_status_idx").on(table.status),
    trustScoreIdx: index("user_closures_trust_score_idx").on(table.trustScore),
    createdAtIdx: index("user_closures_created_at_idx").on(table.createdAt),
    latLngIdx: index("user_closures_lat_lng_idx").on(
      table.latitude,
      table.longitude,
    ),
  }),
);

export const votes = pgTable(
  "votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userClosureId: uuid("user_closure_id")
      .notNull()
      .references(() => userClosures.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    voteType: voteTypeEnum("vote_type").notNull(),
    ipAddress: varchar("ip_address", { length: 45 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userClosureIdIdx: index("votes_user_closure_id_idx").on(
      table.userClosureId,
    ),
    ipClosureIdx: uniqueIndex("votes_ip_closure_idx").on(
      table.ipAddress,
      table.userClosureId,
    ),
    userClosureUniqueIdx: uniqueIndex("votes_user_closure_unique_idx").on(
      table.userId,
      table.userClosureId,
    ),
  }),
);

export const officialClosureVotes = pgTable(
  "official_closure_votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    officialClosureId: uuid("official_closure_id")
      .notNull()
      .references(() => officialClosures.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    voteType: voteTypeEnum("vote_type").notNull(),
    disputeReason: officialDisputeReasonEnum("dispute_reason"), // Only set when voteType is 'dispute'
    ipAddress: varchar("ip_address", { length: 45 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    officialClosureIdIdx: index("official_closure_votes_closure_id_idx").on(
      table.officialClosureId,
    ),
    ipClosureIdx: uniqueIndex("official_closure_votes_ip_closure_idx").on(
      table.ipAddress,
      table.officialClosureId,
    ),
    userClosureUniqueIdx: uniqueIndex(
      "official_closure_votes_user_closure_unique_idx",
    ).on(table.userId, table.officialClosureId),
  }),
);

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userClosureId: uuid("user_closure_id").references(() => userClosures.id, {
      onDelete: "cascade",
    }),
    filename: varchar("filename", { length: 255 }).notNull(),
    filepath: varchar("filepath", { length: 500 }).notNull(),
    filesize: integer("filesize").notNull(),
    uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  },
  (table) => ({
    userClosureIdIdx: index("photos_user_closure_id_idx").on(
      table.userClosureId,
    ),
  }),
);

export const apiCache = pgTable(
  "api_cache",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cacheKey: varchar("cache_key", { length: 255 }).notNull().unique(),
    data: jsonb("data").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    cacheKeyIdx: index("api_cache_cache_key_idx").on(table.cacheKey),
    expiresAtIdx: index("api_cache_expires_at_idx").on(table.expiresAt),
  }),
);

// Saved closures for "Affects me" feature
export const savedClosures = pgTable(
  "saved_closures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    officialClosureId: uuid("official_closure_id").references(
      () => officialClosures.id,
      { onDelete: "cascade" },
    ),
    userClosureId: uuid("user_closure_id").references(() => userClosures.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("saved_closures_user_id_idx").on(table.userId),
    userOfficialUniqueIdx: uniqueIndex(
      "saved_closures_user_official_unique_idx",
    ).on(table.userId, table.officialClosureId),
    userUserClosureUniqueIdx: uniqueIndex(
      "saved_closures_user_user_closure_unique_idx",
    ).on(table.userId, table.userClosureId),
  }),
);

// Saved areas for notifications
export const savedAreas = pgTable(
  "saved_areas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    radiusMeters: integer("radius_meters").notNull().default(500),
    notifyEmail: timestamp("notify_email").default(sql`NULL`), // NULL = no email, otherwise last notified
    notifyPush: timestamp("notify_push").default(sql`NULL`), // NULL = no push, otherwise last notified
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("saved_areas_user_id_idx").on(table.userId),
  }),
);

// Bus stops (Layer 8)
export const busStops = pgTable(
  "bus_stops",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    code: integer("code"),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  },
  (table) => ({
    nameIdx: index("bus_stops_name_idx").on(table.name),
  }),
);

// Bus routes (Layer 15)
export const busRoutes = pgTable("bus_routes", {
  id: uuid("id").primaryKey().defaultRandom(),
  fid: integer("fid").notNull().unique(),
  routeName: varchar("route_name", { length: 255 }),
  geometry: jsonb("geometry"),
  fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
});

// Width/Height/Weight restrictions (Layer 16)
export const roadRestrictions = pgTable(
  "road_restrictions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    roadName: varchar("road_name", { length: 255 }),
    parish: varchar("parish", { length: 100 }),
    heightRestriction: decimal("height_restriction", {
      precision: 5,
      scale: 2,
    }), // meters
    widthRestriction: varchar("width_restriction", { length: 50 }),
    weightRestriction: decimal("weight_restriction", {
      precision: 5,
      scale: 2,
    }), // tonnes
    lengthRestriction: decimal("length_restriction", {
      precision: 5,
      scale: 2,
    }), // meters
    oneWay: varchar("one_way", { length: 10 }),
    busRoute: varchar("bus_route", { length: 50 }),
    geometry: jsonb("geometry"),
    latitude: decimal("latitude", { precision: 10, scale: 7 }),
    longitude: decimal("longitude", { precision: 10, scale: 7 }),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  },
  (table) => ({
    roadNameIdx: index("road_restrictions_road_name_idx").on(table.roadName),
  }),
);

// School zones (Layer 12)
export const schoolZones = pgTable(
  "school_zones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    roadName: varchar("road_name", { length: 255 }),
    parish: varchar("parish", { length: 100 }),
    isSchoolRoute: boolean("is_school_route").default(false),
    geometry: jsonb("geometry"),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  },
  (table) => ({
    roadNameIdx: index("school_zones_road_name_idx").on(table.roadName),
  }),
);

// Road embargos (Layer 3) - restrictions on roadworks after resurfacing
export const roadEmbargos = pgTable(
  "road_embargos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    embargoId: varchar("embargo_id", { length: 255 }),
    roadName: varchar("road_name", { length: 255 }),
    timing: varchar("timing", { length: 100 }), // "Under Embargo", "Within 6 months", etc.
    startDate: varchar("start_date", { length: 100 }),
    notes: text("notes"),
    geometry: jsonb("geometry"),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  },
  (table) => ({
    roadNameIdx: index("road_embargos_road_name_idx").on(table.roadName),
    timingIdx: index("road_embargos_timing_idx").on(table.timing),
  }),
);

// Adhoc notices (Layer 0) - emergency and temporary road notices
export const adhocNotices = pgTable(
  "adhoc_notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fid: integer("fid").notNull().unique(),
    jobId: varchar("job_id", { length: 255 }),
    startDate: timestamp("s_date"),
    endDate: timestamp("e_date"),
    status: varchar("status", { length: 100 }),
    type: varchar("type", { length: 100 }),
    location: varchar("location", { length: 500 }),
    description: text("description"),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    startDateIdx: index("adhoc_notices_s_date_idx").on(table.startDate),
    endDateIdx: index("adhoc_notices_e_date_idx").on(table.endDate),
    statusIdx: index("adhoc_notices_status_idx").on(table.status),
    fetchedAtIdx: index("adhoc_notices_fetched_at_idx").on(table.fetchedAt),
  }),
);

// Site settings for admin-controlled features
export const siteSettings = pgTable(
  "site_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: varchar("key", { length: 100 }).notNull().unique(),
    value: jsonb("value").notNull(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (table) => ({
    keyIdx: index("site_settings_key_idx").on(table.key),
  }),
);

// Comments on closures
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    officialClosureId: uuid("official_closure_id").references(
      () => officialClosures.id,
      { onDelete: "cascade" },
    ),
    userClosureId: uuid("user_closure_id").references(() => userClosures.id, {
      onDelete: "cascade",
    }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    status: commentStatusEnum("status").notNull().default("visible"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    officialClosureIdx: index("comments_official_closure_idx").on(
      table.officialClosureId,
    ),
    userClosureIdx: index("comments_user_closure_idx").on(table.userClosureId),
    userIdIdx: index("comments_user_id_idx").on(table.userId),
    createdAtIdx: index("comments_created_at_idx").on(table.createdAt),
  }),
);

// Comment reports for moderation
export const commentReports = pgTable(
  "comment_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: reportReasonEnum("reason").notNull(),
    details: text("details"),
    status: reportStatusEnum("status").notNull().default("pending"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    commentIdIdx: index("comment_reports_comment_id_idx").on(table.commentId),
    statusIdx: index("comment_reports_status_idx").on(table.status),
    uniqueReportIdx: uniqueIndex("comment_reports_unique_idx").on(
      table.commentId,
      table.reporterId,
    ),
  }),
);

// Roads data (extracted from ArcGIS for offline/local search)
export const roads = pgTable(
  "roads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usrn: integer("usrn").notNull().unique(),
    road: varchar("road", { length: 255 }).notNull(),
    parish: varchar("parish", { length: 100 }).notNull(),
    geometry: jsonb("geometry").notNull(), // GeoJSON Polygon
    centerLat: decimal("center_lat", { precision: 10, scale: 7 }).notNull(),
    centerLng: decimal("center_lng", { precision: 10, scale: 7 }).notNull(),
    bboxMinLng: decimal("bbox_min_lng", { precision: 10, scale: 7 }).notNull(),
    bboxMinLat: decimal("bbox_min_lat", { precision: 10, scale: 7 }).notNull(),
    bboxMaxLng: decimal("bbox_max_lng", { precision: 10, scale: 7 }).notNull(),
    bboxMaxLat: decimal("bbox_max_lat", { precision: 10, scale: 7 }).notNull(),
    dataVersion: varchar("data_version", { length: 50 }).notNull(),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    usrnIdx: index("roads_usrn_idx").on(table.usrn),
    roadIdx: index("roads_road_idx").on(table.road),
    parishIdx: index("roads_parish_idx").on(table.parish),
    roadParishIdx: index("roads_road_parish_idx").on(table.road, table.parish),
    dataVersionIdx: index("roads_data_version_idx").on(table.dataVersion),
  }),
);

// Postcodes data (extracted from ArcGIS for offline/local search)
export const postcodes = pgTable(
  "postcodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postcode: varchar("postcode", { length: 10 }).notNull().unique(),
    lat: decimal("lat", { precision: 10, scale: 7 }).notNull(),
    lng: decimal("lng", { precision: 10, scale: 7 }).notNull(),
    count: integer("count").notNull().default(0),
    dataVersion: varchar("data_version", { length: 50 }).notNull(),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    postcodeIdx: index("postcodes_postcode_idx").on(table.postcode),
    latIdx: index("postcodes_lat_idx").on(table.lat),
    lngIdx: index("postcodes_lng_idx").on(table.lng),
    dataVersionIdx: index("postcodes_data_version_idx").on(table.dataVersion),
  }),
);

// Metadata for roads and postcodes extraction
export const roadPostcodeMetadata = pgTable("road_postcode_metadata", {
  key: varchar("key", { length: 50 }).primaryKey(), // 'roads' or 'postcodes'
  dataVersion: varchar("data_version", { length: 50 }).notNull(),
  totalRecords: integer("total_records").notNull(),
  extractionStartedAt: timestamp("extraction_started_at"),
  extractionCompletedAt: timestamp("extraction_completed_at"),
  lastUpdatedAt: timestamp("last_updated_at").notNull().defaultNow(),
});

export const searchAnalytics = pgTable(
  "search_analytics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    query: varchar("query", { length: 255 }).notNull(),
    resultCount: integer("result_count").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    createdAtIdx: index("search_analytics_created_at_idx").on(table.createdAt),
    queryIdx: index("search_analytics_query_idx").on(table.query),
    noResultsIdx: index("search_analytics_no_results_idx")
      .on(table.resultCount)
      .where(sql`${table.resultCount} = 0`),
  }),
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  closures: many(userClosures),
  votes: many(votes),
  sessions: many(sessions),
  comments: many(comments),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const userClosuresRelations = relations(
  userClosures,
  ({ one, many }) => ({
    user: one(users, {
      fields: [userClosures.userId],
      references: [users.id],
    }),
    votes: many(votes),
    photos: many(photos),
    comments: many(comments),
  }),
);

export const officialClosuresRelations = relations(
  officialClosures,
  ({ many }) => ({
    comments: many(comments),
  }),
);

export const votesRelations = relations(votes, ({ one }) => ({
  userClosure: one(userClosures, {
    fields: [votes.userClosureId],
    references: [userClosures.id],
  }),
  user: one(users, {
    fields: [votes.userId],
    references: [users.id],
  }),
}));

export const officialClosureVotesRelations = relations(
  officialClosureVotes,
  ({ one }) => ({
    officialClosure: one(officialClosures, {
      fields: [officialClosureVotes.officialClosureId],
      references: [officialClosures.id],
    }),
    user: one(users, {
      fields: [officialClosureVotes.userId],
      references: [users.id],
    }),
  }),
);

export const photosRelations = relations(photos, ({ one }) => ({
  userClosure: one(userClosures, {
    fields: [photos.userClosureId],
    references: [userClosures.id],
  }),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  officialClosure: one(officialClosures, {
    fields: [comments.officialClosureId],
    references: [officialClosures.id],
  }),
  userClosure: one(userClosures, {
    fields: [comments.userClosureId],
    references: [userClosures.id],
  }),
  user: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
  reports: many(commentReports),
}));

export const commentReportsRelations = relations(commentReports, ({ one }) => ({
  comment: one(comments, {
    fields: [commentReports.commentId],
    references: [comments.id],
  }),
  reporter: one(users, {
    fields: [commentReports.reporterId],
    references: [users.id],
  }),
  reviewer: one(users, {
    fields: [commentReports.reviewedBy],
    references: [users.id],
  }),
}));

// Types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// Client-safe user type (excludes sensitive fields like passwordHash, resetToken, etc.)
export type ClientUser = {
  id: string;
  email: string;
  username: string | null;
  role: "user" | "admin";
  emailVerified: boolean;
  debugMode?: boolean;
};
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type OfficialClosure = typeof officialClosures.$inferSelect;
export type NewOfficialClosure = typeof officialClosures.$inferInsert;
export type OfficialSign = typeof officialSigns.$inferSelect;
export type NewOfficialSign = typeof officialSigns.$inferInsert;
export type UserClosure = typeof userClosures.$inferSelect;
export type NewUserClosure = typeof userClosures.$inferInsert;
export type Vote = typeof votes.$inferSelect;
export type NewVote = typeof votes.$inferInsert;
export type Photo = typeof photos.$inferSelect;
export type NewPhoto = typeof photos.$inferInsert;
export type ApiCache = typeof apiCache.$inferSelect;
export type NewApiCache = typeof apiCache.$inferInsert;
export type BusStop = typeof busStops.$inferSelect;
export type NewBusStop = typeof busStops.$inferInsert;
export type BusRoute = typeof busRoutes.$inferSelect;
export type NewBusRoute = typeof busRoutes.$inferInsert;
export type RoadRestriction = typeof roadRestrictions.$inferSelect;
export type NewRoadRestriction = typeof roadRestrictions.$inferInsert;
export type SchoolZone = typeof schoolZones.$inferSelect;
export type NewSchoolZone = typeof schoolZones.$inferInsert;
export type RoadEmbargo = typeof roadEmbargos.$inferSelect;
export type NewRoadEmbargo = typeof roadEmbargos.$inferInsert;
export type AdhocNotice = typeof adhocNotices.$inferSelect;
export type NewAdhocNotice = typeof adhocNotices.$inferInsert;
export type SiteSetting = typeof siteSettings.$inferSelect;
export type NewSiteSetting = typeof siteSettings.$inferInsert;
export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
export type CommentReport = typeof commentReports.$inferSelect;
export type NewCommentReport = typeof commentReports.$inferInsert;

export type Road = typeof roads.$inferSelect;
export type NewRoad = typeof roads.$inferInsert;
export type Postcode = typeof postcodes.$inferSelect;
export type NewPostcode = typeof postcodes.$inferInsert;
export type RoadPostcodeMetadata = typeof roadPostcodeMetadata.$inferSelect;
export type NewRoadPostcodeMetadata = typeof roadPostcodeMetadata.$inferInsert;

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
export type UserRole = "user" | "admin";
export type CommentStatus = "visible" | "hidden" | "deleted";
export type ReportReason =
  | "spam"
  | "harassment"
  | "misinformation"
  | "inappropriate"
  | "other";
export type ReportStatus = "pending" | "reviewed" | "dismissed";
