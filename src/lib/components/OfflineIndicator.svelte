<script lang="ts">
	import { isOnline, lastSyncTime, pendingCount, syncInProgress, formatLastSync, processQueue, clearPendingSubmissions, getPendingSubmissions } from '$lib/offline';
	import type { PendingSubmission } from '$lib/offline';

	let showTooltip = $state(false);
	let pendingItems = $state<PendingSubmission[]>([]);
	let retrying = $state(false);

	// Load pending items when tooltip is shown
	async function loadPendingItems() {
		pendingItems = await getPendingSubmissions();
	}

	// Manual retry handler
	async function handleRetry() {
		if (retrying || !$isOnline) return;
		retrying = true;
		try {
			await processQueue();
			await loadPendingItems();
		} finally {
			retrying = false;
		}
	}

	// Clear all pending items
	async function handleClear() {
		if (!confirm('Are you sure you want to clear all pending submissions? They will not be submitted.')) return;
		await clearPendingSubmissions();
		pendingItems = [];
	}

	// Get human-readable type label
	function getTypeLabel(type: string): string {
		switch (type) {
			case 'closure': return 'Report';
			case 'vote': return 'Vote';
			case 'photo': return 'Photo';
			case 'comment': return 'Comment';
			case 'comment_delete': return 'Delete comment';
			case 'comment_report': return 'Report comment';
			case 'photo_delete': return 'Delete photo';
			case 'contact': return 'Contact form';
			default: return type;
		}
	}

	// Derive status text
	let statusText = $derived.by(() => {
		if ($syncInProgress) return 'Syncing...';
		if (!$isOnline) return 'Offline';
		if ($pendingCount > 0) return `${$pendingCount} pending`;
		return 'Online';
	});

	// Derive indicator color class
	let statusClass = $derived.by(() => {
		if ($syncInProgress) return 'syncing';
		if (!$isOnline) return 'offline';
		if ($pendingCount > 0) return 'pending';
		return 'online';
	});

	// Only show indicator when offline or has pending items or syncing
	let shouldShow = $derived(!$isOnline || $pendingCount > 0 || $syncInProgress);
</script>

