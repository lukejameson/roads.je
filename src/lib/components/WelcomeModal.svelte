<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';

	interface Props {
		onShowTour?: () => void;
	}

	let { onShowTour }: Props = $props();

	const STORAGE_KEY = 'roads_gg_welcome_seen';

	let show = $state(false);

	// Expose function to show modal (for help button)
	export function showModal() {
		show = true;
	}

	onMount(() => {
		if (browser) {
			// Don't show welcome modal if user came from a shared link (has location params)
			const url = new URL(window.location.href);
			const hasSharedLocation = url.searchParams.has('lat') || url.searchParams.has('lng') || url.searchParams.has('zoom');

			if (hasSharedLocation) {
				// Mark as seen so they see it next time they visit normally
				localStorage.setItem(STORAGE_KEY, 'true');
				return;
			}

			const hasSeenWelcome = localStorage.getItem(STORAGE_KEY);
			if (!hasSeenWelcome) {
				// Wait for map to fully load before showing modal
				// Use requestIdleCallback if available, otherwise longer timeout
				if ('requestIdleCallback' in window) {
					(window as any).requestIdleCallback(() => {
						setTimeout(() => {
							show = true;
						}, 500);
					}, { timeout: 3000 });
				} else {
					setTimeout(() => {
						show = true;
					}, 2000);
				}
			}
		}
	});

	function dismiss() {
		show = false;
		if (browser) {
			localStorage.setItem(STORAGE_KEY, 'true');
			// Trigger window resize to ensure map redraws properly
			window.dispatchEvent(new Event('resize'));
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			dismiss();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if show}
	<div class="modal-backdrop" onclick={dismiss} onkeydown={(e) => e.key === 'Escape' && dismiss()} role="button" tabindex="-1">
		<div class="modal" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="welcome-title" tabindex="-1">
			<div class="modal-header">
				<h2 id="welcome-title">Welcome to roads.je</h2>
				<p>Your community-powered road information for Jersey</p>
			</div>

			<div class="features">
				<div class="feature">
					<div class="feature-icon">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
							<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="currentColor"/>
						</svg>
					</div>
					<div class="feature-text">
						<h3>View live road closures</h3>
						<p>See official and community-reported closures, roadworks, and incidents on the map</p>
					</div>
				</div>

				<div class="feature">
					<div class="feature-icon highlight">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
							<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
						</svg>
					</div>
					<div class="feature-text">
						<h3>Report what you see</h3>
						<p>Spotted a closure? Tap the <strong>+</strong> button at the bottom to report it</p>
					</div>
				</div>

				<div class="feature">
					<div class="feature-icon">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
							<path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
							<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/>
						</svg>
					</div>
					<div class="feature-text">
						<h3>Vote on reports</h3>
						<p>Tap any marker to confirm or dispute reports and help keep information accurate</p>
					</div>
				</div>

				<div class="feature">
					<div class="feature-icon">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
							<path d="M8 9V7a4 4 0 118 0v2M5 9h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2v-9a2 2 0 012-2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
							<path d="M12 14v3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
						</svg>
					</div>
					<div class="feature-text">
						<h3>Works offline</h3>
						<p>View cached closures and report new ones even when you have no signal</p>
					</div>
				</div>
			</div>

			<div class="modal-footer">
				<a href="/about" class="btn btn-secondary" onclick={dismiss}>
					Guide
				</a>
				<button class="btn btn-primary" onclick={dismiss}>
					Got it
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
		animation: fadeIn 0.2s ease;
	}

	.modal {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		max-width: 420px;
		width: 100%;
		animation: slideUp 0.3s ease;
	}

	.modal-header {
		padding: 1.5rem 1.5rem 1rem;
		text-align: center;
	}

	.modal-header h2 {
		margin: 0 0 0.25rem;
		font-size: 1.5rem;
		color: var(--color-text);
	}

	.modal-header p {
		margin: 0;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
	}

	.features {
		padding: 0.5rem 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.feature {
		display: flex;
		gap: 1rem;
		align-items: flex-start;
	}

	.feature-icon {
		flex-shrink: 0;
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		color: var(--color-text-secondary);
	}

	.feature-icon.highlight {
		background: var(--color-primary);
		color: white;
	}

	.feature-text h3 {
		margin: 0 0 0.125rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.feature-text p {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--color-text-secondary);
		line-height: 1.4;
	}

	.feature-text strong {
		color: var(--color-primary);
	}

	.modal-footer {
		padding: 1.25rem 1.5rem 1.5rem;
		display: flex;
		justify-content: center;
		gap: 0.75rem;
	}

	.modal-footer .btn {
		padding: 0.625rem 1.25rem;
		font-size: 0.9375rem;
		font-weight: 600;
		border-radius: var(--radius-md);
		text-decoration: none;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.modal-footer .btn-primary {
		background: var(--color-primary);
		color: white;
		border: none;
	}

	.modal-footer .btn-primary:hover {
		background: var(--color-primary-dark, #1d4ed8);
	}

	.modal-footer .btn-secondary {
		background: var(--color-bg-secondary);
		color: var(--color-text);
		border: 1px solid var(--color-border);
	}

	.modal-footer .btn-secondary:hover {
		background: var(--color-bg-tertiary);
		border-color: var(--color-text-secondary);
	}

	@keyframes fadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	@keyframes slideUp {
		from {
			opacity: 0;
			transform: translateY(20px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (max-width: 480px) {
		.modal-header {
			padding: 1.25rem 1.25rem 0.75rem;
		}

		.modal-header h2 {
			font-size: 1.25rem;
		}

		.features {
			padding: 0.5rem 1.25rem;
		}

		.modal-footer {
			padding: 1rem 1.25rem 1.25rem;
		}
	}
</style>
