/**
 * Server-side road and postcode data extraction from ArcGIS
 * Processes data and saves to PostgreSQL database
 */

import { db } from './db';
import { roads, postcodes, roadPostcodeMetadata } from './db/schema';
import { eq } from 'drizzle-orm';
import {
	fetchRoadBatch,
	processRoadFeature,
	fetchPostcodeBatch,
	processPostcodeFeature,
	type RoadData,
	type PostcodeData,
	type ExtractionProgress as ClientExtractionProgress
} from '$lib/offline/completeRoadCache';
import {
	calculatePolygonCenter,
	calculateBoundingBox
} from '$lib/utils/geometry';

export interface ExtractionProgress {
	phase:
		| 'initializing'
		| 'fetching_roads'
		| 'processing_roads'
		| 'storing_roads'
		| 'fetching_postcodes'
		| 'processing_postcodes'
		| 'storing_postcodes'
		| 'updating_metadata'
		| 'complete';
	current: number;
	total: number;
	percentage: number;
	message: string;
	errors: string[];
	roadsExtracted: number;
	postcodesExtracted: number;
}

export interface ExtractionResult {
	success: boolean;
	roadsExtracted: number;
	postcodesExtracted: number;
	dataVersion: string;
	errors: string[];
}

type ProgressCallback = (progress: ExtractionProgress) => void;

/**
 * Extract all roads from ArcGIS and save to PostgreSQL
 */
