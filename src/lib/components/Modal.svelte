<script lang="ts">
	/**
	 * Base Modal component
	 * Provides consistent modal behavior with overlay, click-to-close, and escape key handling
	 */

	interface Props {
		title?: string;
		onClose: () => void;
		children: any;
		size?: 'small' | 'medium' | 'large';
	}

	let { title, onClose, children, size = 'medium' }: Props = $props();

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			onClose();
		}
	}

	function handleOverlayClick(e: MouseEvent) {
		// Only close if clicking the overlay itself, not its children
		if (e.target === e.currentTarget) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="modal-overlay" onclick={handleOverlayClick}>
	<div class="modal-content {size}">
		{#if title}
			<div class="modal-header">
				<h3>{title}</h3>
				<button class="close-btn" onclick={onClose} aria-label="Close modal">×</button>
			</div>
		{:else}
			<button class="close-btn standalone" onclick={onClose} aria-label="Close modal">×</button>
		{/if}

		<div class="modal-body">
			{@render children()}
		</div>
	</div>
</div>

<style>
	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.7);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
		animation: fadeIn 0.2s ease-out;
	}

	.modal-content {
		background: white;
		border-radius: 12px;
		max-width: 500px;
		width: 100%;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
		animation: slideUp 0.3s ease-out;
		position: relative;
	}

	.modal-content.small {
		max-width: 400px;
	}

	.modal-content.large {
		max-width: 800px;
	}

	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1.5rem;
		border-bottom: 1px solid #e5e7eb;
	}

	.modal-header h3 {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 600;
		color: #111827;
	}

	.modal-body {
		padding: 1.5rem;
		overflow-y: auto;
		flex: 1;
	}

	.close-btn {
		background: none;
		border: none;
		font-size: 2rem;
		line-height: 1;
		color: #6b7280;
		cursor: pointer;
		padding: 0;
		width: 2rem;
		height: 2rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 6px;
		transition: all 0.15s ease;
		flex-shrink: 0;
	}

	.close-btn:hover {
		background: #f3f4f6;
		color: #111827;
	}

	.close-btn.standalone {
		position: absolute;
		top: 1rem;
		right: 1rem;
		z-index: 1;
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes slideUp {
		from {
			transform: translateY(20px);
			opacity: 0;
		}
		to {
			transform: translateY(0);
			opacity: 1;
		}
	}

	/* Mobile optimizations */
	@media (max-width: 768px) {
		.modal-overlay {
			padding: 0;
			align-items: flex-end;
		}

		.modal-content {
			max-width: 100%;
			max-height: 85vh;
			border-radius: 16px 16px 0 0;
			animation: slideUpMobile 0.3s ease-out;
		}

		.modal-content.small,
		.modal-content.large {
			max-width: 100%;
		}

		@keyframes slideUpMobile {
			from {
				transform: translateY(100%);
			}
			to {
				transform: translateY(0);
			}
		}
	}
</style>
