<script lang="ts">
	import { untrack } from 'svelte';
	import DateTimePicker from './DateTimePicker.svelte';

	interface Props {
		dateFrom: string | null;
		dateTo: string | null;
		onApply: (from: string | null, to: string | null) => void;
		onClear: () => void;
	}

	let { dateFrom, dateTo, onApply, onClear }: Props = $props();

	// Local state for date inputs (allows editing before applying)
	let localDateFrom = $state<string | null>(null);
	let localDateTo = $state<string | null>(null);

	// Track which preset mode is active
	let dateRangeMode = $state<'today' | '7days' | '30days' | 'custom' | null>(null);

	// Warning message for date range limit
	let dateRangeWarning = $state<string | null>(null);

	// Max date range in days (ArcGIS API has 2000 data point limit)
	const MAX_DATE_RANGE_DAYS = 30;

	// Get today's date in YYYY-MM-DD format
	const today = new Date().toISOString().split('T')[0];

	// Calculate max date for the "To" picker (30 days from "From" date)
	let maxToDate = $derived<string | undefined>(
		localDateFrom
			? (() => {
					const fromDate = new Date(localDateFrom);
					const maxDate = new Date(fromDate);
					maxDate.setDate(fromDate.getDate() + MAX_DATE_RANGE_DAYS);
					return maxDate.toISOString().split('T')[0];
				})()
			: undefined
	);

	// Calculate min date for the "To" picker (either today or the "From" date, whichever is later)
	let minToDate = $derived<string | undefined>(
		localDateFrom
			? (localDateFrom > today ? localDateFrom : today)
			: today
	);

	// Detect if dates have been changed locally but not yet applied
	let datesChanged = $derived(
		localDateFrom !== dateFrom || localDateTo !== dateTo
	);

	// Validate date range
	function validateDateRange(from: string | null, to: string | null): boolean {
		if (!from || !to) {
			dateRangeWarning = null;
			return true;
		}

		const fromDate = new Date(from);
		const toDate = new Date(to);
		const daysDiff = Math.ceil((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24));

		if (daysDiff > MAX_DATE_RANGE_DAYS) {
			dateRangeWarning = `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days (ArcGIS data limit)`;
			return false;
		}

		dateRangeWarning = null;
		return true;
	}

	// Sync local state when props change
	$effect(() => {
		localDateFrom = dateFrom;
		localDateTo = dateTo;

		// Sync dateRangeMode based on filter values
		// Use untrack() to prevent infinite loops when dateRangeMode is tracked elsewhere
		untrack(() => {
			if (!dateFrom && !dateTo) {
				dateRangeMode = null;
			} else {
				const today = new Date().toISOString().split('T')[0];
				const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
				const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

				if (dateFrom === today && dateTo === today) {
					dateRangeMode = 'today';
				} else if (dateFrom === today && dateTo === sevenDaysFromNow) {
					dateRangeMode = '7days';
				} else if (dateFrom === today && dateTo === thirtyDaysFromNow) {
					dateRangeMode = '30days';
				} else {
					dateRangeMode = 'custom';
				}
			}
		});
	});

	/**
	 * Handle date changes from the picker
	 */
	function handleFromDateChange(value: string) {
		localDateFrom = value;
		// Auto-adjust "to" date if it's before the new "from" date
		if (value && localDateTo && value > localDateTo) {
			localDateTo = value;
		}
	}

	function handleToDateChange(value: string) {
		localDateTo = value;
		// Auto-adjust "from" date if it's after the new "to" date
		if (value && localDateFrom && value < localDateFrom) {
			localDateFrom = value;
		}
	}

	/**
	 * Apply the current date filter
	 */
	function applyDateFilter() {
		if (!validateDateRange(localDateFrom, localDateTo)) {
			return;
		}
		onApply(localDateFrom, localDateTo);
	}

	/**
	 * Clear all dates
	 */
	function clearDates() {
		localDateFrom = null;
		localDateTo = null;
		dateRangeMode = null;
		onClear();
	}

	/**
	 * Set filter to "today only"
	 */
	function setToday() {
		const today = new Date().toISOString().split('T')[0];
		localDateFrom = today;
		localDateTo = today;
		dateRangeMode = 'today';
		onApply(localDateFrom, localDateTo);
	}

	/**
	 * Set filter to "next 7 days" (today + 7 days)
	 */
	function set7Days() {
		const today = new Date();
		const sevenDays = new Date(today);
		sevenDays.setDate(today.getDate() + 7);

		localDateFrom = today.toISOString().split('T')[0];
		localDateTo = sevenDays.toISOString().split('T')[0];
		dateRangeMode = '7days';
		onApply(localDateFrom, localDateTo);
	}

	/**
	 * Set filter to "next 30 days" (today + 30 days)
	 */
	function set30Days() {
		const today = new Date();
		const thirtyDays = new Date(today);
		thirtyDays.setDate(today.getDate() + 30);

		localDateFrom = today.toISOString().split('T')[0];
		localDateTo = thirtyDays.toISOString().split('T')[0];
		dateRangeMode = '30days';
		onApply(localDateFrom, localDateTo);
	}

	/**
	 * Switch to custom mode (shows date inputs)
	 */
	function setCustomMode() {
		dateRangeMode = 'custom';
	}
