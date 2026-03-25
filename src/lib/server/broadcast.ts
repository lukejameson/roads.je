/**
 * Simple broadcast system for Server-Sent Events
 * Allows the cron job to notify all connected clients when data updates
 */

import { invalidateCachePrefix } from './cache';

type BroadcastController = ReadableStreamDefaultController<Uint8Array>;

// Track all connected SSE clients
const clients = new Set<BroadcastController>();

/**
 * Add a client controller to receive broadcasts
 */
export function addClient(controller: BroadcastController): void {
	clients.add(controller);
}

/**
 * Remove a client controller
 */
export function removeClient(controller: BroadcastController): void {
	clients.delete(controller);
}

/**
 * Broadcast a message to all connected clients
 */
export function broadcast(event: string, data?: Record<string, unknown>): void {
	const message = formatSSE(event, data);
	const encoder = new TextEncoder();
	const encoded = encoder.encode(message);

	for (const controller of clients) {
		try {
			controller.enqueue(encoded);
		} catch {
			// Client disconnected, remove them
			clients.delete(controller);
		}
	}
}

/**
 * Broadcast a data refresh event (called by cron job)
 * Also invalidates the page cache to ensure fresh data
 */
export function broadcastDataRefresh(): void {
	// Clear cached closure data so next request gets fresh data
	invalidateCachePrefix('closures:');
	broadcast('refresh', { timestamp: Date.now() });
}

/**
 * Format a message for SSE protocol
 */
function formatSSE(event: string, data?: Record<string, unknown>): string {
	let message = `event: ${event}\n`;
	if (data) {
		message += `data: ${JSON.stringify(data)}\n`;
	} else {
		message += `data: {}\n`;
	}
	message += '\n';
	return message;
}
