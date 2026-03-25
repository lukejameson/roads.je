import { getDB, type PendingSubmission } from './db';
import { pendingCount, syncInProgress, checkOnline, addFailedSubmission } from './networkStatus';

const MAX_RETRIES = 3;

// Deep clone to remove Svelte 5 Proxy objects (IndexedDB can't clone proxies)
function toPlainObject<T>(obj: T): T {
	return JSON.parse(JSON.stringify(obj));
}

// Generate unique ID
function generateId(): string {
	return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Add a submission to the queue
export async function enqueueSubmission(
	type: PendingSubmission['type'],
	payload: Record<string, unknown>
): Promise<string> {
	const db = await getDB();
	const id = generateId();

	const submission: PendingSubmission = {
		id,
		type,
		payload: toPlainObject(payload), // Convert to plain object to avoid Proxy cloning issues
		createdAt: Date.now(),
		retryCount: 0
	};

	await db.add('pendingSubmissions', submission);
	await updatePendingCount();

	// Try to register for background sync if available
	await registerBackgroundSync();

	return id;
}

// Get all pending submissions
export async function getPendingSubmissions(): Promise<PendingSubmission[]> {
	const db = await getDB();
	const index = db.transaction('pendingSubmissions', 'readonly')
		.objectStore('pendingSubmissions')
		.index('by-created-at');
	return index.getAll();
}

// Get a specific pending submission
export async function getPendingSubmission(id: string): Promise<PendingSubmission | undefined> {
	const db = await getDB();
	return db.get('pendingSubmissions', id);
}

// Remove a submission from the queue
export async function removeSubmission(id: string): Promise<void> {
	const db = await getDB();
	await db.delete('pendingSubmissions', id);
	await updatePendingCount();
}

// Update a submission (e.g., after failed retry)
export async function updateSubmission(submission: PendingSubmission): Promise<void> {
	const db = await getDB();
	await db.put('pendingSubmissions', submission);
}

// Process the queue
export interface SyncResult {
	id: string;
	success: boolean;
	error?: string;
}

export async function processQueue(): Promise<SyncResult[]> {
	if (!checkOnline()) {
		return [];
	}

	syncInProgress.set(true);
	const results: SyncResult[] = [];

	try {
		const submissions = await getPendingSubmissions();

		for (const submission of submissions) {
			try {
				await processSubmission(submission);
				await removeSubmission(submission.id);
				results.push({ id: submission.id, success: true });
			} catch (error) {
				const errorMessage = error instanceof Error ? error.message : 'Unknown error';

				// Update retry count
				submission.retryCount++;
				submission.lastError = errorMessage;

				if (submission.retryCount >= MAX_RETRIES) {
					// Max retries reached, remove from queue and notify user
					await removeSubmission(submission.id);
					addFailedSubmission(submission.id, submission.type, errorMessage);
					results.push({
						id: submission.id,
						success: false,
						error: `Failed after ${MAX_RETRIES} retries: ${errorMessage}`
					});
				} else {
					// Keep in queue for retry
					await updateSubmission(submission);
					results.push({
						id: submission.id,
						success: false,
						error: `Retry ${submission.retryCount}/${MAX_RETRIES}: ${errorMessage}`
					});
				}
			}
		}
	} finally {
		syncInProgress.set(false);
		await updatePendingCount();
	}

	return results;
}

// Process a single submission
async function processSubmission(submission: PendingSubmission): Promise<void> {
	switch (submission.type) {
		case 'closure':
			await submitClosureOnline(submission.payload);
			break;
		case 'vote':
			await submitVoteOnline(submission.payload);
			break;
		case 'voteOfficial':
			await submitOfficialVoteOnline(submission.payload);
			break;
		case 'photo':
			await uploadPhotoOnline(submission.payload);
			break;
		case 'comment':
			await submitCommentOnline(submission.payload);
			break;
		case 'comment_delete':
			await deleteCommentOnline(submission.payload);
			break;
		case 'comment_report':
			await reportCommentOnline(submission.payload);
			break;
		case 'photo_delete':
			await deletePhotoOnline(submission.payload);
			break;
		case 'contact':
			await submitContactOnline(submission.payload);
			break;
		default:
			throw new Error(`Unknown submission type: ${submission.type}`);
	}
}

// Submit closure to server
async function submitClosureOnline(payload: Record<string, unknown>): Promise<void> {
	const response = await fetch('/api/closures/user', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Submission failed');
	}
}

// Submit vote to server
async function submitVoteOnline(payload: Record<string, unknown>): Promise<void> {
	const { closureId, voteType } = payload as { closureId: string; voteType: string };

	const response = await fetch(`/api/closures/user/${closureId}/vote`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ vote_type: voteType })
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Vote failed');
	}
}

