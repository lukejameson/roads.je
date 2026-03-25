<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { navigating } from '$app/stores';
	import { onMount, untrack } from 'svelte';
	import MapView from '$lib/components/MapView.svelte';
	import FilterPanel from '$lib/components/FilterPanel.svelte';
	import MapLegend from '$lib/components/MapLegend.svelte';
	import ClosurePopup from '$lib/components/ClosurePopup.svelte';
	import WelcomeModal from '$lib/components/WelcomeModal.svelte';
	import IOSInstallPrompt from '$lib/components/IOSInstallPrompt.svelte';
	import SelectionModeToggle from '$lib/components/SelectionModeToggle.svelte';
	import SelectionPanel from '$lib/components/SelectionPanel.svelte';
	import PostPreviewModal from '$lib/components/PostPreviewModal.svelte';
	import SEO from '$lib/components/SEO.svelte';
	import type { OfficialClosure, OfficialSign, UserClosure, MapFilters, OfficialDisputeReason } from '$lib/types';
	import type { SelectedClosure } from '$lib/utils/postGenerator';
	import { vote, voteOfficial, isOfflineResult } from '$lib/api';
	import { trackEvent } from '$lib/utils/analytics';
	import { DEFAULT_SEO } from '$lib/utils/seo';
	import {
		cacheClosures,
		getAllCachedClosures,
		updateLastSyncTime,
		isOnline,
		preloadClosurePhotos,
		lastSyncTime,
		formatLastSync,
		startTilePrecaching
	} from '$lib/offline';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Track navigation for loading state
	let isLoading = $derived($navigating !== null);

	// Check if user is admin
	let isAdmin = $derived(data.user?.role === 'admin');

	// Use server-loaded data directly (mutable state initialized in effect)
	let officialClosures = $state<OfficialClosure[]>([]);
	let officialSigns = $state<OfficialSign[]>([]);
	let userClosures = $state<UserClosure[]>([]);
	let selectedClosures_popup = $state<{ closures: (OfficialClosure | UserClosure)[]; type: 'official' | 'user'; currentIndex: number } | null>(null);
	let initialDataLoaded = $state(false);

	// Group official closures by projId for displaying related restrictions together
	let projIdGroups = $derived.by(() => {
		const map = new Map<string, OfficialClosure[]>();
		for (const c of officialClosures) {
			if (c.projId) {
				const group = map.get(c.projId) ?? [];
				group.push(c);
				map.set(c.projId, group);
			}
		}
		return map;
	});

	// Note: Data syncing is handled in the effect at line ~214 which also handles caching
	// Just set initialDataLoaded here on mount
	$effect(() => {
		if (data.officialClosures || data.userClosures) {
			initialDataLoaded = true;
		}
	});

	// Selection mode state (admin only)
	let isSelectionMode = $state(false);
	let selectedClosures = $state<Map<string, SelectedClosure>>(new Map());
	let showPostPreview = $state(false);

	// Derive selectedIds for MapView (includes popup-open closure for map highlighting)
	let selectedIds = $derived.by(() => {
		const ids = new Set(selectedClosures.keys());
		if (selectedClosures_popup) {
			const closure = selectedClosures_popup.closures[selectedClosures_popup.currentIndex];
			if (closure) ids.add(`${selectedClosures_popup.type}-${closure.id}`);
		}
		return ids;
	});

	// Live refresh via Server-Sent Events
	let showUpdateToast = $state(false);
	let eventSource: EventSource | null = null;
	let retryCount = 0;
	let retryTimeout: ReturnType<typeof setTimeout> | null = null;

	// State for tracking offline data mode
	let usingCachedData = $state(false);

	// State for search location (geocoding result)
	let searchCenter = $state<[number, number] | null>(null);
	let searchZoom = $state<number>(15);

	// Connect to SSE on mount (with small delay to let page settle)
	onMount(() => {
		const todayStr = new Date().toISOString().split('T')[0];
		const lastVisitKey = 'roads_gg_last_visit_date';
		const lastVisit = localStorage.getItem(lastVisitKey);
		const hasDateParams =
			new URLSearchParams(window.location.search).has('dateFrom') ||
			new URLSearchParams(window.location.search).has('dateTo');
		if (hasDateParams && lastVisit !== todayStr) {
			localStorage.setItem(lastVisitKey, todayStr);
			goto('/', { replaceState: true, invalidateAll: true });
			return;
		}
		localStorage.setItem(lastVisitKey, todayStr);

		const initialDelay = setTimeout(connectSSE, 1000);
		cacheDataIfOnline();



		// Reconnect when tab becomes visible (in case connection was lost)
		const handleVisibility = () => {
			if (document.visibilityState === 'visible' && !eventSource && retryCount < 3) {
				connectSSE();
			}
		};

		document.addEventListener('visibilitychange', handleVisibility);

		return () => {
			clearTimeout(initialDelay);
			// clearTimeout(tileCacheDelay); // Removed with automatic precaching
			if (retryTimeout) clearTimeout(retryTimeout);
			disconnectSSE();
			document.removeEventListener('visibilitychange', handleVisibility);
		};
	});

	// Cache data when online, load from cache when offline
	async function cacheDataIfOnline() {
		if ($isOnline && officialClosures.length > 0) {
			// Cache the data we received from the server
			try {
				await cacheClosures(officialClosures, 'official');
				await cacheClosures(userClosures, 'user');
				await updateLastSyncTime();

				// Preload photos for user closures that have them
				const closuresWithPhotos = userClosures.filter(c => c.photos && c.photos.length > 0);
				for (const closure of closuresWithPhotos) {
					if (closure.photos) {
						await preloadClosurePhotos(closure.photos);
					}
				}
			} catch (e) {
				console.error('Failed to cache closures:', e);
			}
		}
	}

	// Load cached data when offline
	async function loadCachedData() {
		try {
			const cached = await getAllCachedClosures();
			if (cached.official.length > 0 || cached.user.length > 0) {
				officialClosures = cached.official;
				userClosures = cached.user;
				usingCachedData = true;
			}
		} catch (e) {
			console.error('Failed to load cached closures:', e);
		}
	}

	function connectSSE() {
		if (eventSource) return;

		try {
			eventSource = new EventSource('/api/events');

			eventSource.addEventListener('connected', () => {
				retryCount = 0;
			});

			eventSource.addEventListener('refresh', async () => {
				await invalidateAll();
				showUpdateToast = true;
				setTimeout(() => {
					showUpdateToast = false;
				}, 3000);
			});

			eventSource.onerror = () => {
				disconnectSSE();
				if (retryCount < 3) {
					const delay = Math.min(5000 * Math.pow(2, retryCount), 30000);
					retryCount++;
					retryTimeout = setTimeout(connectSSE, delay);
				}
			};
		} catch {
			// Failed to create EventSource
		}
	}

	function disconnectSSE() {
		if (eventSource) {
			eventSource.close();
			eventSource = null;
		}
	}

	let filters = $state<MapFilters>({
		showOfficial: true,
		showUser: true,
		types: ['accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other'],
		severities: ['low', 'medium', 'high'],
		tiaLevels: ['Low', 'Medium', 'High'],
		dateFrom: null,
		dateTo: null,
		minTrustScore: 0,
		searchQuery: '',
		showTimeInactive: true
	});

	// Check if filters result in no visible closures
	let hasVisibleClosures = $derived.by(() => {
		if (!filters.showOfficial && !filters.showUser) return false;

		const hasOfficial = filters.showOfficial && officialClosures.length > 0;
		const hasUser = filters.showUser && userClosures.length > 0;

		return hasOfficial || hasUser;
	});

	// Sync date filters from data prop changes
	$effect(() => {
		filters.dateFrom = data.dateFrom;
		filters.dateTo = data.dateTo;
	});

	// Update closures when data changes (e.g., after navigation)
	// Also handle caching in the same effect to avoid duplicate tracking
	$effect(() => {
		const official = data.officialClosures as OfficialClosure[];
		const signs = data.officialSigns as OfficialSign[];
		const user = data.userClosures as UserClosure[];

		// Update local state
		officialClosures = official;
		officialSigns = signs;
		userClosures = user;
		usingCachedData = false;

		// Cache data if online (untrack everything to prevent this effect from re-running)
		untrack(() => {
			if ($isOnline && official.length > 0) {
				cacheDataIfOnline();
			}
		});
	});

	// Load cached data when going offline and we have no data
	$effect(() => {
		const online = $isOnline;

		if (!online) {
			// Check if we need to load cached data (use untrack to read current values without tracking)
			untrack(() => {
				if (officialClosures.length === 0 && userClosures.length === 0) {
					loadCachedData();
				}
			});
		}
	});

	function handleMarkerClick(closures: (OfficialClosure | UserClosure)[], type: 'official' | 'user') {
		if (isSelectionMode) {
			// In selection mode, toggle selection for all closures at this point
			closures.forEach(closure => {
				const key = `${type}-${closure.id}`;
				if (selectedClosures.has(key)) {
					selectedClosures.delete(key);
				} else {
					selectedClosures.set(key, { closure, type });
				}
			});
			selectedClosures = new Map(selectedClosures); // trigger reactivity
		} else {
			// Normal mode, show popup (with carousel if multiple closures)
			selectedClosures_popup = { closures, type, currentIndex: 0 };
			trackEvent('closure-clicked', { source: type, count: closures.length });
		}
	}

	function toggleSelectionMode() {
		isSelectionMode = !isSelectionMode;
		if (!isSelectionMode) {
			// Clear selections when exiting selection mode
			selectedClosures.clear();
			selectedClosures = new Map(selectedClosures);
		}
	}

	function handleRemoveSelection(key: string) {
		selectedClosures.delete(key);
		selectedClosures = new Map(selectedClosures);
	}

	function handleClearSelections() {
		selectedClosures.clear();
		selectedClosures = new Map(selectedClosures);
	}

	function handleGeneratePost() {
		showPostPreview = true;
	}

	function handleClosePostPreview() {
		showPostPreview = false;
	}

	function handleClosePopup() {
		selectedClosures_popup = null;
	}

	function handleCarouselNav(direction: 'prev' | 'next') {
		if (!selectedClosures_popup) return;

		const newIndex = direction === 'next'
			? (selectedClosures_popup.currentIndex + 1) % selectedClosures_popup.closures.length
			: (selectedClosures_popup.currentIndex - 1 + selectedClosures_popup.closures.length) % selectedClosures_popup.closures.length;

		selectedClosures_popup = {
			...selectedClosures_popup,
			currentIndex: newIndex
		};
	}

	async function handleVote(voteType: 'confirm' | 'dispute' | 'resolved') {
		if (!selectedClosures_popup || selectedClosures_popup.type !== 'user') return;

		const currentClosure = selectedClosures_popup.closures[selectedClosures_popup.currentIndex];

		try {
			const result = await vote(currentClosure.id, voteType);

			// Check if this was an offline vote
			if (isOfflineResult(result)) {
				// Vote queued for later - show feedback but don't update UI
				// The vote will be applied when back online
				return;
			}

			// Update the closure in the list
			userClosures = userClosures.map(c => {
				if (c.id === currentClosure.id) {
					return {
						...c,
						trustScore: result.trustScore,
						status: result.status as any,
						voteCounts: result.voteCounts,
						userVote: result.userVote
					};
				}
				return c;
			});

			// Update selected closure in the carousel
			if (selectedClosures_popup) {
				const updatedClosures = selectedClosures_popup.closures.map(c => {
					if (c.id === currentClosure.id) {
						return {
							...c,
							trustScore: result.trustScore,
							status: result.status as any,
							voteCounts: result.voteCounts,
							userVote: result.userVote
						} as UserClosure;
					}
					return c;
				});

				selectedClosures_popup = {
					...selectedClosures_popup,
					closures: updatedClosures
				};
			}
		} catch (e) {
			console.error('Vote failed:', e);
		}
	}

	async function handleOfficialVote(voteType: 'confirm' | 'dispute' | 'resolved', disputeReason?: OfficialDisputeReason) {
		if (!selectedClosures_popup || selectedClosures_popup.type !== 'official') return;

		const currentClosure = selectedClosures_popup.closures[selectedClosures_popup.currentIndex];

		try {
			const result = await voteOfficial(currentClosure.id, voteType, disputeReason);

			// Check if this was an offline vote
			if (isOfflineResult(result)) {
				// Vote queued for later - show feedback but don't update UI
				return;
			}

			// Update the closure in the list
			officialClosures = officialClosures.map(c => {
				if (c.id === currentClosure.id) {
					return {
						...c,
						voteCounts: result.voteCounts,
						userVote: result.userVote
					};
				}
				return c;
			});

			// Update selected closure in the carousel
			if (selectedClosures_popup) {
				const updatedClosures = selectedClosures_popup.closures.map(c => {
					if (c.id === currentClosure.id) {
						return {
							...c,
							voteCounts: result.voteCounts,
							userVote: result.userVote
						} as OfficialClosure;
					}
					return c;
				});

				selectedClosures_popup = {
					...selectedClosures_popup,
					closures: updatedClosures
				};
			}
		} catch (e) {
			console.error('Official vote failed:', e);
		}
	}

	function handleFiltersChange(newFilters: MapFilters) {
		// Update local filters (doesn't trigger navigation for dates)
		filters = newFilters;
	}

	function handleDateSearch(dateFrom: string | null, dateTo: string | null) {
		// Navigate to reload data with new date range
		const params = new URLSearchParams();
		if (dateFrom) params.set('dateFrom', dateFrom);
		if (dateTo) params.set('dateTo', dateTo);
		goto(`/?${params.toString()}`, { invalidateAll: true });
	}

	function handleLocationSelect(center: [number, number], placeType: string) {
		searchCenter = center;
		// Adjust zoom based on place type
		switch (placeType) {
			case 'postcode':
				searchZoom = 17; // Zoom in close for postcodes
				break;
			case 'address':
				searchZoom = 17;
				break;
			case 'road':
				searchZoom = 16; // Slightly less zoom for roads (they're longer)
				break;
			case 'poi':
				searchZoom = 16;
				break;
			case 'neighborhood':
				searchZoom = 15;
				break;
			case 'locality':
			case 'place':
			default:
				searchZoom = 15; // Default zoom increased from 14 to 15
				break;
		}
	}

	function handleSearchClear() {
		searchCenter = null;
	}
