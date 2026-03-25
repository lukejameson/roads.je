<script lang="ts">
	interface Props {
		active: boolean;
		selectedCount: number;
		onToggle: () => void;
	}

	let { active, selectedCount, onToggle }: Props = $props();
</script>

<button
	class="selection-toggle"
	class:active
	onclick={onToggle}
	title={active ? 'Exit selection mode' : 'Select closures for social post'}
>
	{#if active}
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
			<path d="M15 5L5 15M5 5l10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
		</svg>
	{:else}
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
			<rect x="3" y="3" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5" fill="none"/>
			<rect x="12" y="3" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5" fill="none"/>
			<rect x="3" y="12" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5" fill="none"/>
			<path d="M14 13l1.5 1.5L18 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
	{/if}

	{#if selectedCount > 0}
		<span class="badge">{selectedCount}</span>
	{/if}
</button>

<style>
	.selection-toggle {
		position: relative;
		width: 48px;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-bg);
		border: 2px solid var(--color-border);
		border-radius: 50%;
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.2s ease;
		box-shadow: var(--shadow-md);
	}

	.selection-toggle:hover {
		background: var(--color-bg-secondary);
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.selection-toggle.active {
		background: var(--color-primary);
		border-color: var(--color-primary);
		color: white;
	}

	.badge {
		position: absolute;
		top: -4px;
		right: -4px;
		min-width: 20px;
		height: 20px;
		padding: 0 6px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-danger);
		color: white;
		font-size: 0.75rem;
		font-weight: 600;
		border-radius: 10px;
	}
</style>
