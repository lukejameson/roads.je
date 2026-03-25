<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { get } from 'svelte/store';
	import Header from '$lib/components/Header.svelte';
	import OfflineToast from '$lib/components/OfflineToast.svelte';
	import type { LayoutData } from './$types';
	import { env } from '$env/dynamic/public';
	import { initOffline } from '$lib/offline';
	import { isOnline, pendingCount } from '$lib/offline/networkStatus';

	let { data, children }: { data: LayoutData; children: any } = $props();

	// Get Umami config from environment (will be undefined if not set)
	const umamiWebsiteId = env.PUBLIC_UMAMI_WEBSITE_ID;
	const umamiUrl = env.PUBLIC_UMAMI_URL;

	// Service worker update notification
	let showUpdatePrompt = $state(false);
	let updateRegistration = $state<ServiceWorkerRegistration | null>(null);

	// Check for unsaved changes in the page
	function hasUnsavedChanges(): boolean {
		// Check for modified form inputs
		const forms = document.querySelectorAll('form');
		for (const form of forms) {
			const inputs = form.querySelectorAll('input, textarea, select');
			for (const input of inputs) {
				if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
					// Skip if input is pristine (hasn't been modified)
					if (input.defaultValue !== input.value) {
						return true;
					}
				} else if (input instanceof HTMLSelectElement) {
					// For select elements, check if selected option has changed
					const selectedOption = input.options[input.selectedIndex];
					if (selectedOption && !selectedOption.defaultSelected) {
						return true;
					}
				}
			}
		}
		return false;
	}

	// Register service worker for PWA and initialize offline module
	onMount(() => {
		let offlineCleanup: (() => void) | null = null;

		// Register service worker
		if ('serviceWorker' in navigator) {
			// Track if there was already a controller when page loaded
			const hadController = !!navigator.serviceWorker.controller;

			// Check if we just updated (to prevent showing prompt immediately after update)
			const justUpdated = sessionStorage.getItem('sw-just-updated');
			if (justUpdated) {
				const updateTime = parseInt(justUpdated, 10);
				const timeSinceUpdate = Date.now() - updateTime;
				// Clear the flag after 5 seconds
				if (timeSinceUpdate > 5000) {
					sessionStorage.removeItem('sw-just-updated');
				}
			}

			// Set up controller change listener FIRST (before any updates)
			navigator.serviceWorker.addEventListener('controllerchange', () => {
				// Clear the fallback reload timeout if it exists
				const reloadTimeout = (window as any).__updateReloadTimeout;
				if (reloadTimeout) {
					clearTimeout(reloadTimeout);
					delete (window as any).__updateReloadTimeout;
				}

				// Only reload if there was already a controller (this is an update)
				// Don't reload on first installation (when hadController is false)
				if (!hadController) {
					console.log('Service worker installed for the first time (no reload needed)');
					return;
				}

				console.log('New service worker activated, checking for unsaved changes...');

				// Check for unsaved changes before reloading
				if (hasUnsavedChanges()) {
					const proceed = confirm(
						'An update has been installed, but you have unsaved changes. Reload now to complete the update? (Your changes will be lost)'
					);
					if (!proceed) {
						console.log('User cancelled reload due to unsaved changes');
						return;
					}
				}

				// Check for pending offline submissions
				const pending = get(pendingCount);
				if (pending > 0) {
					const proceed = confirm(
						`You have ${pending} pending ${pending === 1 ? 'submission' : 'submissions'} that will sync when you're online. Reload now?`
					);
					if (!proceed) {
						console.log('User cancelled reload due to pending submissions');
						return;
					}
				}

				// Mark that we just updated to prevent showing prompt again immediately
				sessionStorage.setItem('sw-just-updated', Date.now().toString());

				console.log('Reloading to activate new service worker...');
				window.location.reload();
			});

			navigator.serviceWorker
				.register('/service-worker.js')
				.then((registration) => {
					console.log('Service Worker registered:', registration.scope);
					
					// Check if service worker is controlling the page
					if (navigator.serviceWorker.controller) {
						console.log('Service Worker is controlling the page');
					} else {
						console.log('Service Worker is NOT controlling the page - tiles may not be cached');
					}

					// Check if we just updated (to prevent showing prompt immediately after update)
					const justUpdated = sessionStorage.getItem('sw-just-updated');
					const recentlyUpdated = justUpdated && (Date.now() - parseInt(justUpdated, 10) < 5000);

					// Check if there's already a waiting service worker (update already downloaded)
					if (registration.waiting && navigator.serviceWorker.controller && !recentlyUpdated) {
						console.log('Service worker update already waiting');
						updateRegistration = registration;
						if (get(isOnline)) {
							showUpdatePrompt = true;
						} else {
							console.log('Update waiting but offline - will prompt when back online');
						}
					}

					// Listen for new service worker updates
					registration.addEventListener('updatefound', () => {
						const newWorker = registration.installing;
						if (!newWorker) return;

						newWorker.addEventListener('statechange', () => {
							if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
								// Check again if we just updated
								const justUpdated = sessionStorage.getItem('sw-just-updated');
								const recentlyUpdated = justUpdated && (Date.now() - parseInt(justUpdated, 10) < 5000);

								if (recentlyUpdated) {
									console.log('New service worker found but we just updated - ignoring to prevent loop');
									return;
								}

								// New service worker available - only show prompt if online
								console.log('New service worker available');
								updateRegistration = registration;
								// Only show update prompt if online (can't download update when offline)
								if (get(isOnline)) {
									showUpdatePrompt = true;
								} else {
									console.log('Update available but offline - will prompt when back online');
								}
							}
						});
					});

					// Force check for updates on page load (browsers only check every 24h by default)
					// But skip if we just updated to prevent infinite loop
					if (get(isOnline) && !recentlyUpdated) {
						registration.update().catch((error) => {
							console.log('Update check failed:', error);
						});
					}
				})
				.catch((error) => {
					console.log('Service Worker registration failed:', error);
				});
		}

		// Initialize offline module
		initOffline().then((cleanup) => {
			offlineCleanup = cleanup;
		}).catch((error) => {
			console.error('Failed to initialize offline module:', error);
		});

		// Show update prompt when coming back online (if update is waiting)
		const unsubscribeOnline = isOnline.subscribe((online) => {
			if (online && updateRegistration?.waiting && !showUpdatePrompt) {
				// Check if we just updated to prevent showing prompt immediately after update
				const justUpdated = sessionStorage.getItem('sw-just-updated');
				const recentlyUpdated = justUpdated && (Date.now() - parseInt(justUpdated, 10) < 5000);

				if (!recentlyUpdated) {
					console.log('Back online - showing waiting update prompt');
					showUpdatePrompt = true;
				}
			}
		});

		return () => {
			if (offlineCleanup) {
				offlineCleanup();
			}
			unsubscribeOnline();
		};
	});

	function applyUpdate() {
		if (!updateRegistration?.waiting) {
			console.warn('No waiting service worker to activate');
			// Fallback: just reload the page
			window.location.reload();
			return;
		}

		console.log('Activating new service worker...');

		// Set a fallback timeout in case the controllerchange event doesn't fire
		// This is especially important for iOS Safari private browsing mode
		const reloadTimeout = setTimeout(() => {
			console.log('Service worker activation timeout, reloading page...');
			window.location.reload();
		}, 3000); // Wait 3 seconds for normal flow

		// Store timeout ID so we can clear it if normal flow works
		(window as any).__updateReloadTimeout = reloadTimeout;

		// Tell the waiting service worker to activate
		// The controllerchange listener (set up in onMount) will reload the page
		updateRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
	}

	function dismissUpdate() {
		showUpdatePrompt = false;
	}