// Submit official closure vote to server
async function submitOfficialVoteOnline(payload: Record<string, unknown>): Promise<void> {
	const { closureId, voteType, disputeReason } = payload as {
		closureId: string;
		voteType: string;
		disputeReason?: string;
	};

	const response = await fetch(`/api/closures/official/${closureId}/vote`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ vote_type: voteType, dispute_reason: disputeReason })
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Official vote failed');
	}
}

// Upload photo to server
async function uploadPhotoOnline(payload: Record<string, unknown>): Promise<void> {
	const { fileData, fileName, fileType } = payload as {
		fileData: string;
		fileName: string;
		fileType: string;
	};

	// Convert base64 back to blob
	const byteCharacters = atob(fileData);
	const byteNumbers = new Array(byteCharacters.length);
	for (let i = 0; i < byteCharacters.length; i++) {
		byteNumbers[i] = byteCharacters.charCodeAt(i);
	}
	const byteArray = new Uint8Array(byteNumbers);
	const blob = new Blob([byteArray], { type: fileType });

	const formData = new FormData();
	formData.append('file', blob, fileName);

	const response = await fetch('/api/photos/upload', {
		method: 'POST',
		body: formData
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Upload failed');
	}
}

// Submit comment to server
async function submitCommentOnline(payload: Record<string, unknown>): Promise<void> {
	const { closureType, closureId, content } = payload as {
		closureType: string;
		closureId: string;
		content: string;
	};

	const response = await fetch(`/api/closures/${closureType}/${closureId}/comments`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ content })
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Comment submission failed');
	}
}

// Delete comment from server
async function deleteCommentOnline(payload: Record<string, unknown>): Promise<void> {
	const { commentId } = payload as { commentId: string };

	const response = await fetch(`/api/comments/${commentId}`, {
		method: 'DELETE'
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Comment deletion failed');
	}
}

// Report comment to server
async function reportCommentOnline(payload: Record<string, unknown>): Promise<void> {
	const { commentId } = payload as { commentId: string };

	const response = await fetch(`/api/comments/${commentId}/report`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' }
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Comment report failed');
	}
}

// Delete photo from server
async function deletePhotoOnline(payload: Record<string, unknown>): Promise<void> {
	const { photoId } = payload as { photoId: string };

	const response = await fetch(`/api/photos/${photoId}`, {
		method: 'DELETE'
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Photo deletion failed');
	}
}

// Submit contact form to server
async function submitContactOnline(payload: Record<string, unknown>): Promise<void> {
	const response = await fetch('/api/contact', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});

	if (!response.ok) {
		const data = await response.json();
		throw new Error(data.error || data.message || 'Contact submission failed');
	}
}

// Register for background sync
async function registerBackgroundSync(): Promise<void> {
	if ('serviceWorker' in navigator && 'sync' in (ServiceWorkerRegistration.prototype || {})) {
		try {
			const registration = await navigator.serviceWorker.ready;
			// @ts-expect-error - sync is not in TypeScript types
			await registration.sync.register('sync-submissions');
		} catch {
			// Background sync not available or failed
		}
	}
}

// Update pending count store
async function updatePendingCount(): Promise<void> {
	const submissions = await getPendingSubmissions();
	pendingCount.set(submissions.length);
}

// Initialize pending count on startup
export async function initPendingCount(): Promise<void> {
	await updatePendingCount();
}

// Clear all pending submissions
export async function clearPendingSubmissions(): Promise<void> {
	const db = await getDB();
	await db.clear('pendingSubmissions');
	pendingCount.set(0);
}
