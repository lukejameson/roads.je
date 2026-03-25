<script lang="ts">
	/**
	 * Stat card component for displaying dashboard statistics
	 *
	 * Shows an icon, value, and label in a card format.
	 * Mobile-first design with consistent styling.
	 */

	interface Props {
		/** The statistical value to display (number or string) */
		value: number | string;
		/** The label describing the statistic */
		label: string;
		/** Optional icon SVG content */
		icon?: import('svelte').Snippet;
		/** Icon background color (CSS value) */
		iconBg?: string;
		/** Icon color (CSS value) */
		iconColor?: string;
	}

	let { value, label, icon, iconBg = '#dbeafe', iconColor = '#2563eb' }: Props = $props();
</script>

<div class="stat-card">
	{#if icon}
		<div class="stat-icon" style="background: {iconBg}; color: {iconColor};">
			{@render icon()}
		</div>
	{/if}
	<div class="stat-content">
		<div class="stat-value">{value}</div>
		<div class="stat-label">{label}</div>
	</div>
</div>

<style>
	.stat-card {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1.5rem;
		background: white;
		border: 1px solid var(--border-color);
		border-radius: 0.75rem;
		transition: all 0.2s;
	}

	.stat-card:hover {
		border-color: var(--border-hover);
		box-shadow: var(--shadow-sm);
	}

	.stat-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 48px;
		height: 48px;
		border-radius: 0.75rem;
		flex-shrink: 0;
	}

	.stat-content {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.stat-value {
		font-size: 1.875rem;
		font-weight: 700;
		color: var(--text-primary);
		line-height: 1;
	}

	.stat-label {
		font-size: 0.875rem;
		color: var(--text-secondary);
		font-weight: 500;
	}

	@media (max-width: 767px) {
		.stat-card {
			padding: 1rem;
		}

		.stat-icon {
			width: 40px;
			height: 40px;
		}

		.stat-value {
			font-size: 1.5rem;
		}

		.stat-label {
			font-size: 0.8125rem;
		}
	}
</style>
