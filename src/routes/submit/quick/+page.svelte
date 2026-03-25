<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import QuickReportForm from '$lib/components/QuickReportForm.svelte';
	import { submitClosure, isOfflineResult } from '$lib/api';
	import { navigateOfflineSafe } from '$lib/offline';

	import { trackEvent } from '$lib/utils/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Location state
	let gettingLocation = $state(true);
	let locationError = $state<string | null>(null);
	let location = $state<{ lat: number; lng: number } | null>(null);
	let locationName = $state<string>('');

	// Submission state
	let submitting = $state(false);
	let offlineSuccess = $state(false);
	let offlineMessage = $state('');

	onMount(() => {
		getLocation();
	});

	function getLocation() {
		if (!navigator.geolocation) {
			locationError = 'Geolocation not supported by your browser';
			gettingLocation = false;
			return;
		}

		gettingLocation = true;
		locationError = null;

		navigator.geolocation.getCurrentPosition(
			async (position) => {
				const { latitude, longitude } = position.coords;
				location = { lat: latitude, lng: longitude };

				// Use coordinates as location name
				locationName = `Location at ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

				gettingLocation = false;
				trackEvent('quick-report-location-obtained');
			},
			(error) => {
				gettingLocation = false;
				switch (error.code) {
					case error.PERMISSION_DENIED:
						locationError = 'Location access denied. Please enable location services to use quick report.';
						break;
					case error.POSITION_UNAVAILABLE:
						locationError = 'Unable to determine your location. Please try again.';
						break;
					case error.TIMEOUT:
						locationError = 'Location request timed out. Please try again.';
						break;
					default:
						locationError = 'An error occurred while getting your location.';
				}
				trackEvent('quick-report-location-error', { code: error.code });
			},
			{
				enableHighAccuracy: true,
				timeout: 10000,
				maximumAge: 0
			}
		);
	}

	async function handleSubmit(formData: any) {
		submitting = true;
		try {
			const result = await submitClosure(formData);

			// Check if this was an offline submission
			if (isOfflineResult(result)) {
				trackEvent('quick-report-saved-offline', { type: formData.type });
				offlineSuccess = true;
				offlineMessage = result.message;
			} else {
				trackEvent('quick-report-submitted', { type: formData.type });
				// Redirect to homepage to show the new report on the map
				goto('/', { invalidateAll: true });
			}
		} catch (e: any) {
			console.error('Submit error:', e);
			throw e;
		} finally {
			submitting = false;
		}
	}

	function handleReturnHome() {
		// Use offline-safe navigation - uses goto() when online for better UX,
		// falls back to window.location.href when offline so service worker can serve cached page
		navigateOfflineSafe('/');
	}
</script>

<svelte:head>
	<title>Quick Report - roads.je</title>
	<meta name="description" content="Quickly report a road closure or hazard in Jersey" />
</svelte:head>

<div class="quick-report-page">
	<div class="container">
		<header class="page-header">
			<h1>Quick Report</h1>
			<p>Fast reporting for drivers on the go</p>
		</header>

		{#if offlineSuccess}
			<div class="success-card">
				<div class="success-icon">
					<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
						<polyline points="22 4 12 14.01 9 11.01"/>
					</svg>
				</div>
				<h2>Report Saved</h2>
				<p>{offlineMessage}</p>
				<p class="hint">Your report will be submitted automatically when you're back online.</p>
				<button class="btn btn-primary" onclick={handleReturnHome}>Return to Map</button>
			</div>
		{:else if gettingLocation}
			<div class="loading-card">
				<div class="loading-spinner"></div>
				<h2>Getting your location...</h2>
				<p>Please allow location access when prompted</p>
			</div>
		{:else if locationError}
			<div class="error-card">
				<div class="error-icon">⚠️</div>
				<h2>Location Error</h2>
				<p>{locationError}</p>
				<div class="error-actions">
					<button class="btn btn-primary" onclick={getLocation}>
						Try Again
					</button>
					<a href="/submit" class="btn btn-secondary">
						Enter Location Manually
					</a>
				</div>
			</div>
		{:else if location}
			<QuickReportForm
				{location}
				{locationName}
				onSubmit={handleSubmit}
				user={data.user}
				{submitting}
			/>
		{/if}
	</div>
</div>

<style>
	.quick-report-page {
		min-height: calc(100vh - var(--header-height, 53px));
		min-height: calc(100dvh - var(--header-height, 53px));
		background: var(--color-bg-secondary);
		padding: 2rem 1rem;
	}

	.container {
		max-width: 600px;
		margin: 0 auto;
	}

	.page-header {
		text-align: center;
		margin-bottom: 2rem;
	}

	.page-header h1 {
		margin: 0 0 0.5rem;
		font-size: 1.75rem;
		font-weight: 700;
		color: var(--color-text);
	}

	.page-header p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.loading-card,
	.error-card,
	.success-card {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-md);
		padding: 3rem 2rem;
		text-align: center;
	}

	.success-card .success-icon {
		width: 80px;
		height: 80px;
		margin: 0 auto 1.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(34, 197, 94, 0.1);
		border-radius: 50%;
		color: #22c55e;
	}

	.success-card h2 {
		margin: 0 0 0.5rem;
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.success-card p {
		margin: 0 0 0.5rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.success-card .hint {
		font-size: 0.8125rem;
		color: var(--color-text-muted);
		margin-bottom: 1.5rem;
	}

	.loading-spinner {
		width: 48px;
		height: 48px;
		margin: 0 auto 1.5rem;
		border: 4px solid var(--color-border);
		border-top-color: var(--color-primary);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	.loading-card h2,
	.error-card h2 {
		margin: 0 0 0.5rem;
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.loading-card p,
	.error-card p {
		margin: 0 0 1.5rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.error-icon {
		font-size: 3rem;
		margin-bottom: 1rem;
	}

	.error-actions {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-top: 1.5rem;
	}

	.btn {
		padding: 0.75rem 1.5rem;
		font-size: 0.875rem;
		font-weight: 500;
		border-radius: var(--radius-md);
		border: none;
		cursor: pointer;
		transition: all 0.15s ease;
		text-decoration: none;
		display: inline-block;
		text-align: center;
	}

	.btn-primary {
		background: var(--color-primary);
		color: white;
	}

	.btn-primary:hover {
		background: var(--color-primary-hover);
	}

	.btn-secondary {
		background: transparent;
		color: var(--color-text);
		border: 1px solid var(--color-border);
	}

	.btn-secondary:hover {
		background: var(--color-bg-secondary);
		text-decoration: none;
	}

	@media (max-width: 768px) {
		.quick-report-page {
			padding: 1rem 0.5rem;
		}

		.page-header {
			margin-bottom: 1.5rem;
		}

		.page-header h1 {
			font-size: 1.5rem;
		}

		.loading-card,
		.error-card {
			padding: 2rem 1.5rem;
		}
	}
</style>
