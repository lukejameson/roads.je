import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { db, userClosures, photos, votes } from "$lib/server/db";
import { eq, and, or } from "drizzle-orm";
import { env } from "$env/dynamic/public";
import type { GeoJSONGeometry, VoteType } from "$lib/types";

export const load: PageServerLoad = async ({
  params,
  locals,
  getClientAddress,
}) => {
  const { id } = params;
  const ip = getClientAddress();

  const [closure] = await db
    .select()
    .from(userClosures)
    .where(eq(userClosures.id, id));

  if (!closure) {
    throw error(404, "Closure not found");
  }

  const closurePhotos = await db
    .select()
    .from(photos)
    .where(eq(photos.userClosureId, id));

  const closureVotes = await db
    .select()
    .from(votes)
    .where(eq(votes.userClosureId, id));

  const voteCounts = {
    confirm: closureVotes.filter((v) => v.voteType === "confirm").length,
    dispute: closureVotes.filter((v) => v.voteType === "dispute").length,
    resolved: closureVotes.filter((v) => v.voteType === "resolved").length,
  };

  // Find the user's existing vote (by userId if logged in, or by IP address)
  let userVote: VoteType | undefined;
  const userVoteConditions = locals.user
    ? or(
        and(eq(votes.userClosureId, id), eq(votes.userId, locals.user.id)),
        and(eq(votes.userClosureId, id), eq(votes.ipAddress, ip)),
      )
    : and(eq(votes.userClosureId, id), eq(votes.ipAddress, ip));

  const [existingVote] = await db
    .select()
    .from(votes)
    .where(userVoteConditions);

  if (existingVote) {
    userVote = existingVote.voteType as VoteType;
  }

  return {
    closure: {
      ...closure,
      geometry: closure.geometry as GeoJSONGeometry | null,
      photos: closurePhotos.map((p) => ({
        id: p.id,
        url: `/storage/photos/${p.filename}`,
      })),
      voteCounts,
      userVote,
    },
    user: locals.user
      ? {
          id: locals.user.id,
          email: locals.user.email,
          role: locals.user.role,
        }
      : null,
  };
};