</script>

<div class="date-range-filter">
	<h4>Date Range</h4>

	<div class="date-range-buttons">
		<button
			type="button"
			class="date-range-btn"
			class:active={dateRangeMode === 'today'}
			onclick={setToday}
		>
			Today
		</button>
		<button
			type="button"
			class="date-range-btn"
			class:active={dateRangeMode === '7days'}
			onclick={set7Days}
		>
			+7 Days
		</button>
		<button
			type="button"
			class="date-range-btn"
			class:active={dateRangeMode === '30days'}
			onclick={set30Days}
		>
			+30 Days
		</button>
		<button
			type="button"
			class="date-range-btn"
			class:active={dateRangeMode === 'custom'}
			onclick={setCustomMode}
		>
			Custom
		</button>
	</div>

	{#if dateRangeMode === 'custom'}
		<div class="date-inputs">
			<DateTimePicker
				value={localDateFrom || ''}
				onChange={handleFromDateChange}
				label="From"
				placeholder="YYYY-MM-DD"
				minDate={today}
			/>
			<DateTimePicker
				value={localDateTo || ''}
				onChange={handleToDateChange}
				label="To"
				placeholder="YYYY-MM-DD"
				minDate={minToDate}
				maxDate={maxToDate}
			/>
			<button type="button" class="go-btn" class:changed={datesChanged} onclick={applyDateFilter}>
				Go
			</button>
		</div>

		{#if dateRangeWarning}
			<div class="date-range-warning">
				<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
					<circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/>
					<path d="M8 4v5M8 11h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
				</svg>
				<span>{dateRangeWarning}</span>
			</div>
		{/if}
	{/if}

</div>

<style>
	.date-range-filter {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	h4 {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.date-range-buttons {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.5rem;
	}

	.date-range-btn {
		padding: 0.5rem 0.25rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
		background: var(--color-bg-secondary);
		color: var(--color-text);
		font-size: 0.75rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.15s ease;
		white-space: nowrap;
	}

	.date-range-btn:hover {
		background: var(--color-bg-hover);
		border-color: var(--color-primary);
	}

	.date-range-btn.active {
		background: var(--color-primary);
		color: white;
		border-color: var(--color-primary);
		font-weight: 600;
	}

	.date-inputs {
		display: flex;
		gap: 0.5rem;
		align-items: flex-end;
	}

	.date-range-warning {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem;
		background: rgba(239, 68, 68, 0.1);
		border: 1px solid rgba(239, 68, 68, 0.3);
		border-radius: var(--radius-md);
		color: #dc2626;
		font-size: 0.75rem;
	}

	.date-range-warning svg {
		flex-shrink: 0;
	}

	@media (max-width: 767px) {
		.date-inputs {
			flex-direction: column;
			gap: 0.75rem;
			align-items: stretch;
		}

		.date-range-buttons {
			grid-template-columns: repeat(2, 1fr);
		}

		.date-range-btn {
			padding: 0.625rem 0.5rem;
			font-size: 0.875rem;
			min-height: 44px;
		}
	}

	.go-btn {
		padding: 0.375rem 0.75rem;
		font-size: 0.8125rem;
		font-weight: 500;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.15s ease;
		align-self: flex-end;
		margin-bottom: 0;
	}

	.go-btn:hover {
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.go-btn.changed {
		background: var(--color-primary);
		border-color: var(--color-primary);
		color: white;
	}

	.go-btn.changed:hover {
		background: var(--color-primary-dark, #1d4ed8);
		border-color: var(--color-primary-dark, #1d4ed8);
	}

</style>
