<script lang="ts">
	import type { MapFilters, ClosureType, Severity, TIALevel } from '$lib/types';
	import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS, TIA_LABELS } from '$lib/types';
	import { trackEvent } from '$lib/utils/analytics';
	import DateRangeFilter from './DateRangeFilter.svelte';
	import FilterChips from './FilterChips.svelte';
	import SearchInput from './SearchInput.svelte';

	interface GeocodeResult {
		center: [number, number];
		placeName: string;
		shortName: string;
		relevance: number;
		placeType: string;
	}

	interface Props {
		filters: MapFilters;
		onChange: (filters: MapFilters) => void;
		onDateSearch: (dateFrom: string | null, dateTo: string | null) => void;
		onLocationSelect?: (center: [number, number], placeType: string) => void;
		onSearchClear?: () => void;
		collapsed?: boolean;
	}

	let { filters, onChange, onDateSearch, onLocationSelect, onSearchClear, collapsed = false }: Props = $props();

	// Initialize with prop value to avoid flash
	let isCollapsed = $state(collapsed);

	// Track advanced filters collapsed state (collapsed by default)
	let advancedCollapsed = $state(true);

	// Toggle for whether search should filter closures (default: off, just pans map)
	let filterByLocation = $state(false);

	// Sync collapsed prop changes to local state
	$effect(() => {
		isCollapsed = collapsed;
	});

	// Count active (non-default) filters
	let activeFilterCount = $derived.by(() => {
		let count = 0;

		// Search query
		if (filters.searchQuery && filters.searchQuery.trim().length > 0) count++;

		// Date filters
		if (filters.dateFrom || filters.dateTo) count++;

		// Time status (default is show finished/upcoming)
		if (!filters.showTimeInactive) count++;

		// Types (default is all 6)
		if (filters.types.length < 6) count++;

		// Severities (default is all 3)
		if (filters.severities.length < 3) count++;

		// TIA levels (default is all 3)
		if (filters.tiaLevels.length < 3) count++;

		return count;
	});

	function toggleCollapsed() {
		isCollapsed = !isCollapsed;
	}

	function toggleAdvancedFilters() {
		advancedCollapsed = !advancedCollapsed;
	}

	// Auto-close filter panel on mobile after an action that changes map data
	function autoCloseOnMobile() {
		if (typeof window !== 'undefined' && window.innerWidth <= 768) {
			isCollapsed = true;
		}
	}


	const allTypes: ClosureType[] = ['accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other'];
	const allSeverities: Severity[] = ['low', 'medium', 'high'];

	function toggleType(type: ClosureType) {
		const newTypes = filters.types.includes(type)
			? filters.types.filter(t => t !== type)
			: [...filters.types, type];
		onChange({ ...filters, types: newTypes });
		trackEvent('filter-type-toggled', { type, enabled: !filters.types.includes(type) });
		autoCloseOnMobile();
	}

	function toggleSeverity(severity: Severity) {
		const newSeverities = filters.severities.includes(severity)
			? filters.severities.filter(s => s !== severity)
			: [...filters.severities, severity];
		onChange({ ...filters, severities: newSeverities });
		trackEvent('filter-severity-toggled', { severity, enabled: !filters.severities.includes(severity) });
		autoCloseOnMobile();
	}

	function toggleShowTimeInactive() {
		onChange({ ...filters, showTimeInactive: !filters.showTimeInactive });
		trackEvent('filter-time-toggled', { enabled: !filters.showTimeInactive });
		autoCloseOnMobile();
	}

	const allTiaLevels: TIALevel[] = ['Low', 'Medium', 'High'];

	function toggleTia(tia: TIALevel) {
		const newTiaLevels = filters.tiaLevels.includes(tia)
			? filters.tiaLevels.filter(t => t !== tia)
			: [...filters.tiaLevels, tia];
		onChange({ ...filters, tiaLevels: newTiaLevels });
		trackEvent('filter-tia-toggled', { tia, enabled: !filters.tiaLevels.includes(tia) });
		autoCloseOnMobile();
	}

	// Search handling - delegates to SearchInput component
	function handleSearch(query: string) {
		// Only update search query filter if filterByLocation is enabled
		if (filterByLocation) {
			onChange({ ...filters, searchQuery: query });
			if (query.length > 2) {
				trackEvent('filter-search', { query });
			}
		} else {
			// Clear search query if filtering is disabled
			if (filters.searchQuery) {
				onChange({ ...filters, searchQuery: '' });
			}
		}
	}

	function handleLocationSelect(location: GeocodeResult) {
		// Pan map to location
		if (onLocationSelect) {
			onLocationSelect(location.center, location.placeType);
		}

		// Only update search query filter if filterByLocation is enabled
		if (filterByLocation) {
			onChange({ ...filters, searchQuery: location.shortName });
		} else {
			// Clear search query so it doesn't filter
			onChange({ ...filters, searchQuery: '' });
		}

		trackEvent('location-selected', {
			name: location.shortName,
			type: location.placeType,
			filtering: filterByLocation
		});
		autoCloseOnMobile();
	}

	function toggleFilterByLocation() {
		filterByLocation = !filterByLocation;
		// Clear search query when disabling filtering
		if (!filterByLocation && filters.searchQuery) {
			onChange({ ...filters, searchQuery: '' });
		}
		trackEvent('filter-by-location-toggled', { enabled: filterByLocation });
	}

	// Date handling - delegates to DateRangeFilter component
	function handleDateApply(from: string | null, to: string | null) {
		// Auto-enable showTimeInactive if date range includes future dates
		const today = new Date().toISOString().split('T')[0];
		const hasFutureDates = (from && from > today) || (to && to > today);

		if (hasFutureDates && !filters.showTimeInactive) {
			onChange({ ...filters, showTimeInactive: true });
			// Expand advanced filters to show the auto-enabled option
			advancedCollapsed = false;
		}

		onDateSearch(from, to);
		trackEvent('filter-date-applied');
		autoCloseOnMobile();
	}

	function handleDateClear() {
		onDateSearch(null, null);
		trackEvent('filter-date-cleared');
		autoCloseOnMobile();
	}
