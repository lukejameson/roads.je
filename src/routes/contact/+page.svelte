<script lang="ts">
	import SEO from '$lib/components/SEO.svelte';
	import { generateMetaTags } from '$lib/utils/seo';
	import { submitContact, isOfflineResult } from '$lib/api';

	const seoData = generateMetaTags({
		title: 'Contact Us',
		description: 'Report issues, request features, or get in touch with the roads.je team. We welcome your feedback to improve road closure tracking in Jersey.',
		keywords: ['contact roads.je', 'bug report', 'feature request', 'feedback']
	});

	let name = $state('');
	let email = $state('');
	let type = $state<'bug' | 'feature' | 'general'>('general');
	let message = $state('');
	let submitting = $state(false);
	let submitted = $state(false);
	let offlineSubmitted = $state(false);
	let error = $state<string | null>(null);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		submitting = true;

		try {
			const result = await submitContact({
				name,
				email,
				type,
				message
			});

			// Check if this was an offline submission
			if (isOfflineResult(result)) {
				offlineSubmitted = true;
				name = '';
				email = '';
				type = 'general';
				message = '';
				return;
			}

			submitted = true;
			name = '';
			email = '';
			type = 'general';
			message = '';
		} catch (e) {
			error = (e as Error).message || 'Failed to send message. Please try again.';
		} finally {
			submitting = false;
		}
	}
</script>

<SEO metadata={seoData} />

