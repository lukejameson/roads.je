import type { Handle } from '@sveltejs/kit';
import { getSession, getSessionCookieName, ensureAdminExists } from '$lib/server/auth';
import { startCronJobs } from '$lib/server/cron';
import { dev } from '$app/environment';
import { db } from '$lib/server/db';
import { roads, postcodes } from '$lib/server/db/schema';
import { sql } from 'drizzle-orm';
import { extractAllToDatabase } from '$lib/server/roadDataExtraction';

let initialized = false;

/**
 * Check if roads and postcodes exist in the database
 * If not, automatically extract them from ArcGIS
 */
async function ensureRoadDataExists() {
	try {
		console.log('Checking if road and postcode data exists...');

		// Check if roads exist
		const roadsCount = await db
			.select({ count: sql<number>`count(*)` })
			.from(roads)
			.then(result => Number(result[0]?.count || 0));

		// Check if postcodes exist
		const postcodesCount = await db
			.select({ count: sql<number>`count(*)` })
			.from(postcodes)
			.then(result => Number(result[0]?.count || 0));

		console.log(`Found ${roadsCount} roads and ${postcodesCount} postcodes in database`);

		// If either is missing, extract both
		if (roadsCount === 0 || postcodesCount === 0) {
			console.log('Road or postcode data is missing. Starting automatic extraction...');
			console.log('This may take several minutes. The server will be ready once extraction completes.');

			const result = await extractAllToDatabase((progress) => {
				// Log progress every 10%
				if (progress.percentage % 10 === 0 || progress.phase === 'complete') {
					console.log(`[${progress.phase}] ${progress.message} (${Math.round(progress.percentage)}%)`);
				}
			});

			if (result.success) {
				console.log(`✓ Data extraction complete! Extracted ${result.roadsExtracted} roads and ${result.postcodesExtracted} postcodes`);
			} else {
				console.error('✗ Data extraction failed:', result.errors);
			}
		} else {
			console.log('✓ Road and postcode data already exists');
		}
	} catch (error) {
		console.error('Error checking/extracting road data:', error);
		// Don't throw - allow server to start even if extraction fails
	}
}

async function initialize() {
	if (initialized) return;
	initialized = true;

	try {
		await ensureAdminExists();
		await ensureRoadDataExists();
		startCronJobs();
	} catch (error) {
		console.error('Server initialization error:', error);
	}
}

// Security headers for all responses
function getSecurityHeaders(): Record<string, string> {
	return {
		// Prevent clickjacking
		'X-Frame-Options': 'DENY',
		// Prevent MIME type sniffing
		'X-Content-Type-Options': 'nosniff',
		// Enable XSS filter (legacy browsers)
		'X-XSS-Protection': '1; mode=block',
		// Referrer policy - don't leak full URLs
		'Referrer-Policy': 'strict-origin-when-cross-origin',
		// Permissions policy - disable unnecessary features
		'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), interest-cohort=()',
		// Only in production: HSTS (require HTTPS)
		...(dev ? {} : { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' })
	};
}

// Validate origin for state-changing requests (CSRF protection)
function isValidOrigin(request: Request, url: URL): boolean {
	const origin = request.headers.get('origin');
	const referer = request.headers.get('referer');

	// For non-state-changing methods, allow
	if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
		return true;
	}

	// In development, be more lenient
	if (dev) {
		return true;
	}

	// Check origin header first (preferred)
	if (origin) {
		try {
			const originUrl = new URL(origin);
			return originUrl.host === url.host;
		} catch {
			return false;
		}
	}

	// Fall back to referer header
	if (referer) {
		try {
			const refererUrl = new URL(referer);
			return refererUrl.host === url.host;
		} catch {
			return false;
		}
	}

	// If neither header present, block for API routes but allow for form submissions
	// (some browsers don't send origin for same-origin requests)
	return !url.pathname.startsWith('/api/');
}

export const handle: Handle = async ({ event, resolve }) => {
	// Initialize on first request
	await initialize();

	// CSRF protection for state-changing requests
	if (!isValidOrigin(event.request, event.url)) {
		return new Response(JSON.stringify({ error: 'Invalid request origin' }), {
			status: 403,
			headers: {
				'Content-Type': 'application/json',
				...getSecurityHeaders()
			}
		});
	}

	// Get session from cookie
	const sessionId = event.cookies.get(getSessionCookieName());

	if (sessionId) {
		const sessionData = await getSession(sessionId);
		if (sessionData) {
			event.locals.user = sessionData.user;
			event.locals.sessionId = sessionId;
		} else {
			event.locals.user = null;
			event.locals.sessionId = null;
		}
	} else {
		event.locals.user = null;
		event.locals.sessionId = null;
	}

	const response = await resolve(event);

	// Add security headers to all responses
	const securityHeaders = getSecurityHeaders();
	for (const [key, value] of Object.entries(securityHeaders)) {
		response.headers.set(key, value);
	}

	return response;
};
