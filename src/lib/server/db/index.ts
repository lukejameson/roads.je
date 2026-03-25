import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { env } from "$env/dynamic/private";

// Lazy initialization to avoid errors during build-time analysis
let _client: ReturnType<typeof postgres> | null = null;
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

function getClient() {
  if (!_client) {
    const connectionString = env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is required");
    }
    _client = postgres(connectionString, {
      // Connection pool settings optimized for 500-1000+ daily users
      // with ~71s average session time
      max: 30, // Handle peak concurrent load (500-1000 daily users)
      idle_timeout: 60 * 10, // 10 minutes: close idle connections to prevent accumulation
      connect_timeout: 30, // 30 second timeout when establishing new connections
      max_lifetime: 60 * 60, // 60 minutes: recycle connections to prevent stale connections
    });
  }
  return _client;
}

function getDb() {
  if (!_db) {
    _db = drizzle(getClient(), { schema });
  }
  return _db;
}

/**
 * Execute a database query with retry logic for connection failures.
 * This prevents 500 errors when connections are stale/closed after idle periods.
 */
async function executeWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 3,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      const errorMessage = lastError.message?.toLowerCase() || "";

      // Check if it's a connection-related error
      const isConnectionError =
        errorMessage.includes("connection") ||
        errorMessage.includes("closed") ||
        errorMessage.includes("terminated") ||
        errorMessage.includes("timeout") ||
        errorMessage.includes("network") ||
        errorMessage.includes("econnreset") ||
        errorMessage.includes("socket");

      if (!isConnectionError || attempt === maxRetries) {
        throw error;
      }

      console.warn(
        `[DB] Connection error on attempt ${attempt}/${maxRetries}, retrying...`,
        errorMessage,
      );

      // Wait before retry (exponential backoff: 100ms, 200ms, 400ms)
      await new Promise((resolve) =>
        setTimeout(resolve, 100 * Math.pow(2, attempt - 1)),
      );

      // Force reconnection on next attempt by clearing the client
      // postgres.js will create a new connection automatically
      _client = null;
      _db = null;
    }
  }

  throw lastError;
}

/**
 * Creates a recursive proxy that wraps all function calls with retry logic.
 * This handles Drizzle's chainable query builder methods (select().from().where()...)
 */
function createRetryProxy<T extends object>(target: T, dbInstance: any): T {
  return new Proxy(target, {
    get(obj, prop) {
      const value = (obj as any)[prop];

      if (typeof value === "function") {
        return (...args: any[]) => {
          const result = value.apply(obj, args);

          // If the result is an object with methods (like a query builder),
          // wrap it recursively so chainable methods also get retry logic
          if (result !== null && typeof result === "object") {
            return createRetryProxy(result, dbInstance);
          }

          return result;
        };
      }

      // If it's a thenable (Promise-like), wrap the execution with retry
      if (value && typeof value.then === "function") {
        return executeWithRetry(() => value);
      }

      return value;
    },
  });
}

/**
 * Database proxy that wraps all operations with retry logic.
 * This ensures that stale connections don't cause 500 errors.
 */
export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop) {
    const dbInstance = getDb();
    const value = (dbInstance as any)[prop];

    // If it's a function (like query, select, insert, etc.), wrap it with retry
    if (typeof value === "function") {
      return (...args: any[]) => {
        const result = value.apply(dbInstance, args);

        // If the result is an object with methods (like a query builder),
        // wrap it recursively so chainable methods also get retry logic
        if (result !== null && typeof result === "object") {
          return createRetryProxy(result, dbInstance);
        }

        return executeWithRetry(() => result);
      };
    }

    return value;
  },
});

export * from "./schema";
