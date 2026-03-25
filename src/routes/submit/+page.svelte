<script lang="ts">
	import { goto } from '$app/navigation';
	import MapView from '$lib/components/MapView.svelte';
	import SubmitForm from '$lib/components/SubmitForm.svelte';
	import SEO from '$lib/components/SEO.svelte';
	import { submitClosure, isOfflineResult, getOfficialClosures, getUserClosures } from '$lib/api';
	import { navigateOfflineSafe } from '$lib/offline';
	import { generateMetaTags } from '$lib/utils/seo';
	import type { OfficialClosure, OfficialSign, UserClosure, MapFilters } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const seoData = generateMetaTags({
		title: 'Report a Road Closure',
		description: 'Report road closures, accidents, flooding, or other road incidents in Jersey. Help your community stay informed about local road conditions.',
		keywords: ['report road closure', 'Jersey road incident', 'report accident', 'road conditions Jersey'],
		noindex: false
	});

	let selectedLocation = $state<{ lng: number; lat: number } | null>(null);
	let submitting = $state(false);
	let offlineSuccess = $state(false);
	let offlineMessage = $state('');

	// Closures to display on the map
	let officialClosures = $state<OfficialClosure[]>([]);
	let officialSigns = $state<OfficialSign[]>([]);
	let userClosures = $state<UserClosure[]>([]);
	let loadingClosures = $state(false);

	// Default filters to show all closures
	const mapFilters: MapFilters = {
		showOfficial: true,
		showUser: true,
		types: ['accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other'],
		severities: ['low', 'medium', 'high'],
		minTrustScore: 0,
		tiaLevels: ['Low', 'Medium', 'High'],
		dateFrom: null,
		dateTo: null,
		searchQuery: '',
		showTimeInactive: true
	};

	// Fetch closures for the given date range
	async function fetchClosures(startTime: string, endTime: string) {
		loadingClosures = true;
		try {
			// Convert datetime-local format to date format for API
			const dateFrom = startTime ? startTime.split('T')[0] : undefined;
			// Use end time if provided, otherwise default to 1 day after start
			let dateTo: string | undefined;
			if (endTime) {
				dateTo = endTime.split('T')[0];
			} else if (dateFrom) {
				const endDate = new Date(dateFrom);
				endDate.setDate(endDate.getDate() + 1);
				dateTo = endDate.toISOString().split('T')[0];
			}

			const [officialResult, userResult] = await Promise.all([
				getOfficialClosures({ dateFrom, dateTo }),
				getUserClosures({ dateFrom, dateTo, status: 'active' })
			]);

			officialClosures = officialResult.closures;
			officialSigns = officialResult.signs;
			userClosures = userResult.closures;
		} catch (e) {
			console.error('Failed to fetch closures:', e);
		} finally {
			loadingClosures = false;
		}
	}

	// Debounce timeout for date range changes
	let debounceTimeout: ReturnType<typeof setTimeout> | null = null;

	// Handle date range changes from the form
	function handleDateRangeChange(startTime: string, endTime: string) {
		// Debounce to avoid too many requests
		if (debounceTimeout) {
			clearTimeout(debounceTimeout);
		}
		debounceTimeout = setTimeout(() => {
			fetchClosures(startTime, endTime);
		}, 500);
	}

	// Initial fetch with default date range (today + 1 day)
	$effect(() => {
		const today = new Date();
		const tomorrow = new Date(today);
		tomorrow.setDate(tomorrow.getDate() + 1);
		fetchClosures(today.toISOString(), tomorrow.toISOString());

		// Cleanup debounce on unmount
		return () => {
			if (debounceTimeout) {
				clearTimeout(debounceTimeout);
			}
		};
	});

	function handleMapClick(lngLat: { lng: number; lat: number }) {
		selectedLocation = lngLat;
	}

	async function handleSubmit(formData: any) {
		submitting = true;
		try {
			const result = await submitClosure(formData);

			// Check if this was an offline submission
			if (isOfflineResult(result)) {
				offlineSuccess = true;
				offlineMessage = result.message;
			} else {
				goto(`/closure/${result.closure.id}`);
			}
		} catch (e) {
			throw e;
		} finally {
			submitting = false;
		}
	}

	function handleCancel() {
		// Use offline-safe navigation in case user is offline
		navigateOfflineSafe('/');
	}

	function handleReturnHome() {
		// Use offline-safe navigation - uses goto() when online for better UX,
		// falls back to window.location.href when offline so service worker can serve cached page
		navigateOfflineSafe('/');
	}
