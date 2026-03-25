import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { db, userClosures } from "$lib/server/db";
import { eq, desc } from "drizzle-orm";
import { env } from "$env/dynamic/public";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) {
    throw redirect(302, "/login");
  }

  const closures = await db
    .select()
    .from(userClosures)
    .where(eq(userClosures.userId, locals.user.id))
    .orderBy(desc(userClosures.createdAt));

  return {
    user: {
      id: locals.user.id,
      email: locals.user.email,
      username: locals.user.username,
      role: locals.user.role,
      debugMode: locals.user.debugMode,
      createdAt: locals.user.createdAt.toISOString(),
    },
    closures,
  };
};
