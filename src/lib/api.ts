import type { OfficialClosure, OfficialSign, UserClosure, User, VoteType, OfficialDisputeReason, CommentData } from './types';
import { checkOnline, enqueueSubmission } from './offline';

export class ApiError extends Error {
	status: number;

	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

// Offline submission result
export interface OfflineSubmissionResult {
	isOffline: true;
	pendingId: string;
	message: string;
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
	const response = await fetch(url, {
		...options,
		headers: {
			'Content-Type': 'application/json',
			...options?.headers
		}
	});

	const data = await response.json();

	if (!response.ok) {
		throw new ApiError(data.error || data.message || 'Request failed', response.status);
	}

	return data;
}

// Auth API
export async function login(email: string, password: string): Promise<{ user: User }> {
	return fetchJson('/api/auth/login', {
		method: 'POST',
		body: JSON.stringify({ email, password })
	});
}

export async function register(email: string, password: string): Promise<{ user: User; requiresVerification?: boolean }> {
	return fetchJson('/api/auth/register', {
		method: 'POST',
		body: JSON.stringify({ email, password })
	});
}

export async function logout(): Promise<void> {
	await fetchJson('/api/auth/logout', { method: 'POST' });
}

export async function getCurrentUser(): Promise<{ user: User | null }> {
	return fetchJson('/api/auth/me');
}

// Helper to get default date range (today + 1 week)
function getDefaultDateRange(): { dateFrom: string; dateTo: string } {
	const today = new Date();
	const oneWeekLater = new Date(today);
	oneWeekLater.setDate(oneWeekLater.getDate() + 7);

	return {
		dateFrom: today.toISOString().split('T')[0],
		dateTo: oneWeekLater.toISOString().split('T')[0]
	};
}

// Closures API
export async function getOfficialClosures(params?: {
	status?: string;
	dateFrom?: string;
	dateTo?: string;
}): Promise<{ closures: OfficialClosure[]; signs: OfficialSign[]; count: number; signsCount: number }> {
	const defaults = getDefaultDateRange();
	const searchParams = new URLSearchParams();

	if (params?.status) searchParams.set('status', params.status);
	// Always include date range - use provided values or defaults
	searchParams.set('dateFrom', params?.dateFrom || defaults.dateFrom);
	searchParams.set('dateTo', params?.dateTo || defaults.dateTo);

	return fetchJson(`/api/closures/official?${searchParams.toString()}`);
}

export async function getUserClosures(params?: {
	status?: string;
	minScore?: number;
	dateFrom?: string;
	dateTo?: string;
}): Promise<{ closures: UserClosure[]; count: number }> {
	const defaults = getDefaultDateRange();
	const searchParams = new URLSearchParams();

	if (params?.status) searchParams.set('status', params.status);
	if (params?.minScore !== undefined) searchParams.set('minScore', params.minScore.toString());
	// Always include date range - use provided values or defaults
	searchParams.set('dateFrom', params?.dateFrom || defaults.dateFrom);
	searchParams.set('dateTo', params?.dateTo || defaults.dateTo);

	return fetchJson(`/api/closures/user?${searchParams.toString()}`);
}

export async function submitClosure(data: {
	location_name: string;
	lat: number;
	lng: number;
	type: string;
	severity: string;
	description?: string;
	start_time: string;
	end_time?: string;
	photo_ids?: string[];
	share_username?: boolean;
}): Promise<{ closure: UserClosure } | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		// Queue for later submission
		const pendingId = await enqueueSubmission('closure', data);
		return {
			isOffline: true,
			pendingId,
			message: 'Report saved offline. It will be submitted when you reconnect.'
		};
	}

	return fetchJson('/api/closures/user', {
		method: 'POST',
		body: JSON.stringify(data)
	});
}

// Type guard for offline submission result
export function isOfflineResult(result: unknown): result is OfflineSubmissionResult {
	return typeof result === 'object' && result !== null && 'isOffline' in result && (result as OfflineSubmissionResult).isOffline === true;
}

export async function deleteClosure(id: string): Promise<{ success: boolean }> {
	return fetchJson(`/api/closures/user/${id}`, { method: 'DELETE' });
}

export async function updateClosure(
	id: string,
	data: {
		location_name?: string;
		type?: string;
		severity?: string;
		description?: string;
		start_time?: string;
		end_time?: string | null;
	}
): Promise<{ closure: UserClosure }> {
	return fetchJson(`/api/closures/user/${id}`, {
		method: 'PATCH',
		body: JSON.stringify(data)
	});
}