<div class="contact-page">
	<div class="container">
		<h1>Contact Us</h1>
		<p class="subtitle">Have a question, found a bug, or want to suggest a feature? We'd love to hear from you!</p>

		{#if submitted}
			<div class="success-message">
				<svg width="48" height="48" viewBox="0 0 48 48" fill="none">
					<circle cx="24" cy="24" r="20" fill="#22c55e" opacity="0.1"/>
					<path d="M16 24l6 6 10-12" stroke="#22c55e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
				<h2>Message Sent!</h2>
				<p>Thank you for contacting us. We'll get back to you as soon as possible.</p>
				<button class="btn-primary" onclick={() => submitted = false}>Send Another Message</button>
			</div>
		{:else if offlineSubmitted}
			<div class="success-message offline">
				<svg width="48" height="48" viewBox="0 0 48 48" fill="none">
					<circle cx="24" cy="24" r="20" fill="#f59e0b" opacity="0.1"/>
					<path d="M24 14v10M24 30v2" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
				</svg>
				<h2>Message Saved</h2>
				<p>You're currently offline. Your message has been saved and will be sent automatically when you reconnect.</p>
				<button class="btn-primary" onclick={() => offlineSubmitted = false}>Send Another Message</button>
			</div>
		{:else}
			<form class="contact-form" onsubmit={handleSubmit}>
				{#if error}
					<div class="error-message">
						<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
							<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="2"/>
							<path d="M10 6v4M10 14h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
						</svg>
						{error}
					</div>
				{/if}

				<div class="form-group">
					<label for="name" class="label">Your Name *</label>
					<input
						id="name"
						type="text"
						class="input"
						bind:value={name}
						placeholder="John Doe"
						required
						minlength="2"
					/>
				</div>

				<div class="form-group">
					<label for="email" class="label">Your Email *</label>
					<input
						id="email"
						type="email"
						class="input"
						bind:value={email}
						placeholder="john@example.com"
						required
					/>
				</div>

				<div class="form-group">
					<label for="type" class="label">What is this about? *</label>
					<select id="type" class="input" bind:value={type} required>
						<option value="general">General Inquiry</option>
						<option value="bug">Report a Bug</option>
						<option value="feature">Request a Feature</option>
					</select>
					<p class="hint">
						{#if type === 'bug'}
							🐛 Found something not working? Let us know and we'll fix it.
						{:else if type === 'feature'}
							✨ Have an idea to improve roads.je? We'd love to hear it!
						{:else}
							💬 Questions, feedback, or anything else.
						{/if}
					</p>
				</div>

				<div class="form-group">
					<label for="message" class="label">Message *</label>
					<textarea
						id="message"
						class="input textarea"
						bind:value={message}
						placeholder="Tell us more..."
						required
						minlength="10"
						maxlength="2000"
						rows="8"
					></textarea>
					<p class="character-count">{message.length}/2000 characters</p>
				</div>

				<button type="submit" class="btn-primary" disabled={submitting}>
					{#if submitting}
						<svg class="spinner" width="20" height="20" viewBox="0 0 20 20" fill="none">
							<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/>
						</svg>
						Sending...
					{:else}
						Send Message
					{/if}
				</button>
			</form>
		{/if}

		<div class="info-section">
			<h2>Other Ways to Reach Us</h2>
			<div class="info-cards">
				<div class="info-card">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					<h3>Location</h3>
					<p>Serving Jersey, Channel Islands</p>
				</div>

				<div class="info-card">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M12 7v5l3 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					<h3>Community Driven</h3>
					<p>Built for the Jersey community by the community</p>
				</div>

				<div class="info-card">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
						<path d="M12 6v6l4 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					</svg>
					<h3>Response Time</h3>
					<p>We typically respond within 24-48 hours</p>
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.contact-page {
		min-height: calc(100vh - var(--header-height, 53px));
		min-height: calc(100dvh - var(--header-height, 53px));
		padding: 2rem 1rem;
		background: var(--color-bg-secondary);
	}

	.container {
		max-width: 800px;
		margin: 0 auto;
	}

	h1 {
		margin: 0 0 0.5rem;
		font-size: 2rem;
		font-weight: 700;
		color: var(--color-text);
	}

	.subtitle {
		margin: 0 0 2rem;
		font-size: 1.125rem;
		color: var(--color-text-secondary);
		line-height: 1.5;
	}

	.contact-form {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		padding: 2rem;
		box-shadow: var(--shadow-md);
		margin-bottom: 3rem;
	}

	.form-group {
		margin-bottom: 1.5rem;
	}

	.label {
		display: block;
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.input {
		width: 100%;
		padding: 0.75rem;
		font-size: 1rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text);
		transition: border-color 0.15s ease;
	}

	.input:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	.textarea {
		resize: vertical;
		min-height: 120px;
		font-family: inherit;
	}

	.hint {
		margin: 0.5rem 0 0;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.character-count {
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--color-text-muted);
		text-align: right;
	}

	.btn-primary {
		width: 100%;
		padding: 0.875rem 1.5rem;
		font-size: 1rem;
		font-weight: 600;
		color: white;
		background: var(--color-primary);
		border: none;
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: background 0.15s ease;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}

	.btn-primary:hover:not(:disabled) {
		background: var(--color-primary-dark, #1d4ed8);
	}

	.btn-primary:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.spinner {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		from { transform: rotate(0deg); }
		to { transform: rotate(360deg); }
	}

	.error-message {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 1rem;
		margin-bottom: 1.5rem;
		background: rgba(239, 68, 68, 0.1);
		border: 1px solid rgba(239, 68, 68, 0.3);
		border-radius: var(--radius-md);
		color: #ef4444;
		font-size: 0.875rem;
		font-weight: 500;
	}

	.success-message {
		text-align: center;
		padding: 3rem 2rem;
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-md);
		margin-bottom: 3rem;
	}

	.success-message svg {
		margin: 0 auto 1.5rem;
	}

	.success-message h2 {
		margin: 0 0 0.5rem;
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.success-message p {
		margin: 0 0 1.5rem;
		font-size: 1rem;
		color: var(--color-text-secondary);
	}

	.success-message.offline h2 {
		color: #f59e0b;
	}

	.info-section {
		margin-top: 3rem;
	}

	.info-section h2 {
		margin: 0 0 1.5rem;
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.info-cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 1rem;
	}

	.info-card {
		padding: 1.5rem;
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-sm);
		text-align: center;
	}

	.info-card svg {
		color: var(--color-primary);
		margin-bottom: 1rem;
	}

	.info-card h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.info-card p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	@media (max-width: 768px) {
		.contact-page {
			padding: 1.5rem 1rem;
		}

		h1 {
			font-size: 1.75rem;
		}

		.subtitle {
			font-size: 1rem;
		}

		.contact-form {
			padding: 1.5rem;
		}

		.info-cards {
			grid-template-columns: 1fr;
		}
	}
</style>
