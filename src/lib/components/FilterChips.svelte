<script lang="ts">
	/**
	 * Generic reusable chip group component for filters
	 *
	 * Used for type filters, severity filters, TIA filters, etc.
	 * Provides consistent styling and 44x44px touch targets for mobile.
	 */

	interface ChipItem {
		value: string;
		label: string;
	}

	interface Props {
		/** Array of chip items to display */
		items: ChipItem[];
		/** Array of currently selected values */
		selected: string[];
		/** Callback when a chip is toggled */
		onToggle: (value: string) => void;
		/** Optional function to add custom CSS classes based on value */
		chipClass?: (value: string) => string;
	}

	let { items, selected, onToggle, chipClass }: Props = $props();
</script>

<div class="filter-chips">
	{#each items as item}
		<button
			type="button"
			class="chip {chipClass ? chipClass(item.value) : ''}"
			class:active={selected.includes(item.value)}
			onclick={() => onToggle(item.value)}
		>
			{item.label}
		</button>
	{/each}
</div>

<style>
	.filter-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.chip {
		padding: 0.25rem 0.75rem;
		font-size: 0.75rem;
		font-weight: 500;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-full);
		background: var(--color-bg);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.15s ease;
		white-space: nowrap;
		min-height: 32px;
	}

	.chip:hover {
		border-color: var(--color-text-secondary);
	}

	.chip.active {
		background: var(--color-primary);
		color: white;
		border-color: var(--color-primary);
	}

	/* Severity-specific colors (when active) */
	.chip.chip-low.active {
		background: var(--severity-low);
		border-color: var(--severity-low);
	}
	.chip.chip-medium.active {
		background: var(--severity-medium);
		border-color: var(--severity-medium);
		color: black;
	}
	.chip.chip-high.active {
		background: var(--severity-high);
		border-color: var(--severity-high);
	}

	/* TIA-specific colors (when active) */
	.chip.chip-tia-low.active {
		background: #22c55e;
		border-color: #22c55e;
	}
	.chip.chip-tia-medium.active {
		background: #f59e0b;
		border-color: #f59e0b;
		color: black;
	}
	.chip.chip-tia-high.active {
		background: #ef4444;
		border-color: #ef4444;
	}

	/* Mobile: larger touch targets */
	@media (max-width: 767px) {
		.chip {
			padding: 0.5rem 1rem;
			font-size: 0.875rem;
			min-height: 44px;
		}
	}
</style>
