import { env } from "$env/dynamic/private";

export const config = {
  database: {
    url: env.DATABASE_URL || "",
  },
  session: {
    secret: env.SESSION_SECRET || "development-secret-change-in-production",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
  },
  admin: {
    email: env.ADMIN_EMAIL || "",
    password: env.ADMIN_PASSWORD || "",
  },
  photos: {
    storagePath: env.PHOTO_STORAGE_PATH || "./storage/photos",
    maxSizeMb: parseInt(env.PHOTO_MAX_SIZE_MB || "5", 10),
  },
  arcgis: {
    apiUrl:
      env.ARCGIS_API_URL ||
      "https://roadworks.gov.je/arcgis/rest/services/JSWFeatureService/MapServer",
  },
  cache: {
    ttlMinutes: parseInt(env.CACHE_TTL_MINUTES || "30", 10),
  },
  email: {
    resendApiKey: env.RESEND_API_KEY || "",
    fromAddress: env.EMAIL_FROM || "noreply@roads.je",
    fromName: env.EMAIL_FROM_NAME || "roads.je",
    contactEmail: env.CONTACT_EMAIL || "",
    verificationEnabled: env.EMAIL_VERIFICATION_ENABLED !== "false",
  },
};
