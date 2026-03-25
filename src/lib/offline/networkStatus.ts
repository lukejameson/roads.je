import { writable, get } from 'svelte/store';
import { getLastSyncTime, setLastSyncTime } from './db';

// Failed submission info for notifications
export interface FailedSubmission {
	id: string;
	type: string;
	error: string;
	timestamp: number;
}

// Core offline state stores
export const isOnline = writable(typeof navigator !== 'undefined' ? navigator.onLine : true);
export const lastSyncTime = writable<Date | null>(null);
export const pendingCount = writable(0);
export const syncInProgress = writable(false);
export const failedSubmissions = writable<FailedSubmission[]>([]);

// Add a failed submission notification
export function addFailedSubmission(id: string, type: string, error: string): void {
	failedSubmissions.update(list => [
		...list,
		{ id, type, error, timestamp: Date.now() }
	]);
}

// Clear a specific failed submission notification
export function clearFailedSubmission(id: string): void {
	failedSubmissions.update(list => list.filter(s => s.id !== id));
}

// Clear all failed submission notifications
export function clearAllFailedSubmissions(): void {
	failedSubmissions.set([]);
}

// Callback for when coming back online
let onReconnectCallback: (() => Promise<void>) | null = null;

export function setOnReconnectCallback(callback: () => Promise<void>): void {
	onReconnectCallback = callback;
}

// Initialize network status listeners
export function initNetworkStatus(): () => void {
	if (typeof window === 'undefined') {
		return () => {};
	}

	// Set initial state
	isOnline.set(navigator.onLine);

	// Load last sync time from IndexedDB
	getLastSyncTime().then((time) => {
		if (time) {
			lastSyncTime.set(new Date(time));
		}
	});

	const handleOnline = async () => {
		isOnline.set(true);

		// Trigger reconnect callback (processes pending submissions, refreshes data)
		if (onReconnectCallback) {
			try {
				await onReconnectCallback();
			} catch (error) {
				console.error('Error in reconnect callback:', error);
			}
		}
	};

	const handleOffline = () => {
		isOnline.set(false);
	};

	window.addEventListener('online', handleOnline);
	window.addEventListener('offline', handleOffline);

	// Return cleanup function
	return () => {
		window.removeEventListener('online', handleOnline);
		window.removeEventListener('offline', handleOffline);
	};
}

// Update last sync time (called after successful data refresh)
export async function updateLastSyncTime(): Promise<void> {
	const now = new Date();
	lastSyncTime.set(now);
	await setLastSyncTime(now.getTime());
}

// Format last sync time for display
export function formatLastSync(date: Date | null): string {
	if (!date) return 'Never';

	const now = new Date();
	const diffMs = now.getTime() - date.getTime();
	const diffMins = Math.floor(diffMs / 60000);

	if (diffMins < 1) return 'Just now';
	if (diffMins === 1) return '1 min ago';
	if (diffMins < 60) return `${diffMins} mins ago`;

	const diffHours = Math.floor(diffMins / 60);
	if (diffHours === 1) return '1 hour ago';
	if (diffHours < 24) return `${diffHours} hours ago`;

	const diffDays = Math.floor(diffHours / 24);
	if (diffDays === 1) return '1 day ago';
	return `${diffDays} days ago`;
}

// Check if we're online (non-reactive)
export function checkOnline(): boolean {
	return get(isOnline);
}

// Get pending count (non-reactive)
export function getPendingCount(): number {
	return get(pendingCount);
}

/**
 * Navigate to a URL, using client-side navigation when online and full page
 * reload when offline. This ensures navigation works reliably in all conditions.
 *
 * Use this for navigations that could happen while offline (e.g., from cached pages).
 * For navigations that only happen after online operations (login, API calls),
 * use goto() directly for better UX.
 */
export async function navigateOfflineSafe(url: string): Promise<void> {
	if (checkOnline()) {
		// Online - use SvelteKit's client-side navigation for better UX
		// Dynamic import to avoid circular dependency and work in non-SvelteKit contexts
		try {
			const { goto } = await import('$app/navigation');
			await goto(url);
		} catch {
			// Fallback if goto fails (e.g., network hiccup during navigation)
			window.location.href = url;
		}
	} else {
		// Offline - use full page reload so service worker can serve cached page
		window.location.href = url;
	}
}
