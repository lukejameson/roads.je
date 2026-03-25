import type { RequestHandler } from './$types';
import { addClient, removeClient } from '$lib/server/broadcast';

/**
 * Server-Sent Events endpoint for live updates
 * Clients connect here and receive broadcasts when data changes
 */
export const GET: RequestHandler = async ({ request }) => {
	let controller: ReadableStreamDefaultController<Uint8Array>;
	let keepAliveInterval: ReturnType<typeof setInterval> | null = null;

	const stream = new ReadableStream<Uint8Array>({
		start(ctrl) {
			controller = ctrl;
			addClient(controller);

			// Send initial connection message
			const encoder = new TextEncoder();
			controller.enqueue(encoder.encode('event: connected\ndata: {}\n\n'));

			// Send keep-alive comments every 30 seconds to prevent timeout
			keepAliveInterval = setInterval(() => {
				try {
					controller.enqueue(encoder.encode(': keep-alive\n\n'));
				} catch {
					// Connection closed
					if (keepAliveInterval) clearInterval(keepAliveInterval);
				}
			}, 30000);
		},
		cancel() {
			if (keepAliveInterval) clearInterval(keepAliveInterval);
			removeClient(controller);
		}
	});

	// Handle client disconnect via abort signal
	request.signal.addEventListener('abort', () => {
		if (keepAliveInterval) clearInterval(keepAliveInterval);
		removeClient(controller);
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache, no-store, must-revalidate',
			'Connection': 'keep-alive',
			'X-Accel-Buffering': 'no' // Disable nginx buffering
		}
	});
};
