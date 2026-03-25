<script lang="ts">
	import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS, type ClosureStatus } from '$lib/types';
	import TrustScoreBadge from '$lib/components/TrustScoreBadge.svelte';
	import { formatDate } from '$lib/utils/formatters';
	import type { PageData } from '../$types';

	interface Props {
		closures: PageData['closures'];
		statusFilter: string;
		updating: string | null;
		selectedClosures: Set<string>;
		bulkAction: '' | 'delete' | ClosureStatus;
		performingBulk: boolean;
		onUpdateStatus: (id: string, status: string) => void;
		onDeleteClosure: (id: string) => void;
		onToggleSelection: (id: string) => void;
		onToggleAllClosures: () => void;
		onPerformBulkAction: () => void;
		onClearSelection: () => void;
		onStatusFilterChange: (filter: string) => void;
		onBulkActionChange: (action: '' | 'delete' | ClosureStatus) => void;
	}

	let {
		closures,
		statusFilter,
		updating,
		selectedClosures,
		bulkAction,
		performingBulk,
		onUpdateStatus,
		onDeleteClosure,
		onToggleSelection,
		onToggleAllClosures,
		onPerformBulkAction,
		onClearSelection,
		onStatusFilterChange,
		onBulkActionChange
	}: Props = $props();

	let filteredClosures = $derived(
		statusFilter === 'all'
			? closures
			: closures.filter(c => c.status === statusFilter)
	);
</script>

