import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { sendContactEmail } from '$lib/server/email';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const data = await request.json();

		// Validate required fields
		if (!data.name || !data.email || !data.type || !data.message) {
			return json({ error: 'All fields are required' }, { status: 400 });
		}

		// Validate name
		if (data.name.trim().length < 2) {
			return json({ error: 'Name must be at least 2 characters' }, { status: 400 });
		}

		// Validate email format
		const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		if (!emailRegex.test(data.email)) {
			return json({ error: 'Invalid email address' }, { status: 400 });
		}

		// Validate type
		if (!['bug', 'feature', 'general'].includes(data.type)) {
			return json({ error: 'Invalid message type' }, { status: 400 });
		}

		// Validate message
		if (data.message.trim().length < 10) {
			return json({ error: 'Message must be at least 10 characters' }, { status: 400 });
		}

		if (data.message.trim().length > 2000) {
			return json({ error: 'Message must be less than 2000 characters' }, { status: 400 });
		}

		// Send email
		const result = await sendContactEmail({
			name: data.name.trim(),
			email: data.email.trim(),
			type: data.type,
			message: data.message.trim()
		});

		if (!result.success) {
			return json({ error: result.error || 'Failed to send message' }, { status: 500 });
		}

		return json({ success: true });
	} catch (error) {
		console.error('Contact form error:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};
