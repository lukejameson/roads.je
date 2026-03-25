<script lang="ts">
	import { generatePost, type SelectedClosure, type PostFormat } from '$lib/utils/postGenerator';

	interface Props {
		closures: SelectedClosure[];
		onClose: () => void;
	}

	let { closures, onClose }: Props = $props();

	let format = $state<PostFormat>('social');
	let copied = $state(false);
	let editedText = $state<string | null>(null);

	let generatedPost = $derived(generatePost(closures, format));

	// Use edited text if available, otherwise use generated
	let displayText = $derived(editedText ?? generatedPost.text);
	let characterCount = $derived(displayText.length);

	// Reset edited text when format changes
	$effect(() => {
		format; // track format changes
		editedText = null;
	});

	function handleTextChange(event: Event) {
		const target = event.target as HTMLTextAreaElement;
		editedText = target.value;
	}

	async function copyToClipboard() {
		try {
			await navigator.clipboard.writeText(displayText);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch (err) {
			console.error('Failed to copy:', err);
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="modal-backdrop" onclick={onClose} onkeydown={(e) => e.key === 'Escape' && onClose()} role="button" tabindex="-1">
	<div class="modal" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
		<div class="modal-header">
			<h2 id="modal-title">Generate Social Post</h2>
			<button class="btn-close" onclick={onClose} aria-label="Close">
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
					<path d="M15 5L5 15M5 5l10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
				</svg>
			</button>
		</div>

		<div class="modal-body">
			<div class="format-toggle">
				<button
					class="format-btn"
					class:active={format === 'social'}
					onclick={() => format = 'social'}
				>
					Social Media
				</button>
				<button
					class="format-btn"
					class:active={format === 'plain'}
					onclick={() => format = 'plain'}
				>
					Plain Text
				</button>
			</div>

			<div class="preview-container">
				<textarea
					class="preview-text"
					value={displayText}
					oninput={handleTextChange}
					rows="12"
				></textarea>
			</div>

			<div class="post-meta">
				<span class="closure-count">{generatedPost.closureCount} closure{generatedPost.closureCount !== 1 ? 's' : ''}</span>
				<span class="char-count" class:warning={characterCount > 280}>
					{characterCount} characters
					{#if characterCount > 280}
						<span class="limit-warning">(X/Twitter limit: 280)</span>
					{/if}
				</span>
			</div>
		</div>

		<div class="modal-footer">
			<button class="btn btn-secondary" onclick={onClose}>
				Cancel
			</button>
			<button class="btn btn-primary" onclick={copyToClipboard}>
				{#if copied}
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M13 4L6 12l-3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					Copied!
				{:else}
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<rect x="5" y="5" width="8" height="8" rx="1" stroke="currentColor" stroke-width="1.5"/>
						<path d="M3 11V3h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					Copy to Clipboard
				{/if}
			</button>
		</div>
	</div>
</div>

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
		animation: fadeIn 0.2s ease;
	}

	.modal {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		max-width: 520px;
		width: 100%;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
		animation: slideUp 0.3s ease;
	}

	@keyframes fadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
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

	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid var(--color-border);
	}

	.modal-header h2 {
		margin: 0;
		font-size: 1.125rem;
	}

	.btn-close {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		color: var(--color-text-secondary);
		cursor: pointer;
	}

	.btn-close:hover {
		background: var(--color-bg-secondary);
		color: var(--color-text);
	}

	.modal-body {
		padding: 1.25rem;
		overflow-y: auto;
	}

	.format-toggle {
		display: flex;
		gap: 0.25rem;
		padding: 0.25rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		margin-bottom: 1rem;
	}

	.format-btn {
		flex: 1;
		padding: 0.5rem 1rem;
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.format-btn:hover {
		color: var(--color-text);
	}

	.format-btn.active {
		background: var(--color-bg);
		color: var(--color-text);
		box-shadow: var(--shadow-sm);
	}

	.preview-container {
		position: relative;
	}

	.preview-text {
		width: 100%;
		padding: 0.875rem;
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		font-family: inherit;
		font-size: 0.875rem;
		line-height: 1.5;
		resize: none;
		color: var(--color-text);
	}

	.preview-text:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	.post-meta {
		display: flex;
		justify-content: space-between;
		margin-top: 0.75rem;
		font-size: 0.75rem;
		color: var(--color-text-secondary);
	}

	.char-count.warning {
		color: var(--color-warning);
	}

	.limit-warning {
		color: var(--color-danger);
	}

	.modal-footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		padding: 1rem 1.25rem;
		border-top: 1px solid var(--color-border);
	}

	.modal-footer .btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	@media (max-width: 480px) {
		.modal {
			max-height: 100vh;
			max-height: 100dvh;
			border-radius: 0;
		}

		.modal-header {
			padding: 0.875rem 1rem;
		}

		.modal-body {
			padding: 1rem;
		}

		.modal-footer {
			padding: 0.875rem 1rem;
		}

		.format-toggle {
			flex-direction: column;
		}
	}
</style>