</script>

<div class="filter-panel" class:collapsed={isCollapsed}>
	<button class="toggle-btn" onclick={toggleCollapsed}>
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
			<path d="M3 5h14M3 10h10M3 15h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
		</svg>
		<span>Filters{#if activeFilterCount > 0} ({activeFilterCount}){/if}</span>
		<svg class="chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" class:rotated={!isCollapsed}>
			<path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
	</button>

	{#if !isCollapsed}
		<div class="filter-content">
			<div class="filter-section">
				<SearchInput
					value={filters.searchQuery}
					onSearch={handleSearch}
					placeholder="Search by location..."
					onLocationSelect={handleLocationSelect}
					{onSearchClear}
				/>
				<label class="filter-toggle-label">
					<input
						type="checkbox"
						checked={filterByLocation}
						onchange={toggleFilterByLocation}
						class="filter-checkbox"
					/>
					<span class="filter-toggle-text">
						Filter closures by location
						<span class="help-text-inline">When off, search only pans the map</span>
					</span>
				</label>
			</div>

			<div class="filter-section">
				<DateRangeFilter
					dateFrom={filters.dateFrom}
					dateTo={filters.dateTo}
					onApply={handleDateApply}
					onClear={handleDateClear}
				/>
			</div>

			<div class="filter-section">
				<button class="advanced-toggle" onclick={toggleAdvancedFilters}>
					<span>Advanced Filters</span>
					<svg class="chevron-small" width="12" height="12" viewBox="0 0 16 16" fill="none" class:rotated={!advancedCollapsed}>
						<path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
				</button>
			</div>

			{#if !advancedCollapsed}
				<div class="advanced-filters">
					<div class="filter-section">
						<label class="checkbox-label">
							<input type="checkbox" checked={filters.showTimeInactive} onchange={toggleShowTimeInactive} />
							<span>Show past/future closures</span>
						</label>
					</div>

					<div class="filter-group">
						<div class="filter-group-header">Official Closure Filters</div>
						<div class="filter-section">
							<h4>Traffic Impact</h4>
							<FilterChips
								items={allTiaLevels.map(t => ({ value: t, label: TIA_LABELS[t] }))}
								selected={filters.tiaLevels}
								onToggle={(value) => toggleTia(value as TIALevel)}
								chipClass={(value) => `chip-tia-${value.toLowerCase()}`}
							/>
						</div>
					</div>

					<div class="filter-group">
						<div class="filter-group-header">User Report Filters</div>
						<div class="filter-section">
							<h4>Type</h4>
							<FilterChips
								items={allTypes.map(t => ({ value: t, label: CLOSURE_TYPE_LABELS[t] }))}
								selected={filters.types}
								onToggle={(value) => toggleType(value as ClosureType)}
							/>
						</div>

						<div class="filter-section">
							<h4>Severity</h4>
							<FilterChips
								items={allSeverities.map(s => ({ value: s, label: SEVERITY_LABELS[s] }))}
								selected={filters.severities}
								onToggle={(value) => toggleSeverity(value as Severity)}
								chipClass={(value) => `chip-${value}`}
							/>
						</div>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.filter-panel {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-md);
		max-width: 320px; /* Constrain width on desktop */
	}

	.toggle-btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		padding: 0.625rem 0.875rem;
		background: none;
		border: none;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text);
		cursor: pointer;
	}

	.toggle-btn:hover {
		background: var(--color-bg-secondary);
	}

	/* When collapsed, round all corners on hover */
	.filter-panel.collapsed .toggle-btn:hover {
		border-radius: var(--radius-lg);
	}

	/* When expanded, only round top corners on hover */
	.filter-panel:not(.collapsed) .toggle-btn:hover {
		border-radius: var(--radius-lg) var(--radius-lg) 0 0;
	}

	.chevron {
		margin-left: auto;
		transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
	}

	.chevron.rotated {
		transform: rotate(180deg);
	}

	.toggle-btn:hover .chevron:not(.rotated) {
		transform: translateY(2px);
	}

	.toggle-btn:hover .chevron.rotated {
		transform: rotate(180deg) translateY(-2px);
	}

	.filter-content {
		padding: 0 0.875rem 0.875rem;
		max-height: calc(100vh - var(--header-height, 53px) - 12rem);
		max-height: calc(100dvh - var(--header-height, 53px) - 12rem);
		overflow-y: auto;
		overflow-x: visible; /* Allow search dropdown to overflow */
	}

	/* Scrollbar styling for desktop */
	.filter-content::-webkit-scrollbar {
		width: 8px;
	}

	.filter-content::-webkit-scrollbar-track {
		background: var(--color-bg-secondary);
		border-radius: var(--radius-sm);
	}

	.filter-content::-webkit-scrollbar-thumb {
		background: var(--color-border);
		border-radius: var(--radius-sm);
	}

	.filter-content::-webkit-scrollbar-thumb:hover {
		background: var(--color-text-muted);
	}

	/* Firefox scrollbar styling */
	@supports (scrollbar-width: thin) {
		.filter-content {
			scrollbar-width: thin;
			scrollbar-color: var(--color-border) var(--color-bg-secondary);
		}
	}

	.filter-section {
		padding: 0.625rem 0;
		border-top: 1px solid var(--color-border);
		position: relative; /* Ensure search dropdown can overflow properly */
	}

	.filter-section:first-child {
		border-top: none;
	}

	.filter-section h4 {
		margin: 0 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.filter-group {
		margin-top: 0.5rem;
		padding: 0.625rem;
		background: var(--color-bg-secondary, #f8f9fa);
		border-radius: var(--radius-md);
	}

	.filter-group .filter-section {
		border-top: none;
		padding-top: 0.5rem;
		padding-bottom: 0.5rem;
	}

	.filter-group .filter-section:first-of-type {
		padding-top: 0;
	}

	.filter-group .filter-section:last-of-type {
		padding-bottom: 0;
	}

	.filter-group-header {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--color-text);
		margin-bottom: 0.5rem;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid var(--color-border);
	}


	.checkbox-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.25rem 0;
		font-size: 0.875rem;
		cursor: pointer;
	}

	.checkbox-label input {
		accent-color: var(--color-primary);
	}

	.filter-toggle-label {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		margin-top: 0.75rem;
		padding: 0.5rem 0.75rem;
		background: var(--color-bg-secondary, #f8f9fa);
		border-radius: var(--radius-md);
		font-size: 0.8125rem;
		cursor: pointer;
		transition: background 0.15s ease;
	}

	.filter-toggle-label:hover {
		background: var(--color-bg-hover, #e9ecef);
	}

	.filter-checkbox {
		margin-top: 0.125rem;
		accent-color: var(--color-primary);
		cursor: pointer;
	}

	.filter-toggle-text {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-weight: 500;
		color: var(--color-text);
	}

	.help-text-inline {
		font-size: 0.7rem;
		font-weight: 400;
		color: var(--color-text-secondary);
		line-height: 1.3;
	}

	.advanced-toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		padding: 0.5rem 0.75rem;
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		color: var(--color-text);
		font-size: 0.8125rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.advanced-toggle:hover {
		background: var(--color-bg-hover);
		border-color: var(--color-primary);
	}

	.chevron-small {
		transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
		color: var(--color-text-secondary);
	}

	.chevron-small.rotated {
		transform: rotate(180deg);
	}

	.advanced-filters {
		display: flex;
		flex-direction: column;
	}


	@media (max-width: 768px) {
		.filter-panel {
			position: fixed;
			bottom: 0;
			left: 0;
			right: 0;
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
			max-width: none; /* Remove desktop width constraint on mobile */
			max-height: 70vh;
			overflow-y: auto;
			z-index: 350; /* Higher than FAB buttons (300) so filter is accessible */
			box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.15);
			padding: 0 1rem; /* Add side padding to entire panel */
			/* iOS PWA safe area - accounts for home indicator */
			padding-bottom: env(safe-area-inset-bottom, 0);
		}

		.filter-panel.collapsed {
			max-height: none;
			/* Ensure collapsed state also respects safe area */
			padding-bottom: env(safe-area-inset-bottom, 0);
		}

		.toggle-btn {
			padding: 1rem 0; /* Remove side padding since panel has it */
			font-size: 1rem;
			min-height: 56px;
			background: var(--color-bg);
		}

		.toggle-btn svg:first-child {
			width: 24px;
			height: 24px;
		}

		.chevron {
			width: 20px;
			height: 20px;
		}

		/* Better spacing for filter sections */
		.filter-content {
			padding: 0 0 1.5rem; /* Remove side padding since panel has it */
			max-height: none; /* Let panel-level max-height control it on mobile */
		}

		.filter-section {
			padding: 1rem 0;
		}

		/* Larger checkboxes */
		.checkbox-label {
			padding: 0.5rem 0;
			font-size: 1rem;
		}

		.checkbox-label input {
			width: 20px;
			height: 20px;
		}

		/* Filter groups on mobile */
		.filter-group {
			margin: 0.75rem 0;
			padding: 1rem;
		}

		.filter-group-header {
			font-size: 0.9375rem;
		}

		.advanced-toggle {
			padding: 0.75rem 1rem;
			font-size: 1rem;
			min-height: 44px;
		}

		.chevron-small {
			width: 16px;
			height: 16px;
		}
	}
</style>