export async function extractRoadsToDatabase(
	onProgress?: ProgressCallback
): Promise<{ success: boolean; roadsExtracted: number; errors: string[] }> {
	const errors: string[] = [];
	const dataVersion = new Date().toISOString().split('T')[0]; // e.g., "2026-01-29"
	const extractedRoads: any[] = [];
	const seenUsrns = new Set<number>(); // Deduplicate roads by USRN
	let offset = 0;
	const batchSize = 2000;
	const maxRetries = 3;

	try {
		onProgress?.({
			phase: 'initializing',
			current: 0,
			total: 0,
			percentage: 0,
			message: 'Starting road extraction...',
			errors,
			roadsExtracted: 0,
			postcodesExtracted: 0
		});

		// Update metadata to mark extraction started
		await db
			.insert(roadPostcodeMetadata)
			.values({
				key: 'roads',
				dataVersion,
				totalRecords: 0,
				extractionStartedAt: new Date(),
				extractionCompletedAt: null,
				lastUpdatedAt: new Date()
			})
			.onConflictDoUpdate({
				target: roadPostcodeMetadata.key,
				set: {
					dataVersion,
					extractionStartedAt: new Date(),
					extractionCompletedAt: null,
					lastUpdatedAt: new Date()
				}
			});

		// Fetch all roads from ArcGIS
		while (true) {
			let batch: any = null;
			let retryCount = 0;

			// Fetch with retry logic
			while (retryCount < maxRetries) {
				try {
					onProgress?.({
						phase: 'fetching_roads',
						current: extractedRoads.length,
						total: extractedRoads.length + batchSize,
						percentage: 0,
						message: `Fetching roads batch at offset ${offset}...`,
						errors,
						roadsExtracted: extractedRoads.length,
						postcodesExtracted: 0
					});

					batch = await fetchRoadBatch(offset, batchSize);
					break;
				} catch (error) {
					retryCount++;
					const errorMsg = error instanceof Error ? error.message : String(error);
					console.error(`Fetch error (attempt ${retryCount}/${maxRetries}):`, errorMsg);

					if (retryCount < maxRetries) {
						const backoffMs = 1000 * Math.pow(2, retryCount);
						await new Promise((resolve) => setTimeout(resolve, backoffMs));
					} else {
						errors.push(`Failed to fetch batch at offset ${offset}: ${errorMsg}`);
						throw error;
					}
				}
			}

			// Check if we have features
			if (!batch || !batch.features || batch.features.length === 0) {
				break;
			}

			onProgress?.({
				phase: 'processing_roads',
				current: extractedRoads.length,
				total: extractedRoads.length + batch.features.length,
				percentage: 0,
				message: `Processing ${batch.features.length} roads...`,
				errors,
				roadsExtracted: extractedRoads.length,
				postcodesExtracted: 0
			});

			// Process each feature and deduplicate by USRN
			for (const feature of batch.features) {
				try {
					const roadData = processRoadFeature(feature);

					// Skip duplicates (ArcGIS doesn't support returnDistinctValues with geometry)
					if (seenUsrns.has(roadData.usrn)) {
						continue;
					}
					seenUsrns.add(roadData.usrn);

					// Convert to database format
					extractedRoads.push({
						usrn: roadData.usrn,
						road: roadData.road,
						parish: roadData.parish,
						geometry: roadData.geometry,
						centerLat: roadData.centerLat.toString(),
						centerLng: roadData.centerLng.toString(),
						bboxMinLng: roadData.bbox.minLng.toString(),
						bboxMinLat: roadData.bbox.minLat.toString(),
						bboxMaxLng: roadData.bbox.maxLng.toString(),
						bboxMaxLat: roadData.bbox.maxLat.toString(),
						dataVersion,
						fetchedAt: new Date(),
						updatedAt: new Date()
					});
				} catch (error) {
					const errorMsg = error instanceof Error ? error.message : String(error);
					console.error(`Error processing road feature:`, errorMsg, feature);
					errors.push(`Failed to process road: ${errorMsg}`);
				}
			}

			// Check if this was the last batch
			if (batch.features.length < batchSize) {
				break;
			}

			// Increment offset
			offset += batchSize;

			// Safety limit
			if (offset > 50000) {
				console.warn('Safety limit reached: 50,000 roads. Stopping extraction.');
				errors.push('Safety limit reached at 50,000 roads');
				break;
			}

			// Sleep to avoid overwhelming the API
			await new Promise((resolve) => setTimeout(resolve, 1000));
		}

		// Store roads in database in batches
		onProgress?.({
			phase: 'storing_roads',
			current: 0,
			total: extractedRoads.length,
			percentage: 0,
			message: `Storing ${extractedRoads.length} roads to database...`,
			errors,
			roadsExtracted: extractedRoads.length,
			postcodesExtracted: 0
		});

		// Delete ALL existing roads first to avoid unique constraint violations
		// This ensures a clean slate for the new extraction
		const existingCount = await db.delete(roads).returning({ count: roads.id });
		console.log(`Deleted ${existingCount.length} existing roads before new extraction`);

		// Store in batches of 100
		const storeBatchSize = 100;
		for (let i = 0; i < extractedRoads.length; i += storeBatchSize) {
			const batch = extractedRoads.slice(i, Math.min(i + storeBatchSize, extractedRoads.length));

			await db.insert(roads).values(batch);

			const current = Math.min(i + storeBatchSize, extractedRoads.length);
			onProgress?.({
				phase: 'storing_roads',
				current,
				total: extractedRoads.length,
				percentage: (current / extractedRoads.length) * 100,
				message: `Stored ${current}/${extractedRoads.length} roads...`,
				errors,
				roadsExtracted: extractedRoads.length,
				postcodesExtracted: 0
			});
		}

		// Update metadata
		await db
			.update(roadPostcodeMetadata)
			.set({
				totalRecords: extractedRoads.length,
				extractionCompletedAt: new Date(),
				lastUpdatedAt: new Date()
			})
			.where(eq(roadPostcodeMetadata.key, 'roads'));

		onProgress?.({
			phase: 'complete',
			current: extractedRoads.length,
			total: extractedRoads.length,
			percentage: 100,
			message: `Extraction complete! ${extractedRoads.length} roads saved.`,
			errors,
			roadsExtracted: extractedRoads.length,
			postcodesExtracted: 0
		});

		return {
			success: true,
			roadsExtracted: extractedRoads.length,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Road extraction failed:', errorMsg);
		errors.push(`Fatal error: ${errorMsg}`);

		// Mark extraction as failed
		await db
			.update(roadPostcodeMetadata)
			.set({
				extractionCompletedAt: new Date(),
				lastUpdatedAt: new Date()
			})
			.where(eq(roadPostcodeMetadata.key, 'roads'))
			.catch(console.error);

		onProgress?.({
			phase: 'complete',
			current: 0,
			total: 0,
			percentage: 0,
			message: 'Road extraction failed',
			errors,
			roadsExtracted: extractedRoads.length,
			postcodesExtracted: 0
		});

		return {
			success: false,
			roadsExtracted: extractedRoads.length,
			errors
		};
	}
}

/**
 * Extract all postcodes from ArcGIS and save to PostgreSQL
 */
export async function extractPostcodesToDatabase(
	onProgress?: ProgressCallback
): Promise<{ success: boolean; postcodesExtracted: number; errors: string[] }> {
	const errors: string[] = [];
	const dataVersion = new Date().toISOString().split('T')[0];
	const extractedPostcodes: any[] = [];
	const maxRetries = 3;

	try {
		onProgress?.({
			phase: 'initializing',
			current: 0,
			total: 0,
			percentage: 0,
			message: 'Starting postcode extraction...',
			errors,
			roadsExtracted: 0,
			postcodesExtracted: 0
		});

		// Update metadata to mark extraction started
		await db
			.insert(roadPostcodeMetadata)
			.values({
				key: 'postcodes',
				dataVersion,
				totalRecords: 0,
				extractionStartedAt: new Date(),
				extractionCompletedAt: null,
				lastUpdatedAt: new Date()
			})
			.onConflictDoUpdate({
				target: roadPostcodeMetadata.key,
				set: {
					dataVersion,
					extractionStartedAt: new Date(),
					extractionCompletedAt: null,
					lastUpdatedAt: new Date()
				}
			});

		// Fetch all postcodes from ArcGIS (no pagination - the API doesn't support it)
		let batch: any = null;
		let retryCount = 0;

		// Fetch with retry logic
		while (retryCount < maxRetries) {
			try {
				onProgress?.({
					phase: 'fetching_postcodes',
					current: 0,
					total: 0,
					percentage: 0,
					message: 'Fetching all postcodes from ArcGIS...',
					errors,
					roadsExtracted: 0,
					postcodesExtracted: 0
				});

				// Pass 0,0 for offset/batchSize - the function now fetches all at once
				batch = await fetchPostcodeBatch(0, 0);
				break;
			} catch (error) {
				retryCount++;
				const errorMsg = error instanceof Error ? error.message : String(error);
				console.error(`Fetch error (attempt ${retryCount}/${maxRetries}):`, errorMsg);

				if (retryCount < maxRetries) {
					const backoffMs = 1000 * Math.pow(2, retryCount);
					await new Promise((resolve) => setTimeout(resolve, backoffMs));
				} else {
					errors.push(`Failed to fetch postcodes: ${errorMsg}`);
					throw error;
				}
			}
		}

		// Check if we have features
		if (!batch || !batch.features || batch.features.length === 0) {
			throw new Error('No postcodes returned from ArcGIS API');
		}

		onProgress?.({
			phase: 'processing_postcodes',
			current: 0,
			total: batch.features.length,
			percentage: 0,
			message: `Processing ${batch.features.length} postcodes...`,
			errors,
			roadsExtracted: 0,
			postcodesExtracted: 0
		});

		// Process each feature
		for (const feature of batch.features) {
			try {
				const postcodeData = processPostcodeFeature(feature);

				// Convert to database format
				extractedPostcodes.push({
					postcode: postcodeData.postcode,
					lat: postcodeData.lat.toString(),
					lng: postcodeData.lng.toString(),
					count: postcodeData.count,
					dataVersion,
					fetchedAt: new Date(),
					updatedAt: new Date()
				});
			} catch (error) {
				const errorMsg = error instanceof Error ? error.message : String(error);
				console.error(`Error processing postcode feature:`, errorMsg, feature);
				errors.push(`Failed to process postcode: ${errorMsg}`);
			}
		}

		// Store postcodes in database in batches
		onProgress?.({
			phase: 'storing_postcodes',
			current: 0,
			total: extractedPostcodes.length,
			percentage: 0,
			message: `Storing ${extractedPostcodes.length} postcodes to database...`,
			errors,
			roadsExtracted: 0,
			postcodesExtracted: extractedPostcodes.length
		});

		// Delete ALL existing postcodes first to avoid unique constraint violations
		const existingCount = await db.delete(postcodes).returning({ count: postcodes.id });
		console.log(`Deleted ${existingCount.length} existing postcodes before new extraction`);

		// Store in batches of 100
		const storeBatchSize = 100;
		for (let i = 0; i < extractedPostcodes.length; i += storeBatchSize) {
			const batch = extractedPostcodes.slice(
				i,
				Math.min(i + storeBatchSize, extractedPostcodes.length)
			);

			await db.insert(postcodes).values(batch);

			const current = Math.min(i + storeBatchSize, extractedPostcodes.length);
			onProgress?.({
				phase: 'storing_postcodes',
				current,
				total: extractedPostcodes.length,
				percentage: (current / extractedPostcodes.length) * 100,
				message: `Stored ${current}/${extractedPostcodes.length} postcodes...`,
				errors,
				roadsExtracted: 0,
				postcodesExtracted: extractedPostcodes.length
			});
		}

		// Update metadata
		await db
			.update(roadPostcodeMetadata)
			.set({
				totalRecords: extractedPostcodes.length,
				extractionCompletedAt: new Date(),
				lastUpdatedAt: new Date()
			})
			.where(eq(roadPostcodeMetadata.key, 'postcodes'));

		onProgress?.({
			phase: 'complete',
			current: extractedPostcodes.length,
			total: extractedPostcodes.length,
			percentage: 100,
			message: `Extraction complete! ${extractedPostcodes.length} postcodes saved.`,
			errors,
			roadsExtracted: 0,
			postcodesExtracted: extractedPostcodes.length
		});

		return {
			success: true,
			postcodesExtracted: extractedPostcodes.length,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Postcode extraction failed:', errorMsg);
		errors.push(`Fatal error: ${errorMsg}`);

		// Mark extraction as failed
		await db
			.update(roadPostcodeMetadata)
			.set({
				extractionCompletedAt: new Date(),
				lastUpdatedAt: new Date()
			})
			.where(eq(roadPostcodeMetadata.key, 'postcodes'))
			.catch(console.error);

		onProgress?.({
			phase: 'complete',
			current: 0,
			total: 0,
			percentage: 0,
			message: 'Postcode extraction failed',
			errors,
			roadsExtracted: 0,
			postcodesExtracted: extractedPostcodes.length
		});

		return {
			success: false,
			postcodesExtracted: extractedPostcodes.length,
			errors
		};
	}
}

/**
 * Extract both roads and postcodes
 */
export async function extractAllToDatabase(
	onProgress?: ProgressCallback
): Promise<ExtractionResult> {
	const errors: string[] = [];
	const dataVersion = new Date().toISOString().split('T')[0];

	try {
		// Extract roads
		const roadsResult = await extractRoadsToDatabase(onProgress);
		errors.push(...roadsResult.errors);

		if (!roadsResult.success) {
			return {
				success: false,
				roadsExtracted: roadsResult.roadsExtracted,
				postcodesExtracted: 0,
				dataVersion,
				errors
			};
		}

		// Extract postcodes
		const postcodesResult = await extractPostcodesToDatabase(onProgress);
		errors.push(...postcodesResult.errors);

		onProgress?.({
			phase: 'complete',
			current: roadsResult.roadsExtracted + postcodesResult.postcodesExtracted,
			total: roadsResult.roadsExtracted + postcodesResult.postcodesExtracted,
			percentage: 100,
			message: `Extraction complete! ${roadsResult.roadsExtracted} roads, ${postcodesResult.postcodesExtracted} postcodes`,
			errors,
			roadsExtracted: roadsResult.roadsExtracted,
			postcodesExtracted: postcodesResult.postcodesExtracted
		});

		return {
			success: roadsResult.success && postcodesResult.success,
			roadsExtracted: roadsResult.roadsExtracted,
			postcodesExtracted: postcodesResult.postcodesExtracted,
			dataVersion,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Extraction failed:', errorMsg);
		errors.push(`Fatal error: ${errorMsg}`);

		return {
			success: false,
			roadsExtracted: 0,
			postcodesExtracted: 0,
			dataVersion,
			errors
		};
	}
}
