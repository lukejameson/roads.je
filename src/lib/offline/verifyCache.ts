/**
 * Database verification and inspection utility for complete road cache
 */

import type { IDBPDatabase } from 'idb';
import { initCompleteRoadCacheDB } from './completeRoadCache';

export interface DatabaseReport {
	healthy: boolean;
	stores: Record<string, { count: number; samples?: any[] }>;
	storeNames: string[];
	totalRecords: number;
	estimatedMB: number;
	error?: string;
}

/**
 * Inspect the complete road cache database
 * Returns detailed information about each store
 */
export async function inspectDatabase(): Promise<DatabaseReport> {
	try {
		const db = await initCompleteRoadCacheDB();

		// Get store names
		const storeNames = Array.from(db.objectStoreNames);

		// Count records in each store
		const stores: Record<string, { count: number; samples?: any[] }> = {};
		let totalRecords = 0;

		// Roads store
		if (storeNames.includes('roads')) {
			const roadsCount = await db.count('roads');
			const roadsSamples = await db.getAll('roads', undefined, 3);
			stores.roads = { count: roadsCount, samples: roadsSamples };
			totalRecords += roadsCount;
		}

		// Postcodes store
		if (storeNames.includes('postcodes')) {
			const postcodesCount = await db.count('postcodes');
			const postcodesSamples = await db.getAll('postcodes', undefined, 3);
			stores.postcodes = { count: postcodesCount, samples: postcodesSamples };
			totalRecords += postcodesCount;
		}

		// Metadata store
		if (storeNames.includes('metadata')) {
			const metadataCount = await db.count('metadata');
			const metadataSamples = await db.getAll('metadata');
			stores.metadata = { count: metadataCount, samples: metadataSamples };
		}

		// Search index store
		if (storeNames.includes('searchIndex')) {
			const searchIndexCount = await db.count('searchIndex');
			stores.searchIndex = { count: searchIndexCount };
		}

		// Calculate estimated storage
		// Roads: ~8KB each, Postcodes: ~50 bytes each
		const roadCount = stores.roads?.count || 0;
		const postcodeCount = stores.postcodes?.count || 0;
		const estimatedBytes = roadCount * 8000 + postcodeCount * 50;
		const estimatedMB = estimatedBytes / (1024 * 1024);

		return {
			healthy: true,
			stores,
			storeNames,
			totalRecords,
			estimatedMB
		};
	} catch (error) {
		return {
			healthy: false,
			stores: {},
			storeNames: [],
			totalRecords: 0,
			estimatedMB: 0,
			error: error instanceof Error ? error.message : String(error)
		};
	}
}

/**
 * Print a formatted database report to console
 * Exits with code 1 if unhealthy, 0 if healthy
 */
export async function printDatabaseReport(): Promise<void> {
	console.log('\n📊 Complete Road Cache Database Report\n');
	console.log('═'.repeat(60));

	const report = await inspectDatabase();

	if (!report.healthy) {
		console.log('\n❌ Database Error:', report.error);
		console.log('\nDatabase is not healthy. It may not exist yet or there was an error.\n');
		process.exit(1);
	}

	// Database info
	console.log(`\n✓ Database: roads-gg-complete-cache`);
	console.log(`  Stores: ${report.storeNames.join(', ')}`);
	console.log(`  Total Records: ${report.totalRecords.toLocaleString()}`);
	console.log(`  Estimated Storage: ${report.estimatedMB.toFixed(2)} MB\n`);

	// Roads store
	if (report.stores.roads) {
		console.log(`📍 Roads Store: ${report.stores.roads.count.toLocaleString()} records`);
		if (report.stores.roads.samples && report.stores.roads.samples.length > 0) {
			console.log('   Samples:');
			report.stores.roads.samples.forEach((road: any) => {
				console.log(
					`   - ${road.road} (${road.parish}) [USRN: ${road.usrn}]`
				);
			});
		}
		console.log('');
	}

	// Postcodes store
	if (report.stores.postcodes) {
		console.log(`📮 Postcodes Store: ${report.stores.postcodes.count.toLocaleString()} records`);
		if (report.stores.postcodes.samples && report.stores.postcodes.samples.length > 0) {
			console.log('   Samples:');
			report.stores.postcodes.samples.forEach((postcode: any) => {
				console.log(
					`   - ${postcode.postcode} (${postcode.lat.toFixed(4)}, ${postcode.lng.toFixed(4)})`
				);
			});
		}
		console.log('');
	}

	// Search index
	if (report.stores.searchIndex) {
		console.log(`🔍 Search Index: ${report.stores.searchIndex.count.toLocaleString()} terms\n`);
	}

	// Metadata
	if (report.stores.metadata) {
		console.log(`📋 Metadata: ${report.stores.metadata.count} entries`);
		if (report.stores.metadata.samples && report.stores.metadata.samples.length > 0) {
			report.stores.metadata.samples.forEach((meta: any) => {
				const date = new Date(meta.lastUpdated).toLocaleString();
				console.log(
					`   ${meta.key}: ${meta.totalRecords.toLocaleString()} records (updated ${date})`
				);
			});
		}
		console.log('');
	}

	console.log('═'.repeat(60));
	console.log('✅ All checks passed\n');

	process.exit(0);
}
