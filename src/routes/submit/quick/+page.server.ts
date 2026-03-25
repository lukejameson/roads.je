import type { PageServerLoad } from "./$types";
import { redirect } from "@sveltejs/kit";

export const load: PageServerLoad = async ({ locals }) => {
  // Require authentication (same as regular submit)
  if (!locals.user) {
    throw redirect(302, "/submit/signup");
  }

  return {
    user: locals.user,
  };
};
