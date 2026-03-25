<script lang="ts">
	import type { OfficialClosure, UserClosure } from '$lib/types';
	import { CLOSURE_TYPE_LABELS } from '$lib/types';

	interface SelectedClosure {
		closure: OfficialClosure | UserClosure;
		type: 'official' | 'user';
	}

	interface Props {
		selectedClosures: Map<string, SelectedClosure>;
		onRemove: (key: string) => void;
		onClear: () => void;
		onGenerate: () => void;
	}

	let { selectedClosures, onRemove, onClear, onGenerate }: Props = $props();

	function getClosureLabel(item: SelectedClosure): string {
		if (item.type === 'official') {
			const closure = item.closure as OfficialClosure;
			return closure.location || 'Unknown location';
		} else {
			const closure = item.closure as UserClosure;
			return closure.locationName || 'Unknown location';
		}
	}

	function getClosureType(item: SelectedClosure): string {
		if (item.type === 'official') {
			const closure = item.closure as OfficialClosure;
			return closure.type || 'Road works';
		} else {
			const closure = item.closure as UserClosure;
			return CLOSURE_TYPE_LABELS[closure.type] || closure.type;
		}
	}

	let closureList = $derived(Array.from(selectedClosures.entries()));
</script>

{#if selectedClosures.size > 0}
	<div class="selection-panel">
		<div class="panel-header">
			<h3>Selected Closures ({selectedClosures.size})</h3>
			<button class="btn-icon" onclick={onClear} title="Clear all">
				<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
					<path d="M12 4L4 12M4 4l8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
				</svg>
			</button>
		</div>

		<div class="panel-content">
			{#each closureList as [key, item]}
				<div class="closure-item">
					<div class="closure-info">
						<span class="closure-location">{getClosureLabel(item)}</span>
						<span class="closure-type">
							<span class="type-badge" class:official={item.type === 'official'} class:user={item.type === 'user'}>
								{item.type === 'official' ? 'Official' : 'User'}
							</span>
							{getClosureType(item)}
						</span>
					</div>
					<button class="btn-remove" onclick={() => onRemove(key)} title="Remove">
						<svg width="14" height="14" viewBox="0 0 14 14" fill="none">
							<path d="M10.5 3.5L3.5 10.5M3.5 3.5l7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					</button>
				</div>
			{/each}
		</div>

		<div class="panel-footer">
			<button class="btn btn-primary" onclick={onGenerate}>
				<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
					<path d="M13 5l-1.5-1.5M7.5 10.5L12 6l-1.5-1.5-4.5 4.5v1.5h1.5z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
					<path d="M3 13h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
				</svg>
				Generate Post
			</button>
		</div>
	</div>
{/if}

<style>
	.selection-panel {
		position: fixed;
		top: calc(var(--header-height, 53px) + 1rem);
		right: 1rem;
		width: 300px;
		max-height: calc(100vh - var(--header-height, 53px) - 2rem);
		max-height: calc(100dvh - var(--header-height, 53px) - 2rem);
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		display: flex;
		flex-direction: column;
		z-index: 400;
		animation: slideIn 0.2s ease;
	}

	@keyframes slideIn {
		from {
			opacity: 0;
			transform: translateX(20px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.875rem 1rem;
		border-bottom: 1px solid var(--color-border);
	}

	.panel-header h3 {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}

	.btn-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		color: var(--color-text-secondary);
		cursor: pointer;
	}

	.btn-icon:hover,
	.btn-icon:active {
		background: var(--color-bg-secondary);
		color: var(--color-text);
	}

	.panel-content {
		flex: 1;
		overflow-y: auto;
		padding: 0.5rem;
		max-height: 300px;
	}

	.closure-item {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 0.5rem;
		border-radius: var(--radius-md);
		transition: background 0.15s ease;
	}

	.closure-item:hover {
		background: var(--color-bg-secondary);
	}

	.closure-info {
		flex: 1;
		min-width: 0;
	}

	.closure-location {
		display: block;
		font-size: 0.8125rem;
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.closure-type {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		margin-top: 0.125rem;
	}

	.type-badge {
		padding: 0.125rem 0.375rem;
		border-radius: var(--radius-sm);
		font-size: 0.625rem;
		font-weight: 600;
		text-transform: uppercase;
	}

	.type-badge.official {
		background: #f97316;
		color: white;
	}

	.type-badge.user {
		background: #3b82f6;
		color: white;
	}

	.btn-remove {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		color: var(--color-text-muted);
		cursor: pointer;
	}

	.btn-remove:hover {
		background: var(--color-danger);
		color: white;
	}

	.panel-footer {
		padding: 0.75rem 1rem;
		border-top: 1px solid var(--color-border);
	}

	.panel-footer .btn {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}

	@media (max-width: 768px) {
		.selection-panel {
			top: auto;
			bottom: 0;
			left: 0;
			right: 0;
			width: auto;
			max-height: 50vh;
			max-height: 50dvh;
			padding-bottom: env(safe-area-inset-bottom, 0);
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
			animation: slideUp 0.2s ease;
		}

		@keyframes slideUp {
			from {
				opacity: 0;
				transform: translateY(20px);
			}
			to {
				opacity: 1;
				transform: translateY(0);
			}
		}

		.panel-content {
			max-height: 200px;
		}
	}
</style>
