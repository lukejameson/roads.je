<script lang="ts">
	import { checkOnline } from '$lib/offline';
	import type { RoadData, PostcodeData } from '$lib/offline/completeRoadCache';

	/**
	 * Search input with local road/postcode search
	 *
	 * Features:
	 * - Searches local road/postcode data (API or IndexedDB)
	 * - Debounced search (300ms)
	 * - Loading spinner
	 * - Clear button
	 * - Dropdown suggestions
	 */

	interface GeocodeResult {
		center: [number, number]; // [lng, lat]
		placeName: string;
		shortName: string;
		relevance: number;
		placeType: string; // e.g., 'road', 'postcode'
	}

	interface Props {
		/** Current search query value */
		value: string;
		/** Callback when search query changes */
		onSearch: (query: string) => void;
		/** Placeholder text for the input */
		placeholder?: string;
		/** Callback when a location is selected from suggestions */
		onLocationSelect?: (location: GeocodeResult) => void;
		/** Callback when search is cleared */
		onSearchClear?: () => void;
	}

	let {
		value,
		onSearch,
		placeholder = 'Search...',
		onLocationSelect,
		onSearchClear
	}: Props = $props();

	// Debounce timer for search
	let searchTimer: ReturnType<typeof setTimeout> | null = null;

	// Track internal value state (so clear button works even when parent doesn't update value prop)
	let internalValue = $state(value);

	// Sync internal value with prop changes
	$effect(() => {
		internalValue = value;
	});

	// Search state
	let locationSuggestions = $state<GeocodeResult[]>([]);
	let showSuggestions = $state(false);
	let isSearching = $state(false);

	/**
	 * Convert text to title case (capitalize first letter of each word)
	 */
	function toTitleCase(text: string): string {
		return text
			.toLowerCase()
			.split(' ')
			.map(word => word.charAt(0).toUpperCase() + word.slice(1))
			.join(' ');
	}

	/**
	 * Search local road/postcode data
	 */
	async function searchLocations(query: string): Promise<GeocodeResult[]> {
		const results: GeocodeResult[] = [];
		const isOnline = checkOnline();

		// Search roads and postcodes
		if (isOnline) {
			// Online: Use API (faster with pg_trgm)
			try {
				const [roadsResponse, postcodesResponse] = await Promise.all([
					fetch(`/api/roads-data/search/roads?q=${encodeURIComponent(query)}&limit=5`),
					fetch(`/api/roads-data/search/postcodes?q=${encodeURIComponent(query)}&limit=5`)
				]);

				// Process roads response
				if (roadsResponse.ok) {
					const roadsData = await roadsResponse.json();
					const roads: RoadData[] = roadsData.roads || [];

					results.push(...roads.map(road => ({
						placeName: `${road.road}, ${road.parish}, Jersey`,
						shortName: road.road,
						center: [road.centerLng, road.centerLat] as [number, number],
						placeType: 'road',
						relevance: 1.0
					})));
				}

				// Process postcodes response
				if (postcodesResponse.ok) {
					const postcodesData = await postcodesResponse.json();
					const postcodes: PostcodeData[] = postcodesData.postcodes || [];

					results.push(...postcodes.map(postcode => ({
						placeName: `${postcode.postcode}, Jersey`,
						shortName: postcode.postcode,
						center: [postcode.lng, postcode.lat] as [number, number],
						placeType: 'postcode',
						relevance: 1.0
					})));
				}
			} catch (error) {
				console.warn('API search failed:', error);
			}
		} else {
			// Offline: Use IndexedDB cache
			try {
				const { searchRoads, searchPostcodes } = await import('$lib/offline/completeRoadCache');
				const [roads, postcodes] = await Promise.all([
					searchRoads(query, 5),
					searchPostcodes(query, 5)
				]);

				results.push(...roads.map(road => ({
					placeName: `${road.road}, ${road.parish}, Jersey`,
					shortName: road.road,
					center: [road.centerLng, road.centerLat] as [number, number],
					placeType: 'road',
					relevance: 1.0
				})));

				results.push(...postcodes.map(postcode => ({
					placeName: `${postcode.postcode}, Jersey`,
					shortName: postcode.postcode,
					center: [postcode.lng, postcode.lat] as [number, number],
					placeType: 'postcode',
					relevance: 1.0
				})));
			} catch (error) {
				console.warn('Offline search failed:', error);
			}
		}

		return results;
	}

	/**
	 * Handle search input with debounced search
	 */
	function handleInput(query: string) {
		internalValue = query;
		onSearch(query);

		// Clear any pending search timer
		if (searchTimer) {
			clearTimeout(searchTimer);
		}

		// Debounced search
		if (query.length >= 3) {
			searchTimer = setTimeout(async () => {
				isSearching = true;
				const results = await searchLocations(query);
				locationSuggestions = results;
				showSuggestions = results.length > 0;
				isSearching = false;
			}, 300);
		} else {
			locationSuggestions = [];
			showSuggestions = false;
		}
	}

	/**
	 * Handle location selection from suggestions
	 */
	function handleLocationClick(location: GeocodeResult) {
		// Keep the search term visible so user can clear it (and the marker)
		internalValue = location.shortName;
		onSearch(location.shortName);

		// Notify parent about location selection
		if (onLocationSelect) {
			onLocationSelect(location);
		}

		// Hide suggestions
		showSuggestions = false;
		locationSuggestions = [];
	}

	/**
	 * Show suggestions when input gains focus (if we have suggestions cached)
	 */
	function handleFocus() {
		if (locationSuggestions.length > 0) {
			showSuggestions = true;
		}
	}

	/**
	 * Hide suggestions when input loses focus (with delay for click handling)
	 */
	function handleBlur() {
		setTimeout(() => {
			showSuggestions = false;
		}, 200);
	}

	/**
	 * Clear the search input and search marker
	 */
	function clearSearch() {
		internalValue = '';
		onSearch('');
		locationSuggestions = [];
		showSuggestions = false;
		if (onSearchClear) {
			onSearchClear();
		}
	}