<div class="closures-section">
	{#if selectedClosures.size > 0}
		<div class="bulk-actions-bar">
			<span class="bulk-selected">{selectedClosures.size} selected</span>
			<select class="input" value={bulkAction} onchange={(e) => onBulkActionChange(e.currentTarget.value as '' | 'delete' | ClosureStatus)} style="max-width: 200px;">
				<option value="">Select action...</option>
				<option value="active">Set to Active</option>
				<option value="resolved">Set to Resolved</option>
				<option value="hidden">Set to Hidden</option>
				<option value="delete">Delete</option>
			</select>
			<button
				class="btn btn-primary btn-sm"
				onclick={onPerformBulkAction}
				disabled={!bulkAction || performingBulk}
			>
				{performingBulk ? 'Processing...' : 'Apply'}
			</button>
			<button
				class="btn btn-secondary btn-sm"
				onclick={onClearSelection}
			>
				Clear
			</button>
		</div>
	{/if}

	<div class="toolbar">
		<div class="filter-tabs">
			<button
				class="filter-tab"
				class:active={statusFilter === 'all'}
				onclick={() => onStatusFilterChange('all')}
			>
				All ({closures.length})
			</button>
			<button
				class="filter-tab"
				class:active={statusFilter === 'active'}
				onclick={() => onStatusFilterChange('active')}
			>
				Active ({closures.filter(c => c.status === 'active').length})
			</button>
			<button
				class="filter-tab"
				class:active={statusFilter === 'hidden'}
				onclick={() => onStatusFilterChange('hidden')}
			>
				Hidden ({closures.filter(c => c.status === 'hidden').length})
			</button>
			<button
				class="filter-tab"
				class:active={statusFilter === 'resolved'}
				onclick={() => onStatusFilterChange('resolved')}
			>
				Resolved ({closures.filter(c => c.status === 'resolved').length})
			</button>
		</div>
	</div>

	<!-- Mobile Card View -->
	<div class="mobile-cards">
		{#each filteredClosures as closure}
			<div class="card">
				<div class="card-header">
					<label class="card-checkbox">
						<input
							type="checkbox"
							checked={selectedClosures.has(closure.id)}
							onchange={() => onToggleSelection(closure.id)}
						/>
					</label>
					<a href="/closure/{closure.id}" class="card-title">
						{closure.locationName}
					</a>
					<span class="status-badge status-{closure.status}">{closure.status}</span>
				</div>
				<div class="card-body">
					<div class="card-meta">
						<span class="badge badge-{closure.type}">{CLOSURE_TYPE_LABELS[closure.type]}</span>
						<span class="badge badge-severity-{closure.severity}">{SEVERITY_LABELS[closure.severity]}</span>
						<TrustScoreBadge score={closure.trustScore} />
					</div>
					<div class="card-info">
						<span class="card-date">{formatDate(closure.createdAt)}</span>
						{#if closure.user}
							<span class="card-user">{closure.user.email}</span>
						{:else}
							<span class="card-user">Anonymous</span>
						{/if}
					</div>
				</div>
				<div class="card-actions">
					{#if closure.status !== 'active'}
						<button
							class="btn btn-sm btn-secondary"
							onclick={() => onUpdateStatus(closure.id, 'active')}
							disabled={updating === closure.id}
						>
							Activate
						</button>
					{/if}
					{#if closure.status !== 'hidden'}
						<button
							class="btn btn-sm btn-danger"
							onclick={() => onUpdateStatus(closure.id, 'hidden')}
							disabled={updating === closure.id}
						>
							Hide
						</button>
					{/if}
					{#if closure.status !== 'resolved'}
						<button
							class="btn btn-sm btn-success"
							onclick={() => onUpdateStatus(closure.id, 'resolved')}
							disabled={updating === closure.id}
						>
							Resolve
						</button>
					{/if}
					<button
						class="btn btn-sm btn-delete"
						onclick={() => onDeleteClosure(closure.id)}
					>
						Delete
					</button>
				</div>
			</div>
		{/each}
		{#if filteredClosures.length === 0}
			<p class="empty-state">No closures found.</p>
		{/if}
	</div>

	<!-- Desktop Table View -->
	<div class="desktop-table">
		<div class="table-wrapper">
			<table class="data-table">
				<thead>
					<tr>
						<th style="width: 40px;">
							<input
								type="checkbox"
								checked={selectedClosures.size === filteredClosures.length && filteredClosures.length > 0}
								onchange={onToggleAllClosures}
							/>
						</th>
						<th>Location</th>
						<th>Type</th>
						<th>Severity</th>
						<th>Trust</th>
						<th>Status</th>
						<th>Created</th>
						<th>Actions</th>
					</tr>
				</thead>
				<tbody>
					{#each filteredClosures as closure}
						<tr>
							<td>
								<input
									type="checkbox"
									checked={selectedClosures.has(closure.id)}
									onchange={() => onToggleSelection(closure.id)}
								/>
							</td>
							<td>
								<a href="/closure/{closure.id}" class="link">
									{closure.locationName}
								</a>
								{#if closure.user}
									<span class="meta">{closure.user.email}</span>
								{:else}
									<span class="meta">Anonymous</span>
								{/if}
							</td>
							<td>
								<span class="badge badge-{closure.type}">
									{CLOSURE_TYPE_LABELS[closure.type]}
								</span>
							</td>
							<td>
								<span class="badge badge-severity-{closure.severity}">
									{SEVERITY_LABELS[closure.severity]}
								</span>
							</td>
							<td>
								<TrustScoreBadge score={closure.trustScore} />
							</td>
							<td>
								<span class="status-badge status-{closure.status}">
									{closure.status}
								</span>
							</td>
							<td class="date-cell">
								{formatDate(closure.createdAt)}
							</td>
							<td>
								<div class="action-buttons">
									{#if closure.status !== 'active'}
										<button
											class="btn btn-sm btn-secondary"
											onclick={() => onUpdateStatus(closure.id, 'active')}
											disabled={updating === closure.id}
										>
											Activate
										</button>
									{/if}
									{#if closure.status !== 'hidden'}
										<button
											class="btn btn-sm btn-danger"
											onclick={() => onUpdateStatus(closure.id, 'hidden')}
											disabled={updating === closure.id}
										>
											Hide
										</button>
									{/if}
									{#if closure.status !== 'resolved'}
										<button
											class="btn btn-sm btn-success"
											onclick={() => onUpdateStatus(closure.id, 'resolved')}
											disabled={updating === closure.id}
										>
											Resolve
										</button>
									{/if}
									<button
										class="btn btn-sm btn-delete"
										onclick={() => onDeleteClosure(closure.id)}
									>
										Delete
									</button>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if filteredClosures.length === 0}
				<p class="empty-state">No closures found.</p>
			{/if}
		</div>
	</div>
</div>

<style>
	.closures-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		overflow-x: hidden;
		width: 100%;
	}

	.toolbar {
		margin-bottom: 1rem;
	}

	.filter-tabs {
		display: flex;
		gap: 0.5rem;
		flex-wrap: nowrap;
		overflow-x: auto;
		-webkit-overflow-scrolling: touch;
		padding-bottom: 0.25rem;
		scrollbar-width: none;
		max-width: 100%;
	}

	.filter-tabs::-webkit-scrollbar {
		display: none;
	}

	.filter-tab {
		padding: 0.5rem 1rem;
		font-size: 0.875rem;
		font-weight: 500;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.2s ease;
		white-space: nowrap;
		flex-shrink: 0;
	}

	.filter-tab:hover {
		border-color: var(--color-text-secondary);
	}

	.filter-tab.active {
		background: var(--color-primary);
		border-color: var(--color-primary);
		color: white;
	}

	.table-wrapper {
		overflow-x: auto;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	.data-table {
		width: 100%;
		border-collapse: collapse;
	}

	.data-table th,
	.data-table td {
		padding: 0.75rem 1rem;
		text-align: left;
		border-bottom: 1px solid var(--color-border);
	}

	.data-table th {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--color-text-secondary);
		background: var(--color-bg-secondary);
	}

	.data-table tr:last-child td {
		border-bottom: none;
	}

	.link {
		display: block;
		font-weight: 500;
		color: var(--color-text);
		word-break: break-word;
		overflow-wrap: break-word;
	}

	.link:hover {
		color: var(--color-primary);
	}

	.meta {
		display: block;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.badge {
		display: inline-block;
		padding: 0.125rem 0.375rem;
		font-size: 0.625rem;
		font-weight: 500;
		border-radius: var(--radius-sm);
		text-transform: uppercase;
	}

	.badge-accident { background: var(--type-accident); color: white; }
	.badge-tree_down { background: var(--type-tree-down); color: white; }
	.badge-flooding { background: var(--type-flooding); color: white; }
	.badge-event { background: var(--type-event); color: white; }
	.badge-roadworks { background: var(--type-roadworks); color: white; }
	.badge-other { background: var(--type-other); color: white; }

	.badge-severity-low { background: var(--severity-low); color: white; }
	.badge-severity-medium { background: var(--severity-medium); color: black; }
	.badge-severity-high { background: var(--severity-high); color: white; }

	.status-badge {
		display: inline-block;
		padding: 0.25rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 500;
		border-radius: var(--radius-sm);
		text-transform: capitalize;
	}

	.status-badge.status-active { background: rgba(34, 197, 94, 0.1); color: var(--color-success); }
	.status-badge.status-hidden { background: rgba(239, 68, 68, 0.1); color: var(--color-danger); }
	.status-badge.status-resolved { background: rgba(100, 116, 139, 0.1); color: var(--color-secondary); }

	.date-cell {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
		white-space: nowrap;
	}

	.action-buttons {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.empty-state {
		padding: 2rem;
		text-align: center;
		color: var(--color-text-secondary);
	}

	.bulk-actions-bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1rem;
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		flex-direction: column;
		align-items: stretch;
		gap: 0.75rem;
	}

	.bulk-actions-bar select,
	.bulk-actions-bar .btn {
		width: 100%;
		max-width: none;
	}

	.bulk-selected {
		font-weight: 600;
		color: var(--color-primary);
		text-align: center;
	}

	.mobile-cards {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.desktop-table {
		display: none;
	}

	.card {
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.card-header {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		background: var(--color-bg-secondary);
		border-bottom: 1px solid var(--color-border);
	}

	.card-checkbox {
		display: flex;
		align-items: center;
	}

	.card-checkbox input[type="checkbox"] {
		width: 20px;
		height: 20px;
		cursor: pointer;
		accent-color: var(--color-primary);
	}

	.card-title {
		flex: 1;
		font-weight: 600;
		font-size: 0.9375rem;
		color: var(--color-text);
		text-decoration: none;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		word-break: break-word;
	}

	a.card-title:hover {
		color: var(--color-primary);
	}

	.card-body {
		padding: 0.875rem 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.card-meta {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.card-info {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.card-date,
	.card-user {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.card-actions {
		display: flex;
		gap: 0.5rem;
		padding: 0.875rem 1rem;
		background: var(--color-bg-secondary);
		border-top: 1px solid var(--color-border);
		flex-wrap: wrap;
	}

	.card-actions .btn {
		flex: 1;
		min-width: 0;
		padding: 0.625rem 0.75rem;
		font-size: 0.8125rem;
		white-space: nowrap;
	}

	.btn-delete {
		background: #dc2626;
		color: white;
	}

	.btn-delete:hover {
		background: #b91c1c;
	}

	@media (min-width: 769px) {
		.mobile-cards {
			display: none;
		}

		.desktop-table {
			display: block;
		}

		.bulk-actions-bar {
			flex-direction: row;
			align-items: center;
		}

		.bulk-actions-bar select,
		.bulk-actions-bar .btn {
			width: auto;
			max-width: 200px;
		}

		.bulk-selected {
			text-align: left;
		}
	}

	@media (max-width: 480px) {
		.filter-tab {
			padding: 0.5rem 0.75rem;
			font-size: 0.75rem;
			min-height: 44px;
		}

		.card-header {
			padding: 0.75rem;
		}

		.card-body {
			padding: 0.75rem;
		}

		.card-actions {
			padding: 0.75rem;
			gap: 0.5rem;
		}

		.card-actions .btn {
			flex: 1 1 auto;
			min-width: calc(50% - 0.25rem);
			max-width: 100%;
			padding: 0.625rem 0.5rem;
			font-size: 0.75rem;
			min-height: 44px;
			white-space: normal;
			line-height: 1.2;
		}
	}

	@media (min-width: 481px) and (max-width: 768px) {
		.card-actions .btn {
			flex: 1 1 auto;
			min-width: calc(33.333% - 0.333rem);
			max-width: 100%;
			white-space: normal;
		}
	}
</style>
