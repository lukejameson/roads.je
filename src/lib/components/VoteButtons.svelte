<script lang="ts">
	import type { VoteCounts, VoteType } from '$lib/types';
	import { trackEvent } from '$lib/utils/analytics';

	interface Props {
		closureId: string;
		voteCounts?: VoteCounts;
		userVote?: VoteType;
		onVote: (voteType: VoteType) => void;
		disabled?: boolean;
	}

	let { closureId, voteCounts, userVote, onVote, disabled = false }: Props = $props();

	let loading = $state(false);

	async function handleVote(type: VoteType) {
		if (loading || disabled) return;
		loading = true;
		try {
			await onVote(type);
			// Track vote
			trackEvent('vote-cast', { vote_type: type });
		} finally {
			loading = false;
		}
	}
</script>

<div class="vote-buttons">
	<button
		class="vote-btn confirm"
		class:active={userVote === 'confirm'}
		onclick={() => handleVote('confirm')}
		disabled={loading || disabled}
	>
		<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
			<path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
		<span>Confirm</span>
		{#if voteCounts}
			<span class="count">{voteCounts.confirm}</span>
		{/if}
	</button>

	<button
		class="vote-btn dispute"
		class:active={userVote === 'dispute'}
		onclick={() => handleVote('dispute')}
		disabled={loading || disabled}
	>
		<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
			<path d="M12 4L4 12M4 4l8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
		</svg>
		<span>Dispute</span>
		{#if voteCounts}
			<span class="count">{voteCounts.dispute}</span>
		{/if}
	</button>

	<button
		class="vote-btn resolved"
		class:active={userVote === 'resolved'}
		onclick={() => handleVote('resolved')}
		disabled={loading || disabled}
	>
		<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
			<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="2"/>
			<path d="M8 5v3l2 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
		<span>Resolved</span>
		{#if voteCounts}
			<span class="count">{voteCounts.resolved}</span>
		{/if}
	</button>
</div>

{#if userVote}
	<p class="vote-indicator">You voted: <strong>{userVote}</strong></p>
{/if}

<style>
	.vote-buttons {
		display: flex;
		gap: 0.375rem;
		flex-wrap: wrap;
	}

	.vote-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.5rem 0.75rem;
		font-size: 0.8125rem;
		font-weight: 500;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text);
		cursor: pointer;
		transition: all 0.15s ease;
		min-height: 44px;
	}

	@media (max-width: 768px) {
		.vote-btn {
			flex: 1;
			justify-content: center;
			font-size: 0.9375rem;
			padding: 0.75rem 1rem;
			gap: 0.5rem;
		}
	}

	.vote-btn:hover:not(:disabled) {
		border-color: var(--color-text-secondary);
	}

	.vote-btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.vote-btn.confirm:hover:not(:disabled) {
		background: rgba(34, 197, 94, 0.1);
		border-color: var(--color-success);
		color: var(--color-success);
	}

	.vote-btn.confirm.active {
		background: var(--color-success);
		border-color: var(--color-success);
		color: white;
	}

	.vote-btn.dispute:hover:not(:disabled) {
		background: rgba(239, 68, 68, 0.1);
		border-color: var(--color-danger);
		color: var(--color-danger);
	}

	.vote-btn.dispute.active {
		background: var(--color-danger);
		border-color: var(--color-danger);
		color: white;
	}

	.vote-btn.resolved:hover:not(:disabled) {
		background: rgba(59, 130, 246, 0.1);
		border-color: var(--color-info);
		color: var(--color-info);
	}

	.vote-btn.resolved.active {
		background: var(--color-info);
		border-color: var(--color-info);
		color: white;
	}

	.vote-btn svg {
		flex-shrink: 0;
		width: 16px;
		height: 16px;
	}

	@media (max-width: 768px) {
		.vote-btn svg {
			width: 20px;
			height: 20px;
		}
	}

	.count {
		padding: 0.125rem 0.375rem;
		font-size: 0.6875rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-full);
	}

	.vote-btn.active .count {
		background: rgba(255, 255, 255, 0.2);
		color: white;
	}

	.vote-indicator {
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--color-text-secondary);
	}

	@media (max-width: 768px) {
		.vote-indicator {
			font-size: 0.875rem;
		}
	}

	.vote-indicator strong {
		text-transform: capitalize;
	}
</style>