</script>

<div class="search-input">
	<div class="search-input-wrapper">
		<!-- Search icon -->
		<svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
			<circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.5"/>
			<path d="M11 11l3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
		</svg>
		<input
			type="text"
			{placeholder}
			value={internalValue}
			class:has-suggestions={showSuggestions && locationSuggestions.length > 0}
			oninput={(e) => handleInput(e.currentTarget.value)}
			onfocus={handleFocus}
			onblur={handleBlur}
		/>
		{#if isSearching}
			<span class="search-spinner"></span>
		{:else if internalValue}
			<button class="clear-search" onclick={clearSearch} aria-label="Clear search">
				<svg width="14" height="14" viewBox="0 0 14 14" fill="none">
					<path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
				</svg>
			</button>
		{/if}
	</div>

	{#if showSuggestions}
		<div class="location-suggestions">
			{#if isSearching}
				<!-- Skeleton loading -->
				{#each Array(3) as _}
					<div class="suggestion-skeleton">
						<div class="skeleton-icon"></div>
						<div class="skeleton-text">
							<div class="skeleton-line skeleton-name"></div>
							<div class="skeleton-line skeleton-detail"></div>
						</div>
					</div>
				{/each}
			{:else if locationSuggestions.length === 0 && value.length >= 3}
				<!-- No results message -->
				<div class="no-results">
					<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
						<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/>
						<path d="M13 13l4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
					<span>No locations found</span>
				</div>
			{:else}
				{#each locationSuggestions as suggestion}
				<button
					type="button"
					class="suggestion-item"
					class:local-result={suggestion.placeType === 'road' || suggestion.placeType === 'postcode'}
					onclick={() => handleLocationClick(suggestion)}
				>
					{#if suggestion.placeType === 'road'}
						<!-- Road icon -->
						<svg class="suggestion-icon" width="14" height="14" viewBox="0 0 14 14" fill="none">
							<path d="M2 4h10M2 7h10M2 10h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					{:else if suggestion.placeType === 'postcode'}
						<!-- Mail/postcode icon -->
						<svg class="suggestion-icon" width="14" height="14" viewBox="0 0 14 14" fill="none">
							<rect x="1" y="3" width="12" height="8" rx="1" stroke="currentColor" stroke-width="1.2"/>
							<path d="M1 4l6 4 6-4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
						</svg>
					{:else}
							<!-- Location pin icon -->
							<svg class="suggestion-icon" width="14" height="14" viewBox="0 0 14 14" fill="none">
								<path d="M7 1C4.79 1 3 2.79 3 5c0 3.5 4 7 4 7s4-3.5 4-7c0-2.21-1.79-4-4-4zm0 5.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" fill="currentColor"/>
							</svg>
					{/if}
					<div class="suggestion-text">
						<span class="suggestion-name">{toTitleCase(suggestion.shortName)}</span>
						<span class="suggestion-detail">{toTitleCase(suggestion.placeName.replace(suggestion.shortName + ', ', ''))}</span>
					</div>
				</button>
			{/each}
			{/if}
		</div>
	{/if}
</div>

<style>
	.search-input {
		position: relative;
	}

	.search-input-wrapper {
		position: relative;
		display: flex;
		align-items: center;
	}

	.search-icon {
		position: absolute;
		left: 0.75rem;
		color: var(--color-text-secondary);
		pointer-events: none;
	}

	input {
		width: 100%;
		padding: 0.5rem 2rem 0.5rem 2.25rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text);
		font-size: 0.875rem;
	}

	input.has-suggestions {
		border-bottom-left-radius: 0;
		border-bottom-right-radius: 0;
		border-bottom-color: transparent;
	}

	input::placeholder {
		color: var(--color-text-secondary);
	}

	input:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	input.has-suggestions:focus {
		border-bottom-color: transparent;
	}

	.search-spinner {
		position: absolute;
		right: 0.5rem;
		width: 14px;
		height: 14px;
		border: 2px solid var(--color-border);
		border-top-color: var(--color-primary);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	.clear-search {
		position: absolute;
		right: 0.5rem;
		padding: 0.25rem;
		background: none;
		border: none;
		color: var(--color-text-secondary);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.clear-search:hover {
		color: var(--color-text);
	}

	.location-suggestions {
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-top: none;
		border-radius: 0 0 var(--radius-md) var(--radius-md);
		box-shadow: var(--shadow-md);
		max-height: 200px;
		overflow-y: auto;
		z-index: 1000; /* High z-index to appear above filter panel content */
	}

	.suggestion-item {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		width: 100%;
		padding: 0.625rem 0.75rem;
		background: none;
		border: none;
		text-align: left;
		cursor: pointer;
		transition: background 0.15s ease;
	}

	.suggestion-item:hover {
		background: var(--color-bg-secondary);
	}

	.suggestion-item:not(:last-child) {
		border-bottom: 1px solid var(--color-border);
	}

	.suggestion-icon {
		flex-shrink: 0;
		color: var(--color-primary);
		margin-top: 0.125rem;
	}

	.suggestion-item.local-result .suggestion-icon {
		color: var(--color-success, #22c55e);
	}

	.suggestion-text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.suggestion-name {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text);
	}

	.suggestion-detail {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* No results message */
	.no-results {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 1.5rem 1rem;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
		justify-content: center;
	}

	.no-results svg {
		opacity: 0.5;
	}

	/* Skeleton loading */
	.suggestion-skeleton {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 0.625rem 0.75rem;
		border-bottom: 1px solid var(--color-border);
	}

	.suggestion-skeleton:last-child {
		border-bottom: none;
	}

	.skeleton-icon {
		width: 14px;
		height: 14px;
		background: var(--color-bg-tertiary);
		border-radius: 3px;
		margin-top: 0.125rem;
		animation: pulse 1.5s ease-in-out infinite;
	}

	.skeleton-text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.skeleton-line {
		height: 12px;
		background: var(--color-bg-tertiary);
		border-radius: 4px;
		animation: pulse 1.5s ease-in-out infinite;
	}

	.skeleton-name {
		width: 60%;
	}

	.skeleton-detail {
		width: 80%;
		height: 10px;
	}

	@keyframes pulse {
		0%, 100% {
			opacity: 1;
		}
		50% {
			opacity: 0.5;
		}
	}
</style>