// Voting API
export async function vote(
	closureId: string,
	voteType: VoteType
): Promise<{
	success: boolean;
	voteCounts: { confirm: number; dispute: number; resolved: number };
	trustScore: number;
	status: string;
	userVote: VoteType;
} | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('vote', { closureId, voteType });
		return {
			isOffline: true,
			pendingId,
			message: 'Vote saved offline. It will be submitted when you reconnect.'
		};
	}

	return fetchJson(`/api/closures/user/${closureId}/vote`, {
		method: 'POST',
		body: JSON.stringify({ vote_type: voteType })
	});
}

// Official Closure Voting API
export async function voteOfficial(
	closureId: string,
	voteType: VoteType,
	disputeReason?: OfficialDisputeReason
): Promise<{
	success: boolean;
	voteCounts: { confirm: number; dispute: number; resolved: number };
	userVote: VoteType;
	adminNotified?: boolean;
} | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('voteOfficial', { closureId, voteType, disputeReason });
		return {
			isOffline: true,
			pendingId,
			message: 'Vote saved offline. It will be submitted when you reconnect.'
		};
	}

	return fetchJson(`/api/closures/official/${closureId}/vote`, {
		method: 'POST',
		body: JSON.stringify({ vote_type: voteType, dispute_reason: disputeReason })
	});
}

// Photos API
export async function uploadPhoto(file: File): Promise<{ id: string; url: string }> {
	const formData = new FormData();
	formData.append('file', file);

	const response = await fetch('/api/photos/upload', {
		method: 'POST',
		body: formData
	});

	const data = await response.json();

	if (!response.ok) {
		throw new ApiError(data.error || 'Upload failed', response.status);
	}

	return data;
}

export async function attachPhotos(
	closureId: string,
	photoIds: string[]
): Promise<{ photos: { id: string; url: string }[] }> {
	return fetchJson(`/api/closures/user/${closureId}/photos`, {
		method: 'POST',
		body: JSON.stringify({ photo_ids: photoIds })
	});
}

// Admin API
export async function updateClosureAdmin(
	id: string,
	data: { status?: string; trust_score?: number }
): Promise<{ closure: UserClosure }> {
	return fetchJson(`/api/admin/closures/${id}`, {
		method: 'PATCH',
		body: JSON.stringify(data)
	});
}

// Comments API with offline support
export async function getComments(
	closureType: 'official' | 'user',
	closureId: string
): Promise<{ comments: CommentData[] }> {
	return fetchJson(`/api/closures/${closureType}/${closureId}/comments`);
}

export async function submitComment(
	closureType: 'official' | 'user',
	closureId: string,
	content: string
): Promise<{ comment: CommentData } | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('comment', { closureType, closureId, content });
		return {
			isOffline: true,
			pendingId,
			message: 'Comment saved offline. It will be posted when you reconnect.'
		};
	}

	return fetchJson(`/api/closures/${closureType}/${closureId}/comments`, {
		method: 'POST',
		body: JSON.stringify({ content })
	});
}

export async function deleteComment(commentId: string): Promise<{ success: boolean } | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('comment_delete', { commentId });
		return {
			isOffline: true,
			pendingId,
			message: 'Comment deletion queued. It will be deleted when you reconnect.'
		};
	}

	return fetchJson(`/api/comments/${commentId}`, { method: 'DELETE' });
}

export async function reportComment(commentId: string): Promise<{ success: boolean } | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('comment_report', { commentId });
		return {
			isOffline: true,
			pendingId,
			message: 'Report saved offline. It will be submitted when you reconnect.'
		};
	}

	return fetchJson(`/api/comments/${commentId}/report`, { method: 'POST' });
}

// Photo deletion with offline support
export async function deletePhoto(photoId: string): Promise<{ success: boolean } | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('photo_delete', { photoId });
		return {
			isOffline: true,
			pendingId,
			message: 'Photo deletion queued. It will be deleted when you reconnect.'
		};
	}

	return fetchJson(`/api/photos/${photoId}`, { method: 'DELETE' });
}

// Contact form with offline support
export async function submitContact(data: {
	name: string;
	email: string;
	type: string;
	message: string;
}): Promise<{ success: boolean } | OfflineSubmissionResult> {
	// Check if offline
	if (!checkOnline()) {
		const pendingId = await enqueueSubmission('contact', data);
		return {
			isOffline: true,
			pendingId,
			message: 'Message saved offline. It will be sent when you reconnect.'
		};
	}

	return fetchJson('/api/contact', {
		method: 'POST',
		body: JSON.stringify(data)
	});
}