</script>

<SEO metadata={seoData} />

<div class="submit-page">
	{#if offlineSuccess}
		<div class="offline-success">
			<div class="success-icon">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
					<polyline points="22 4 12 14.01 9 11.01"/>
				</svg>
			</div>
			<h2>Report Saved</h2>
			<p>{offlineMessage}</p>
			<p class="hint">You can view your pending reports in the offline indicator in the header.</p>
			<button class="btn btn-primary" onclick={handleReturnHome}>Return to Map</button>
		</div>
	{:else}
		<div class="page-header">
			<h1>Report a Road Closure</h1>
			<p>Click on the map to select the location, then fill in the details below.</p>
		</div>

	<div class="content-grid">
		<div class="map-section">
			<MapView
				onMapClick={handleMapClick}
				{selectedLocation}
				interactive={true}
				{officialClosures}
				{officialSigns}
				{userClosures}
				filters={mapFilters}
			/>
			{#if loadingClosures}
				<div class="loading-indicator">Loading closures...</div>
			{/if}
		</div>

		<div class="form-section">
			<div class="card">
				<div class="card-body">
					<SubmitForm
						location={selectedLocation}
						onSubmit={handleSubmit}
						onCancel={handleCancel}
						user={data.user}
						onDateRangeChange={handleDateRangeChange}
					/>
				</div>
			</div>

			{#if !data.user}
				<div class="anonymous-notice">
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/>
						<path d="M8 4v5M8 11v1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
					<p>
						You're submitting anonymously. <a href="/login">Log in</a> or <a href="/register">register</a> to increase your trust score.
					</p>
				</div>
			{/if}
		</div>
	</div>
	{/if}
</div>

<style>
	.submit-page {
		flex: 1;
		display: flex;
		flex-direction: column;
		max-width: 1400px;
		margin: 0 auto;
		padding: 1.5rem 1rem;
		width: 100%;
	}

	.page-header {
		margin-bottom: 1.5rem;
	}

	.page-header h1 {
		margin: 0 0 0.5rem;
		font-size: 1.5rem;
	}

	.page-header p {
		margin: 0;
		color: var(--color-text-secondary);
	}

	.content-grid {
		display: grid;
		grid-template-columns: 1fr 450px;
		gap: 1.5rem;
		flex: 1;
	}

	.map-section {
		min-height: 400px;
		border-radius: var(--radius-lg);
		overflow: hidden;
		box-shadow: var(--shadow-md);
		position: relative;
	}

	.loading-indicator {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		background: rgba(0, 0, 0, 0.7);
		color: white;
		padding: 0.5rem 1rem;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		z-index: 10;
	}

	.form-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.anonymous-notice {
		display: flex;
		gap: 0.75rem;
		padding: 1rem;
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.anonymous-notice svg {
		flex-shrink: 0;
		margin-top: 0.125rem;
	}

	.anonymous-notice p {
		margin: 0;
	}

	/* Offline success state */
	.offline-success {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		padding: 3rem 1.5rem;
		flex: 1;
	}

	.offline-success .success-icon {
		width: 80px;
		height: 80px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(34, 197, 94, 0.1);
		border-radius: 50%;
		color: #22c55e;
		margin-bottom: 1.5rem;
	}

	.offline-success h2 {
		margin: 0 0 0.75rem;
		font-size: 1.5rem;
		color: var(--color-text);
	}

	.offline-success p {
		margin: 0 0 0.75rem;
		color: var(--color-text-secondary);
		max-width: 400px;
	}

	.offline-success .hint {
		font-size: 0.8125rem;
		color: var(--color-text-muted);
		margin-bottom: 1.5rem;
	}

	@media (max-width: 900px) {
		.content-grid {
			grid-template-columns: 1fr;
		}

		.map-section {
			min-height: 300px;
		}
	}
</style>
