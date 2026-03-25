<script lang="ts">
	import { searchPostcodes, type PostcodeData } from '$lib/offline/completeRoadCache';
	import { checkOnline } from '$lib/offline';

	interface Props {
		onselect?: (postcode: PostcodeData) => void;
		placeholder?: string;
	}

	let { onselect, placeholder = 'Search postcodes...' }: Props = $props();

	let query = $state('');
	let results = $state<PostcodeData[]>([]);
	let showResults = $state(false);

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
					`/api/roads-data/search/postcodes?q=${encodeURIComponent(query)}&limit=15`
				);

				if (response.ok) {
					const data = await response.json();
					results = data.postcodes || [];
					showResults = results.length > 0;
					return;
				}
			}

			// Fallback to local cache (when offline or API failed)
			results = await searchPostcodes(query, 15);
			showResults = results.length > 0;
		} catch (error) {
			// API failed, use local cache
			console.warn('API search failed, using local cache:', error);
			results = await searchPostcodes(query, 15);
			showResults = results.length > 0;
		}
	}

	function selectPostcode(postcode: PostcodeData) {
		query = postcode.postcode;
		results = [];
		showResults = false;
		onselect?.(postcode);
	}

	function handleBlur() {
		// Delay to allow click on dropdown item
		setTimeout(() => {
			showResults = false;
		}, 200);
	}
</script>

<div class="postcode-search-input">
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
			{#each results as postcode}
				<button
					type="button"
					class="dropdown-item"
					onclick={() => selectPostcode(postcode)}
				>
					<svg class="postcode-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
						<rect x="1" y="3" width="14" height="10" rx="1" stroke="currentColor" stroke-width="1.2"/>
						<path d="M1 4l7 5 7-5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					<div class="postcode-info">
						<span class="postcode-code">{postcode.postcode}</span>
						<span class="postcode-coords">
							{postcode.lat.toFixed(4)}, {postcode.lng.toFixed(4)}
						</span>
					</div>
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.postcode-search-input {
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
		display: flex;
		gap: 0.625rem;
		align-items: center;
		transition: background-color 0.2s;
	}

	.dropdown-item:hover {
		background: #f3f4f6;
	}

	.dropdown-item:active {
		background: #e5e7eb;
	}

	.postcode-icon {
		flex-shrink: 0;
		color: #10b981;
		margin-top: 0.125rem;
	}

	.postcode-info {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex: 1;
		gap: 0.5rem;
	}

	.postcode-code {
		font-family: 'Courier New', Courier, monospace;
		font-weight: 600;
		color: #333;
	}

	.postcode-coords {
		font-size: 0.85rem;
		color: #666;
		font-family: monospace;
	}
</style>
