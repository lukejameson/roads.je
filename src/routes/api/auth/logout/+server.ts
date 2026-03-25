import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { deleteSession, createLogoutCookie } from '$lib/server/auth';

export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.sessionId) {
		throw error(401, 'Not authenticated');
	}

	await deleteSession(locals.sessionId);

	return json(
		{ success: true },
		{
			headers: {
				'Set-Cookie': createLogoutCookie()
			}
		}
	);
};
