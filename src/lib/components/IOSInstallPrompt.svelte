<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';

	const STORAGE_KEY = 'roads_gg_ios_install_prompt_dismissed';
	const DELAY_MS = 60000; // 60 seconds

	let show = $state(false);

	onMount(() => {
		if (!browser) return;

		// Check if user has already dismissed this prompt
		const hasDismissed = localStorage.getItem(STORAGE_KEY);
		if (hasDismissed) return;

		// Check if already running as PWA
		const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
			(window.navigator as any).standalone === true;
		if (isStandalone) return;

		// Detect iOS Safari
		const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
		const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

		if (!isIOS || !isSafari) return;

		// Show prompt after delay (0 for testing, 60000 for production)
		const timeout = setTimeout(() => {
			show = true;
		}, DELAY_MS);

		return () => clearTimeout(timeout);
	});

	function dismiss() {
		show = false;
		if (browser) {
			localStorage.setItem(STORAGE_KEY, 'true');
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
		<div class="modal" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="install-title" tabindex="-1">
			<div class="modal-header">
				<div class="app-icon">
					<img src="/icons/icon-192.png" alt="roads.je" />
				</div>
				<h2 id="install-title">Add to Home Screen</h2>
				<p>Get quick access and a better experience</p>
			</div>

			<div class="content">
				<p class="description">
					Install roads.je on your iPhone for faster access and an app-like experience. It works offline and sends you updates about road closures.
				</p>

				<div class="instructions">
					<h3>How to install:</h3>
					<ol>
						<li>
							<span class="step-icon">
								<svg width="20" height="20" viewBox="0 0 24 24" fill="none">
									<circle cx="5" cy="12" r="1.5" fill="currentColor"/>
									<circle cx="12" cy="12" r="1.5" fill="currentColor"/>
									<circle cx="19" cy="12" r="1.5" fill="currentColor"/>
								</svg>
							</span>
							<span class="step-text">
								Tap the <strong>3 dots</strong>
								<span class="dots-icon">⋯</span>
								in the bottom right corner
							</span>
						</li>
						<li>
							<span class="step-icon">
								<svg width="20" height="20" viewBox="0 0 24 24" fill="none">
									<path d="M12 5v14M5 12l7-7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
								</svg>
							</span>
							<span class="step-text">
								Tap <strong>"Share"</strong>
								<span class="share-icon">
									<svg width="14" height="14" viewBox="0 0 24 24" fill="none">
										<path d="M12 5v14M5 12l7-7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
									</svg>
								</span>
							</span>
						</li>
						<li>
							<span class="step-icon">
								<svg width="20" height="20" viewBox="0 0 24 24" fill="none">
									<rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2"/>
									<path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
								</svg>
							</span>
							<span class="step-text">
								Scroll down and tap <strong>"+ Add to Home Screen"</strong>
							</span>
						</li>
						<li>
							<span class="step-icon">
								<svg width="20" height="20" viewBox="0 0 24 24" fill="none">
									<path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
								</svg>
							</span>
							<span class="step-text">
								Tap <strong>"Add"</strong> to confirm
							</span>
						</li>
					</ol>
				</div>
			</div>

			<div class="modal-footer">
				<button class="btn btn-secondary" onclick={dismiss}>
					Maybe later
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.6);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
		animation: fadeIn 0.3s ease;
	}

	.modal {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		max-width: 400px;
		width: 100%;
		max-height: 90vh;
		overflow-y: auto;
		animation: slideUp 0.3s ease;
	}

	.modal-header {
		padding: 1.5rem 1.5rem 1rem;
		text-align: center;
	}

	.app-icon {
		margin: 0 auto 1rem;
		width: 64px;
		height: 64px;
		border-radius: 14px;
		overflow: hidden;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
	}

	.app-icon img {
		width: 100%;
		height: 100%;
		display: block;
	}

	.modal-header h2 {
		margin: 0 0 0.25rem;
		font-size: 1.375rem;
		font-weight: 700;
		color: var(--color-text);
	}

	.modal-header p {
		margin: 0;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
	}

	.content {
		padding: 0 1.5rem 1rem;
	}

	.description {
		margin: 0 0 1.5rem;
		color: var(--color-text);
		font-size: 0.875rem;
		line-height: 1.5;
		text-align: center;
	}

	.instructions h3 {
		margin: 0 0 1rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.instructions ol {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.instructions li {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
	}

	.step-icon {
		flex-shrink: 0;
		width: 36px;
		height: 36px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-primary);
		color: white;
		border-radius: 50%;
	}

	.step-text {
		flex: 1;
		font-size: 0.875rem;
		color: var(--color-text);
		line-height: 1.5;
		padding-top: 0.5rem;
	}

	.step-text strong {
		font-weight: 600;
		color: var(--color-text);
	}

	.dots-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 1.25rem;
		font-weight: 700;
		width: 24px;
		height: 24px;
		background: var(--color-bg-secondary);
		border-radius: 4px;
		margin: 0 0.25rem;
		vertical-align: middle;
		color: var(--color-primary);
		line-height: 1;
	}

	.share-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 18px;
		height: 18px;
		background: var(--color-bg-secondary);
		border-radius: 4px;
		margin: 0 0.125rem;
		vertical-align: middle;
		color: var(--color-primary);
	}

	.modal-footer {
		padding: 0.5rem 1.5rem 1.5rem;
		display: flex;
		justify-content: center;
	}

	.btn {
		padding: 0.625rem 1.5rem;
		font-size: 0.9375rem;
		font-weight: 600;
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: all 0.15s ease;
		border: none;
	}

	.btn-secondary {
		background: var(--color-bg-secondary);
		color: var(--color-text-secondary);
		border: 1px solid var(--color-border);
	}

	.btn-secondary:hover {
		background: var(--color-bg-tertiary);
		color: var(--color-text);
	}

	@keyframes fadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	@keyframes slideUp {
		from {
			opacity: 0;
			transform: translateY(30px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (max-width: 480px) {
		.modal {
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
			margin-top: auto;
		}

		.modal-header {
			padding: 1.25rem 1.25rem 0.75rem;
		}

		.app-icon {
			width: 56px;
			height: 56px;
		}

		.content {
			padding: 0 1.25rem 1rem;
		}

		.modal-footer {
			padding: 0.5rem 1.25rem 1.25rem;
		}

		.btn {
			width: 100%;
		}
	}
</style>
