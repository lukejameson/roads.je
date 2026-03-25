<script lang="ts">
	/**
	 * Bulk action bar component for managing multiple selected items
	 *
	 * Displays selection count, action dropdown, and buttons.
	 * Mobile-optimized with stacking layout on small screens.
	 */

	interface ActionOption {
		value: string;
		label: string;
		danger?: boolean;
	}

	interface Props {
		/** Number of items selected */
		selectedCount: number;
		/** Array of action options for the dropdown */
		actions: ActionOption[];
		/** Currently selected action value */
		selectedAction: string;
		/** Callback when action dropdown changes */
		onActionChange: (action: string) => void;
		/** Callback when "Apply" button is clicked */
		onApply: () => void;
		/** Callback when "Clear selection" is clicked */
		onClearSelection: () => void;
		/** Whether bulk operation is in progress */
		loading?: boolean;
	}

	let {
		selectedCount,
		actions,
		selectedAction,
		onActionChange,
		onApply,
		onClearSelection,
		loading = false
	}: Props = $props();
</script>

<div class="bulk-actions-bar">
	<span class="bulk-selected">{selectedCount} selected</span>
	<select
		class="bulk-select"
		value={selectedAction}
		onchange={(e) => onActionChange(e.currentTarget.value)}
	>
		<option value="">Select action...</option>
		{#each actions as action}
			<option value={action.value}>{action.label}</option>
		{/each}
	</select>
	<div class="bulk-buttons">
		<button
			type="button"
			class="btn-apply"
			disabled={!selectedAction || loading}
			onclick={onApply}
		>
			{loading ? 'Applying...' : 'Apply'}
		</button>
		<button
			type="button"
			class="btn-clear"
			onclick={onClearSelection}
			disabled={loading}
		>
			Clear selection
		</button>
	</div>
</div>

<style>
	.bulk-actions-bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1rem;
		background: var(--bg-secondary, #f9fafb);
		border: 1px solid var(--border-color);
		border-radius: 0.5rem;
		margin-bottom: 1rem;
	}

	.bulk-selected {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text-primary);
		white-space: nowrap;
	}

	.bulk-select {
		flex: 1;
		max-width: 250px;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--border-color);
		border-radius: 0.375rem;
		font-size: 0.875rem;
		background: white;
		color: var(--text-primary);
		cursor: pointer;
		min-height: 40px;
	}

	.bulk-select:focus {
		outline: none;
		border-color: var(--primary-color);
		box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
	}

	.bulk-buttons {
		display: flex;
		gap: 0.5rem;
		margin-left: auto;
	}

	.btn-apply,
	.btn-clear {
		padding: 0.5rem 1rem;
		border: none;
		border-radius: 0.375rem;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.2s;
		white-space: nowrap;
		min-height: 40px;
	}

	.btn-apply {
		background: var(--primary-color, #3b82f6);
		color: white;
	}

	.btn-apply:hover:not(:disabled) {
		background: #2563eb;
	}

	.btn-apply:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-clear {
		background: white;
		color: var(--text-secondary);
		border: 1px solid var(--border-color);
	}

	.btn-clear:hover:not(:disabled) {
		background: var(--bg-hover, #f3f4f6);
		border-color: var(--border-hover, #d1d5db);
	}

	.btn-clear:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	/* Mobile responsive */
	@media (max-width: 767px) {
		.bulk-actions-bar {
			flex-wrap: wrap;
			gap: 0.75rem;
		}

		.bulk-selected {
			flex: 1 1 100%;
		}

		.bulk-select {
			flex: 1 1 auto;
			max-width: none;
		}

		.bulk-buttons {
			flex: 1 1 100%;
			margin-left: 0;
		}

		.btn-apply,
		.btn-clear {
			flex: 1;
			min-height: 44px;
		}
	}
</style>
