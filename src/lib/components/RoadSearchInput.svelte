<script lang="ts">
	import { searchRoads, type RoadData } from '$lib/offline/completeRoadCache';
	import { checkOnline } from '$lib/offline';

	interface Props {
		onselect?: (road: RoadData) => void;
		placeholder?: string;
	}

	let { onselect, placeholder = 'Search roads...' }: Props = $props();

	let query = $state('');
	let results = $state<RoadData[]>([]);
	let showResults = $state(false);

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

	async function handleInput() {
		if (query.length < 2) {
			results = [];
			showResults = false;
			return;
		}

		try {
			if (checkOnline()) {
				// Try API first when online
				const response = await fetch(
					`/api/roads-data/search/roads?q=${encodeURIComponent(query)}&limit=15`
				);

				if (response.ok) {
					const data = await response.json();
					results = data.roads || [];
					showResults = results.length > 0;
					return;
				}
			}

			// Fallback to local cache (when offline or API failed)
			results = await searchRoads(query, 15);
			showResults = results.length > 0;
		} catch (error) {
			// API failed, use local cache
			console.warn('API search failed, using local cache:', error);
			results = await searchRoads(query, 15);
			showResults = results.length > 0;
		}
	}

	function selectRoad(road: RoadData) {
		query = road.road;
		results = [];
		showResults = false;
		onselect?.(road);
	}

	function handleBlur() {
		// Delay to allow click on dropdown item
		setTimeout(() => {
			showResults = false;
		}, 200);
	}
</script>

<div class="road-search-input">
	<input
		type="text"
		bind:value={query}
		oninput={handleInput}
		onfocus={() => {
			if (results.length > 0) showResults = true;
		}}
		onblur={handleBlur}
		{placeholder}
		class="search-input"
	/>

	{#if showResults && results.length > 0}
		<div class="dropdown">
			{#each results as road}
				<button type="button" class="dropdown-item" onclick={() => selectRoad(road)}>
					<svg class="road-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
					<div class="road-info">
						<span class="road-name">{toTitleCase(road.road)}</span>
						<span class="road-parish">{toTitleCase(road.parish)}</span>
					</div>
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.road-search-input {
		position: relative;
		width: 100%;
	}

	.search-input {
		width: 100%;
		padding: 0.75rem 1rem;
		border: 1px solid #d1d5db;
		border-radius: 6px;
		font-size: 1rem;
		transition: border-color 0.2s;
	}

	.search-input:focus {
		outline: none;
		border-color: #667eea;
		box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
	}

	.dropdown {
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		margin-top: 0.25rem;
		background: white;
		border: 1px solid #d1d5db;
		border-radius: 6px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
		max-height: 300px;
		overflow-y: auto;
		z-index: 1000;
	}

	.dropdown-item {
		width: 100%;
		padding: 0.75rem 1rem;
		border: none;
		background: transparent;
		text-align: left;
		cursor: pointer;
		transition: background-color 0.2s;
	}

	.dropdown-item:hover {
		background: #f3f4f6;
	}

	.dropdown-item:active {
		background: #e5e7eb;
	}

	.road-info {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.road-name {
		font-weight: 600;
		color: #333;
	}

	.road-parish {
		font-size: 0.85rem;
		color: #666;
	}
</style>