</script>

<svelte:head>
	{#if umamiWebsiteId && umamiUrl}
		<script async src={umamiUrl + '/script.js'} data-website-id={umamiWebsiteId} data-cache="false"></script>
	{/if}
</svelte:head>

<Header user={data.user} />

<main>
	{@render children()}
</main>

<OfflineToast />

{#if showUpdatePrompt}
	<div class="update-prompt">
		<div class="update-content">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="M21 12a9 9 0 11-6.219-8.56"/>
				<path d="M12 8v4l2 2"/>
				<circle cx="18" cy="6" r="3" fill="currentColor"/>
			</svg>
			<div class="update-text">
				<strong>Update Available</strong>
				<span>A new version of roads.je is ready to install.</span>
			</div>
			<div class="update-actions">
				<button class="btn-update" onclick={applyUpdate}>Update Now</button>
				<button class="btn-dismiss" onclick={dismissUpdate}>Later</button>
			</div>
		</div>
	</div>
{/if}

<footer class="footer">
	<p>Official data: States of Jersey | <a href="https://www.gov.je" target="_blank" rel="noopener">gov.je</a></p>
	<p class="footer-links">
		<a href="/about">About</a>
		<span class="separator">|</span>
		<a href="/contact">Contact</a>
		<span class="separator">|</span>
		<a href="/terms">Terms</a>
		<span class="separator">|</span>
		<a href="/terms#privacy">Privacy</a>
	</p>
	<p class="copyright">© {new Date().getFullYear()} roads.je. All rights reserved.</p>
</footer>

<style>
	main {
		flex: 1;
		display: flex;
		flex-direction: column;
	}

	:global(body) {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
		min-height: 100dvh; /* iOS Safari dynamic viewport fix */
	}

	.footer {
		padding: 1rem;
		text-align: center;
		font-size: 0.75rem;
		color: var(--color-text-muted);
		border-top: 1px solid var(--color-border);
		background: var(--color-bg-secondary);
	}

	.footer a {
		color: var(--color-text-secondary);
	}

	.footer p {
		margin: 0;
	}

	.footer-links {
		margin-top: 0.5rem;
	}

	.footer-links .separator {
		margin: 0 0.5rem;
		color: var(--color-border);
	}

	.copyright {
		margin-top: 0.5rem;
		font-size: 0.6875rem;
		color: var(--color-text-muted);
	}

	/* Service Worker Update Prompt */
	.update-prompt {
		position: fixed;
		bottom: 1rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 9999;
		max-width: 90%;
		width: 500px;
		animation: slide-up 0.3s ease;
	}

	@keyframes slide-up {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(1rem);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0);
		}
	}

	.update-content {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1rem 1.25rem;
		background: white;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		box-shadow:
			0 20px 25px rgba(0, 0, 0, 0.1),
			0 8px 10px rgba(0, 0, 0, 0.04);
	}

	.update-content svg {
		flex-shrink: 0;
		color: var(--color-primary);
	}

	.update-text {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		flex: 1;
	}

	.update-text strong {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.update-text span {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
	}

	.update-actions {
		display: flex;
		gap: 0.5rem;
	}

	.btn-update,
	.btn-dismiss {
		padding: 0.5rem 1rem;
		border: none;
		border-radius: var(--radius-md);
		font-size: 0.75rem;
		font-weight: 600;
		font-family: var(--font-display);
		letter-spacing: -0.01em;
		cursor: pointer;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
	}

	.btn-update {
		background: var(--color-primary);
		background-image: var(--gradient-primary);
		color: white;
		box-shadow:
			0 1px 3px rgba(0, 0, 0, 0.12),
			0 1px 2px rgba(14, 165, 233, 0.24);
	}

	.btn-update:hover {
		box-shadow:
			0 4px 8px rgba(0, 0, 0, 0.15),
			0 2px 4px rgba(14, 165, 233, 0.3);
		transform: translateY(-1px);
	}

	.btn-dismiss {
		background: var(--color-bg-tertiary);
		color: var(--color-text-secondary);
	}

	.btn-dismiss:hover {
		background: var(--color-bg);
	}

	@media (max-width: 768px) {
		.update-prompt {
			bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
			width: calc(100% - 2rem);
		}

		.update-content {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.75rem;
		}

		.update-actions {
			width: 100%;
		}

		.btn-update,
		.btn-dismiss {
			flex: 1;
		}
	}
</style>
