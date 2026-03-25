import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		user: locals.user ? {
			id: locals.user.id,
			email: locals.user.email,
			username: locals.user.username,
			role: locals.user.role,
			emailVerified: locals.user.emailVerified !== null,
			debugMode: locals.user.debugMode
		} : null
	};
};
