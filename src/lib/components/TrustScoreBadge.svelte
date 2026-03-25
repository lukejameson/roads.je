<script lang="ts">
	interface Props {
		score: number;
	}

	let { score }: Props = $props();

	function getScoreLevel(s: number): 'low' | 'medium' | 'high' {
		if (s < 3) return 'low';
		if (s < 7) return 'medium';
		return 'high';
	}

	let level = $derived(getScoreLevel(score));
</script>

<span class="trust-badge trust-{level}" title="Trust score: {score}">
	{#if level === 'high'}
		<svg width="12" height="12" viewBox="0 0 12 12" fill="none">
			<path d="M6 1L7.5 4.5L11 5L8.5 7.5L9 11L6 9.5L3 11L3.5 7.5L1 5L4.5 4.5L6 1Z" fill="currentColor"/>
		</svg>
	{/if}
	{score}
</span>

<style>
	.trust-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.125rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 600;
		border-radius: var(--radius-full);
	}

	.trust-low {
		background: rgba(239, 68, 68, 0.1);
		color: var(--color-danger);
	}

	.trust-medium {
		background: rgba(245, 158, 11, 0.1);
		color: var(--color-warning);
	}

	.trust-high {
		background: rgba(34, 197, 94, 0.1);
		color: var(--color-success);
	}
</style>
