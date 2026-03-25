import type { OfficialClosure, UserClosure } from '$lib/types';

/**
 * Simple hash function for strings
 * Uses djb2 algorithm - fast and good distribution
 */
function djb2Hash(str: string): string {
	let hash = 5381;
	for (let i = 0; i < str.length; i++) {
		hash = ((hash << 5) + hash) + str.charCodeAt(i);
		hash = hash & hash; // Convert to 32-bit integer
	}
	return Math.abs(hash).toString(36);
}

/**
 * Compute a hash of closure data for change detection
 * Includes IDs and update timestamps to detect any changes
 */
export function computeClosureHash(
	officialClosures: OfficialClosure[],
	userClosures: UserClosure[]
): string {
	const parts: string[] = [];

	// Add official closure fingerprints
	for (const c of officialClosures) {
		parts.push(`o-${c.id}-${c.fid}`);
	}

	// Add user closure fingerprints (include updatedAt for status changes)
	for (const c of userClosures) {
		const updated = c.updatedAt ? new Date(c.updatedAt).getTime() : 0;
		parts.push(`u-${c.id}-${updated}`);
	}

	// Sort for consistent ordering
	parts.sort();

	// Create hash
	return djb2Hash(parts.join(','));
}

/**
 * Server-side hash computation from raw counts and timestamps
 * Lighter weight than sending full closure data
 */
export function computeServerHash(
	officialCount: number,
	userCount: number,
	lastOfficialUpdate: Date | null,
	lastUserUpdate: Date | null
): string {
	const parts = [
		`oc:${officialCount}`,
		`uc:${userCount}`,
		`ou:${lastOfficialUpdate?.getTime() ?? 0}`,
		`uu:${lastUserUpdate?.getTime() ?? 0}`
	];
	return djb2Hash(parts.join('-'));
}