{#if shouldShow}
	<div
		class="offline-indicator {statusClass}"
		role="button"
		aria-live="polite"
		aria-label="Network status indicator. {statusText}"
		onmouseenter={() => { showTooltip = true; if ($pendingCount > 0) loadPendingItems(); }}
		onmouseleave={() => showTooltip = false}
		onfocus={() => { showTooltip = true; if ($pendingCount > 0) loadPendingItems(); }}
		onblur={() => showTooltip = false}
		tabindex="0"
	>
		<span class="indicator-dot"></span>
		<span class="indicator-text">{statusText}</span>

		{#if showTooltip}
			<div class="tooltip">
				<div class="tooltip-row">
					<span class="tooltip-label">Status:</span>
					<span class="tooltip-value">{$isOnline ? 'Online' : 'Offline'}</span>
				</div>
				{#if $lastSyncTime}
					<div class="tooltip-row">
						<span class="tooltip-label">Last sync:</span>
						<span class="tooltip-value">{formatLastSync($lastSyncTime)}</span>
					</div>
				{/if}
				{#if $pendingCount > 0}
					<div class="tooltip-row">
						<span class="tooltip-label">Pending:</span>
						<span class="tooltip-value">{$pendingCount} item{$pendingCount !== 1 ? 's' : ''}</span>
					</div>

					{#if pendingItems.length > 0}
						<div class="pending-list">
							{#each pendingItems.slice(0, 5) as item}
								<div class="pending-item">
									<span class="pending-type">{getTypeLabel(item.type)}</span>
									{#if item.retryCount > 0}
										<span class="pending-retries">({item.retryCount} retries)</span>
									{/if}
									{#if item.lastError}
										<span class="pending-error" title={item.lastError}>Failed</span>
									{/if}
								</div>
							{/each}
							{#if pendingItems.length > 5}
								<div class="pending-more">+{pendingItems.length - 5} more</div>
							{/if}
						</div>
					{/if}

					<div class="tooltip-actions">
						{#if $isOnline}
							<button
								class="action-btn retry-btn"
								onclick={handleRetry}
								disabled={retrying || $syncInProgress}
							>
								{retrying ? 'Retrying...' : 'Retry Now'}
							</button>
						{/if}
						<button
							class="action-btn clear-btn"
							onclick={handleClear}
							disabled={$syncInProgress}
						>
							Clear All
						</button>
					</div>
				{/if}
				{#if !$isOnline}
					<p class="tooltip-hint">Reports will sync when back online</p>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.offline-indicator {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.5rem 0.75rem;
		border-radius: var(--radius-lg, 0.75rem);
		font-size: 0.75rem;
		font-weight: 500;
		cursor: default;
		transition: all 0.15s ease;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
		border: 1px solid;
	}

	.offline-indicator:focus {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}

	.indicator-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		flex-shrink: 0;
	}

	/* Online state (only shown when has pending) */
	.offline-indicator.online {
		background: #f0fdf4;
		color: #16a34a;
		border-color: #bbf7d0;
	}

	.offline-indicator.online .indicator-dot {
		background: #22c55e;
	}

	/* Offline state */
	.offline-indicator.offline {
		background: #fef2f2;
		color: #dc2626;
		border-color: #fecaca;
	}

	.offline-indicator.offline .indicator-dot {
		background: #ef4444;
	}

	/* Pending state */
	.offline-indicator.pending {
		background: #fffbeb;
		color: #d97706;
		border-color: #fde68a;
	}

	.offline-indicator.pending .indicator-dot {
		background: #f59e0b;
	}

	/* Syncing state */
	.offline-indicator.syncing {
		background: #eff6ff;
		color: #2563eb;
		border-color: #bfdbfe;
	}

	.offline-indicator.syncing .indicator-dot {
		background: #3b82f6;
		animation: pulse 1.5s ease infinite;
	}

	@keyframes pulse {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.6; transform: scale(0.9); }
	}

	/* Tooltip */
	.tooltip {
		position: absolute;
		bottom: calc(100% + 8px);
		right: 0;
		min-width: 180px;
		padding: 0.75rem;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-lg);
		font-size: 0.75rem;
		z-index: 1000;
	}

	.tooltip-row {
		display: flex;
		justify-content: space-between;
		margin-bottom: 0.375rem;
	}

	.tooltip-row:last-child {
		margin-bottom: 0;
	}

	.tooltip-label {
		color: var(--color-text-secondary);
	}

	.tooltip-value {
		color: var(--color-text);
		font-weight: 500;
	}

	.tooltip-hint {
		margin: 0.5rem 0 0;
		padding-top: 0.5rem;
		border-top: 1px solid var(--color-border);
		color: var(--color-text-muted);
		font-size: 0.6875rem;
	}

	/* Pending items list */
	.pending-list {
		margin-top: 0.5rem;
		padding-top: 0.5rem;
		border-top: 1px solid var(--color-border);
	}

	.pending-item {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.25rem 0;
		font-size: 0.6875rem;
	}

	.pending-type {
		color: var(--color-text);
		font-weight: 500;
	}

	.pending-retries {
		color: var(--color-text-muted);
	}

	.pending-error {
		color: #ef4444;
		font-size: 0.625rem;
	}

	.pending-more {
		color: var(--color-text-muted);
		font-size: 0.625rem;
		padding-top: 0.25rem;
	}

	/* Action buttons */
	.tooltip-actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.75rem;
		padding-top: 0.5rem;
		border-top: 1px solid var(--color-border);
	}

	.action-btn {
		flex: 1;
		padding: 0.375rem 0.5rem;
		font-size: 0.6875rem;
		font-weight: 500;
		border: none;
		border-radius: var(--radius-sm);
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.action-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.retry-btn {
		background: var(--color-primary);
		color: white;
	}

	.retry-btn:hover:not(:disabled) {
		background: var(--color-primary-hover);
	}

	.clear-btn {
		background: transparent;
		color: var(--color-text-secondary);
		border: 1px solid var(--color-border);
	}

	.clear-btn:hover:not(:disabled) {
		background: var(--color-bg-secondary);
		color: #ef4444;
		border-color: #ef4444;
	}

	@media (max-width: 768px) {
		.offline-indicator {
			padding: 0.5rem;
		}

		.indicator-text {
			display: none;
		}

		.indicator-dot {
			width: 12px;
			height: 12px;
		}

		.tooltip {
			right: 0;
			min-width: 160px;
		}
	}
</style>
