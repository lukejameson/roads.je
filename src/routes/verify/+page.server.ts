import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Must be logged in to verify
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	// If already verified, redirect to home
	if (locals.user.emailVerified) {
		throw redirect(302, '/');
	}

	return {
		email: locals.user.email
	};
};
