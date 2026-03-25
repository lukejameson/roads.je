import { db, userClosures, votes } from "./db";
import { eq, ne, and, lt, gt, isNull, isNotNull, inArray } from "drizzle-orm";

export async function expireOldClosures(): Promise<number> {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const thirtySixHoursAgo = new Date(now.getTime() - 36 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  let updatedCount = 0;

  const autoResolvedAccidents = await db
    .update(userClosures)
    .set({
      status: "resolved",
      resolvedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(userClosures.type, "accident"),
        eq(userClosures.status, "active"),
        isNull(userClosures.endTime),
        lt(userClosures.createdAt, twentyFourHoursAgo),
      ),
    )
    .returning({ id: userClosures.id });
  updatedCount += autoResolvedAccidents.length;
  if (autoResolvedAccidents.length > 0) {
    console.log(
      `[Closure Expiry] Auto-resolved ${autoResolvedAccidents.length} accidents older than 24 hours`,
    );
  }

  const confirmedActiveAfterResolve = await db
    .selectDistinct({ id: votes.userClosureId })
    .from(votes)
    .innerJoin(userClosures, eq(votes.userClosureId, userClosures.id))
    .where(
      and(
        eq(userClosures.type, "accident"),
        eq(userClosures.status, "resolved"),
        isNull(userClosures.endTime),
        isNotNull(userClosures.resolvedAt),
        eq(votes.voteType, "confirm"),
        gt(votes.createdAt, userClosures.resolvedAt),
      ),
    );

  const unresolvedIds = confirmedActiveAfterResolve
    .map((r) => r.id)
    .filter((id): id is string => id !== null);

  if (unresolvedIds.length > 0) {
    const unresolved = await db
      .update(userClosures)
      .set({
        status: "active",
        resolvedAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .where(inArray(userClosures.id, unresolvedIds))
      .returning({ id: userClosures.id });
    updatedCount += unresolved.length;
    console.log(
      `[Closure Expiry] Un-resolved ${unresolved.length} accidents due to confirm votes after auto-resolve`,
    );
  }

  const autoHiddenAccidents = await db
    .update(userClosures)
    .set({
      status: "hidden",
      updatedAt: now,
    })
    .where(
      and(
        eq(userClosures.type, "accident"),
        eq(userClosures.status, "resolved"),
        isNull(userClosures.endTime),
        isNotNull(userClosures.resolvedAt),
        lt(userClosures.createdAt, thirtySixHoursAgo),
      ),
    )
    .returning({ id: userClosures.id });
  updatedCount += autoHiddenAccidents.length;
  if (autoHiddenAccidents.length > 0) {
    console.log(
      `[Closure Expiry] Auto-hidden ${autoHiddenAccidents.length} resolved accidents 36 hours after creation`,
    );
  }

  const expiredByEndTime = await db
    .update(userClosures)
    .set({
      status: "hidden",
      resolvedAt: now,
      updatedAt: now,
    })
    .where(
      and(eq(userClosures.status, "active"), lt(userClosures.endTime, now)),
    )
    .returning({ id: userClosures.id });
  updatedCount += expiredByEndTime.length;
  if (expiredByEndTime.length > 0) {
    console.log(
      `[Closure Expiry] Expired ${expiredByEndTime.length} closures with passed endTime`,
    );
  }

  const expiredByAge = await db
    .update(userClosures)
    .set({
      status: "hidden",
      resolvedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        ne(userClosures.type, "accident"),
        eq(userClosures.status, "active"),
        isNull(userClosures.endTime),
        lt(userClosures.createdAt, sevenDaysAgo),
      ),
    )
    .returning({ id: userClosures.id });
  updatedCount += expiredByAge.length;
  if (expiredByAge.length > 0) {
    console.log(
      `[Closure Expiry] Expired ${expiredByAge.length} closures older than 7 days without endTime`,
    );
  }

  return updatedCount;
}