</script>

<SEO metadata={DEFAULT_SEO} />

<svelte:head>
	<!-- Structured Data - Local Business -->
	{@html `
		<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "WebSite",
			"name": "roads.je",
			"description": "Live road closures, diversions, and traffic updates for Jersey",
			"url": "https://roads.je",
			"areaServed": {
				"@type": "Place",
				"name": "Jersey",
				"geo": {
					"@type": "GeoCoordinates",
					"latitude": "49.4548",
					"longitude": "-2.5853"
				}
			},
			"publisher": {
				"@type": "Organization",
				"name": "roads.je"
			},
			"potentialAction": {
				"@type": "SearchAction",
				"target": "https://roads.je/?q={search_term_string}",
				"query-input": "required name=search_term_string"
			}
		}
		</script>
	`}
</svelte:head>

<div class="map-page">
	<div class="map-wrapper">
		<MapView
			{officialClosures}
			{officialSigns}
			{userClosures}
			{filters}
			onMarkerClick={handleMarkerClick}
			initialCenter={data.centerLat && data.centerLng ? [data.centerLng, data.centerLat] : undefined}
			initialZoom={data.centerZoom ?? undefined}
			referenceLayers={data.referenceLayers}
			selectionMode={isSelectionMode}
			debugMode={data.user?.debugMode || false}
			{selectedIds}
			{searchCenter}
			{searchZoom}
			onSearchClear={handleSearchClear}
		/>

		<!-- Empty state message - only show after initial data loads -->
		{#if initialDataLoaded && !hasVisibleClosures}
			<div class="empty-state">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none">
					<path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" stroke="currentColor" stroke-width="2"/>
					<path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
				</svg>
				<p>No closures match your filters</p>
				<p class="empty-state-hint">Try adjusting your filters or check back later</p>
			</div>
		{/if}

		<div class="filters-wrapper">
		<FilterPanel
			{filters}
			onChange={handleFiltersChange}
			onDateSearch={handleDateSearch}
			onLocationSelect={handleLocationSelect}
			onSearchClear={handleSearchClear}
			collapsed={true}
		/>
			<MapLegend referenceLayers={data.referenceLayers} />
		</div>

		<div class="fab-container">
			{#if isAdmin}
				<SelectionModeToggle
					active={isSelectionMode}
					selectedCount={selectedClosures.size}
					onToggle={toggleSelectionMode}
				/>
			{/if}
			<a href="/submit/quick" class="fab fab-quick" title="Quick Report">
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
					<path d="M11 2L6 10h8l-5 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
				<span class="sr-only">Quick Report</span>
			</a>
			<a href="/submit" class="fab fab-detailed" title="Detailed Report">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
					<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
				</svg>
				<span class="sr-only">Detailed Report</span>
			</a>
		</div>

		{#if isLoading}
			<div class="loading-overlay">
				<div class="loading-spinner"></div>
				<span>Loading closures...</span>
			</div>
		{/if}

		{#if usingCachedData}
			<div class="cached-data-banner">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<line x1="1" y1="1" x2="23" y2="23"/>
					<path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
					<path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
					<path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
					<path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
					<path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
					<line x1="12" y1="20" x2="12.01" y2="20"/>
				</svg>
				<div class="cached-data-text">
					<span>Viewing cached data</span>
					{#if $lastSyncTime}
						<span class="cached-data-time">Updated {formatLastSync($lastSyncTime)}</span>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	{#if selectedClosures_popup}
		{@const _currentClosure = selectedClosures_popup.closures[selectedClosures_popup.currentIndex]}
		{@const _projId = selectedClosures_popup.type === 'official' ? (_currentClosure as OfficialClosure).projId : null}
		{@const _siblings = _projId ? (projIdGroups.get(_projId) ?? []) : []}
		<ClosurePopup
			closure={_currentClosure}
			type={selectedClosures_popup.type}
			onClose={handleClosePopup}
			onVote={selectedClosures_popup.type === 'user' ? handleVote : undefined}
			onOfficialVote={selectedClosures_popup.type === 'official' ? handleOfficialVote : undefined}
			user={data.user}
			siblings={_siblings}
			onSiblingClick={(sibling) => { selectedClosures_popup = { closures: [sibling], type: 'official', currentIndex: 0 }; }}
			carouselIndex={selectedClosures_popup.closures.length > 1 ? selectedClosures_popup.currentIndex : undefined}
			carouselTotal={selectedClosures_popup.closures.length > 1 ? selectedClosures_popup.closures.length : undefined}
			onCarouselNav={selectedClosures_popup.closures.length > 1 ? handleCarouselNav : undefined}
		/>
	{/if}

	{#if isAdmin && isSelectionMode}
		<SelectionPanel
			{selectedClosures}
			onRemove={handleRemoveSelection}
			onClear={handleClearSelections}
			onGenerate={handleGeneratePost}
		/>
	{/if}

	{#if showPostPreview}
		<PostPreviewModal
			closures={Array.from(selectedClosures.values())}
			onClose={handleClosePostPreview}
		/>
	{/if}
</div>

<WelcomeModal />
<IOSInstallPrompt />

{#if showUpdateToast}
	<div class="update-toast">
		Map updated
	</div>
{/if}

<style>
	.map-page {
		position: fixed;
		top: var(--header-height, 53px);
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 100;
	}

	.map-wrapper {
		position: relative;
		width: 100%;
		height: 100%;
	}

	.empty-state {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		text-align: center;
		padding: 2rem;
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		z-index: 200;
		max-width: 320px;
		pointer-events: none;
	}

	.empty-state svg {
		color: var(--color-text-secondary);
		margin-bottom: 1rem;
	}

	.empty-state p {
		margin: 0 0 0.5rem;
		color: var(--color-text);
		font-weight: 500;
	}

	.empty-state-hint {
		font-size: 0.875rem;
		color: var(--color-text-secondary) !important;
		font-weight: 400 !important;
	}

	.filters-wrapper {
		position: fixed;
		top: calc(var(--header-height, 53px) + 1rem);
		left: 1rem;
		width: 280px;
		z-index: 300;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.fab-container {
		position: fixed;
		bottom: 2rem;
		bottom: calc(2rem + env(safe-area-inset-bottom, 0px));
		right: 1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		z-index: 300;
	}

	.fab {
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
		border-radius: 50%;
		box-shadow:
			0 4px 12px rgba(0, 0, 0, 0.15),
			0 2px 6px rgba(0, 0, 0, 0.1);
		text-decoration: none;
		transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.fab:hover {
		transform: scale(1.08);
		text-decoration: none;
	}

	.fab:active {
		transform: scale(0.95);
	}

	.fab-quick {
		width: 48px;
		height: 48px;
		background: #f97316;
		background-image: var(--gradient-accent);
	}

	.fab-quick:hover,
	.fab-quick:active {
		box-shadow:
			0 6px 20px rgba(249, 115, 22, 0.4),
			0 3px 10px rgba(249, 115, 22, 0.2);
	}

	.fab-detailed {
		width: 56px;
		height: 56px;
		background: #0ea5e9;
		background-image: var(--gradient-primary);
		animation: pulse-subtle 3s ease-in-out infinite;
	}

	.fab-detailed:hover,
	.fab-detailed:active {
		box-shadow:
			0 6px 20px rgba(14, 165, 233, 0.4),
			0 3px 10px rgba(14, 165, 233, 0.2);
		animation: none;
	}

	@keyframes pulse-subtle {
		0%, 100% {
			box-shadow:
				0 4px 12px rgba(14, 165, 233, 0.3),
				0 2px 6px rgba(0, 0, 0, 0.1);
		}
		50% {
			box-shadow:
				0 4px 20px rgba(14, 165, 233, 0.5),
				0 2px 10px rgba(14, 165, 233, 0.3);
		}
	}

	.loading-overlay {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		padding: 1.5rem 2rem;
		background: rgba(255, 255, 255, 0.95);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		z-index: 400;
	}

	.loading-spinner {
		width: 32px;
		height: 32px;
		border: 3px solid var(--color-border);
		border-top-color: var(--color-primary);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	.loading-overlay span {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	/* Cached data banner */
	.cached-data-banner {
		position: fixed;
		top: calc(var(--header-height, 53px) + 0.75rem);
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 1rem;
		background: rgba(245, 158, 11, 0.95);
		color: white;
		border-radius: var(--radius-lg);
		font-size: 0.8125rem;
		font-weight: 500;
		box-shadow: var(--shadow-md);
		z-index: 400;
	}

	.cached-data-banner svg {
		flex-shrink: 0;
	}

	.cached-data-text {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}

	.cached-data-time {
		font-size: 0.6875rem;
		font-weight: 400;
		opacity: 0.9;
	}

	@media (max-width: 768px) {
		.map-wrapper {
			padding-bottom: 80px; /* Space for filter panel toggle button */
			padding-bottom: calc(80px + env(safe-area-inset-bottom, 0px));
		}

		.filters-wrapper {
			top: auto;
			bottom: 0;
			left: 0;
			right: 0;
			width: auto;
			z-index: 400; /* Higher than FAB (300) so expanded filter is accessible */
		}


		.fab-container {
			bottom: 7rem; /* Move above filter panel */
			bottom: calc(7rem + env(safe-area-inset-bottom, 0px));
		}
	}

	/* Update toast notification */
	.update-toast {
		position: fixed;
		bottom: 2rem;
		bottom: calc(2rem + env(safe-area-inset-bottom, 0px));
		left: 50%;
		transform: translateX(-50%);
		background: var(--color-success, #22c55e);
		color: white;
		padding: 0.75rem 1.5rem;
		border-radius: var(--radius-lg);
		font-size: 0.875rem;
		font-weight: 500;
		box-shadow: var(--shadow-lg);
		z-index: 500;
		animation: toast-in 0.3s ease, toast-out 0.3s ease 2.7s forwards;
	}

	@keyframes toast-in {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(1rem);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0);
		}
	}

	@keyframes toast-out {
		from { opacity: 1; }
		to { opacity: 0; }
	}
</style>
