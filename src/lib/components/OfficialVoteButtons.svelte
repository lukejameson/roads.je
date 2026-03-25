<script lang="ts">
	import type { VoteCounts, VoteType, OfficialDisputeReason } from '$lib/types';
	import { OFFICIAL_DISPUTE_REASON_LABELS } from '$lib/types';
	import { trackEvent } from '$lib/utils/analytics';

	interface Props {
		closureId: string;
		voteCounts?: VoteCounts;
		userVote?: VoteType;
		onVote: (voteType: VoteType, disputeReason?: OfficialDisputeReason) => void;
		disabled?: boolean;
	}

	let { closureId, voteCounts, userVote, onVote, disabled = false }: Props = $props();

	let loading = $state(false);
	let showDisputeModal = $state(false);
	let selectedReason = $state<OfficialDisputeReason | null>(null);

	async function handleVote(type: VoteType) {
		if (loading || disabled) return;

		// For dispute, show reason modal first
		if (type === 'dispute') {
			showDisputeModal = true;
			return;
		}

		loading = true;
		try {
			await onVote(type);
			trackEvent('official-vote-cast', { vote_type: type });
		} finally {
			loading = false;
		}
	}

	async function submitDispute() {
		if (!selectedReason) return;

		loading = true;
		showDisputeModal = false;
		try {
			await onVote('dispute', selectedReason);
			trackEvent('official-vote-cast', { vote_type: 'dispute', reason: selectedReason });
		} finally {
			loading = false;
			selectedReason = null;
		}
	}

	function cancelDispute() {
		showDisputeModal = false;
		selectedReason = null;
	}
</script>

<div class="vote-section">
	<p class="vote-label">Is this information accurate?</p>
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
</div>

{#if showDisputeModal}
	<div class="modal-overlay" onclick={cancelDispute} onkeydown={(e) => e.key === 'Escape' && cancelDispute()} role="button" tabindex="0">
		<div class="modal-content" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" tabindex="-1">
			<h3>Why is this incorrect?</h3>
			<p class="modal-description">Select a reason for your dispute:</p>

			<div class="reason-options">
				{#each Object.entries(OFFICIAL_DISPUTE_REASON_LABELS) as [value, label]}
					<label class="reason-option">
						<input
							type="radio"
							name="dispute-reason"
							value={value}
							checked={selectedReason === value}
							onchange={() => selectedReason = value as OfficialDisputeReason}
						/>
						<span class="reason-label">{label}</span>
					</label>
				{/each}
			</div>

			<div class="modal-actions">
				<button class="btn btn-secondary" onclick={cancelDispute}>Cancel</button>
				<button
					class="btn btn-primary"
					onclick={submitDispute}
					disabled={!selectedReason}
				>
					Submit Dispute
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.vote-section {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}

	.vote-label {
		margin: 0 0 0.5rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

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

	/* Modal styles */
	.modal-overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 2000;
		padding: 1rem;
	}

	.modal-content {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		padding: 1.5rem;
		max-width: 400px;
		width: 100%;
		box-shadow: var(--shadow-lg);
	}

	.modal-content h3 {
		margin: 0 0 0.5rem;
		font-size: 1.125rem;
	}

	.modal-description {
		margin: 0 0 1rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.reason-options {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin-bottom: 1.5rem;
	}

	.reason-option {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: all 0.15s ease;
		min-height: 44px;
	}

	@media (max-width: 768px) {
		.reason-option {
			padding: 1rem 1.125rem;
		}
	}

	.reason-option:hover {
		border-color: var(--color-primary);
		background: rgba(37, 99, 235, 0.05);
	}

	.reason-option:has(input:checked) {
		border-color: var(--color-primary);
		background: rgba(37, 99, 235, 0.1);
	}

	.reason-option input {
		margin: 0;
		width: 1.125rem;
		height: 1.125rem;
		accent-color: var(--color-primary);
		flex-shrink: 0;
	}

	@media (max-width: 768px) {
		.reason-option input {
			width: 1.25rem;
			height: 1.25rem;
		}
	}

	.reason-label {
		font-size: 0.875rem;
	}

	@media (max-width: 768px) {
		.reason-label {
			font-size: 0.9375rem;
		}
	}

	.modal-actions {
		display: flex;
		gap: 0.75rem;
		justify-content: flex-end;
	}

	.btn {
		padding: 0.625rem 1.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		border-radius: var(--radius-md);
		border: none;
		cursor: pointer;
		transition: all 0.15s ease;
		min-height: 44px;
	}

	@media (max-width: 768px) {
		.btn {
			flex: 1;
			font-size: 0.9375rem;
			padding: 0.75rem 1.5rem;
		}
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-primary {
		background: var(--color-primary);
		color: white;
	}

	.btn-primary:hover:not(:disabled) {
		background: var(--color-primary-hover, #1d4ed8);
	}

	.btn-secondary {
		background: transparent;
		color: var(--color-text);
		border: 1px solid var(--color-border);
	}

	.btn-secondary:hover:not(:disabled) {
		background: var(--color-bg-secondary);
	}

	@media (max-width: 768px) {
		.modal-overlay {
			align-items: flex-end;
			padding: 0;
		}

		.modal-content {
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
			max-width: none;
			padding-bottom: calc(1.5rem + env(safe-area-inset-bottom, 0px));
		}
	}
</style>
