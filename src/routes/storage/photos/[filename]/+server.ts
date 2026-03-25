import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { config } from '$lib/server/env';

export const GET: RequestHandler = async ({ params }) => {
	const { filename } = params;

	// Validate filename to prevent directory traversal
	if (!filename || filename.includes('..') || filename.includes('/')) {
		throw error(400, 'Invalid filename');
	}

	// Only allow specific extensions
	if (!filename.endsWith('.webp')) {
		throw error(400, 'Invalid file type');
	}

	const filepath = join(config.photos.storagePath, filename);

	try {
		const file = await readFile(filepath);

		return new Response(file, {
			headers: {
				'Content-Type': 'image/webp',
				'Cache-Control': 'public, max-age=604800, immutable'
			}
		});
	} catch (err) {
		throw error(404, 'Photo not found');
	}
};
