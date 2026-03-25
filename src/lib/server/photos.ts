import sharp from 'sharp';
import { db, photos, userClosures, type NewPhoto } from './db';
import { eq, and, lt, isNotNull } from 'drizzle-orm';
import { config } from './env';
import { mkdir, unlink, stat } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';

const MAX_DIMENSION = 1920;
const WEBP_QUALITY = 80;

export async function ensureStorageDirectory(): Promise<void> {
	try {
		await mkdir(config.photos.storagePath, { recursive: true });
	} catch (error) {
		// Directory already exists
	}
}

export async function processAndSavePhoto(
	buffer: Buffer,
	originalFilename: string
): Promise<{ filename: string; filepath: string; filesize: number }> {
	await ensureStorageDirectory();

	// Generate unique filename
	const id = randomUUID();
	const filename = `${id}.webp`;
	const filepath = join(config.photos.storagePath, filename);

	// Process image with sharp
	const processedBuffer = await sharp(buffer)
		.resize(MAX_DIMENSION, MAX_DIMENSION, {
			fit: 'inside',
			withoutEnlargement: true
		})
		.webp({ quality: WEBP_QUALITY })
		.toBuffer();

	// Save to filesystem
	await sharp(processedBuffer).toFile(filepath);

	const stats = await stat(filepath);

	return {
		filename,
		filepath,
		filesize: stats.size
	};
}

export async function createPhotoRecord(
	userClosureId: string | null,
	filename: string,
	filepath: string,
	filesize: number
): Promise<typeof photos.$inferSelect> {
	const [photo] = await db.insert(photos).values({
		userClosureId,
		filename,
		filepath,
		filesize
	}).returning();

	return photo;
}

export async function deletePhoto(photoId: string): Promise<void> {
	const [photo] = await db.select()
		.from(photos)
		.where(eq(photos.id, photoId));

	if (photo) {
		try {
			await unlink(photo.filepath);
		} catch (error) {
			console.error(`Failed to delete file ${photo.filepath}:`, error);
		}
		await db.delete(photos).where(eq(photos.id, photoId));
	}
}

export async function cleanupResolvedPhotos(): Promise<void> {
	// Find photos where parent closure is resolved AND resolved_at > 7 days ago
	const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

	const photosToDelete = await db.select({
		id: photos.id,
		filepath: photos.filepath
	})
		.from(photos)
		.innerJoin(userClosures, eq(photos.userClosureId, userClosures.id))
		.where(
			and(
				eq(userClosures.status, 'resolved'),
				isNotNull(userClosures.resolvedAt),
				lt(userClosures.resolvedAt, sevenDaysAgo)
			)
		);

	console.log(`Found ${photosToDelete.length} photos to cleanup`);

	for (const photo of photosToDelete) {
		try {
			await unlink(photo.filepath);
			await db.delete(photos).where(eq(photos.id, photo.id));
			console.log(`Deleted photo: ${photo.filepath}`);
		} catch (error) {
			console.error(`Failed to delete photo ${photo.id}:`, error);
		}
	}
}

export async function countPhotosForClosure(closureId: string): Promise<number> {
	const result = await db.select()
		.from(photos)
		.where(eq(photos.userClosureId, closureId));
	return result.length;
}
