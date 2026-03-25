<script lang="ts">
	import { formatDate } from '$lib/utils/formatters';

	interface Photo {
		id: string;
		url: string;
		uploadedAt: Date | string;
		uploadedBy?: string;
		closureId?: string;
		closureName?: string;
	}

	interface Props {
		photos: Photo[];
		initialIndex?: number;
		onClose: () => void;
		onDelete?: (photoId: string) => Promise<void>;
		canDelete?: boolean;
		user?: { id: string; role: string } | null;
	}

	let {
		photos,
		initialIndex = 0,
		onClose,
		onDelete,
		canDelete = false,
		user = null
	}: Props = $props();

	let currentIndex = $state(0);
	let deleting = $state(false);

	let currentPhoto = $derived(photos[currentIndex]);

	// Sync initialIndex prop changes to local state
	$effect(() => {
		currentIndex = initialIndex;
	});

	function handlePrevious() {
		if (currentIndex > 0) {
			currentIndex--;
		}
	}

	function handleNext() {
		if (currentIndex < photos.length - 1) {
			currentIndex++;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			onClose();
		} else if (e.key === 'ArrowLeft') {
			handlePrevious();
		} else if (e.key === 'ArrowRight') {
			handleNext();
		}
	}

	async function handleDelete() {
		if (!onDelete || !currentPhoto) return;

		const confirmMsg = 'Are you sure you want to delete this photo? This action cannot be undone.';
		if (!confirm(confirmMsg)) return;

		deleting = true;
		try {
			await onDelete(currentPhoto.id);

			// If this was the last photo, close the viewer
			if (photos.length === 1) {
				onClose();
			} else {
				// Move to the previous photo if we're at the end
				if (currentIndex >= photos.length - 1) {
					currentIndex = Math.max(0, currentIndex - 1);
				}
			}
		} catch (error) {
			console.error('Failed to delete photo:', error);
			alert('Failed to delete photo. Please try again.');
		} finally {
			deleting = false;
		}
	}

	// Add keyboard listener and hide header
	$effect(() => {
		document.addEventListener('keydown', handleKeydown);

		// Hide header when photo viewer is open
		const header = document.querySelector('.header') as HTMLElement;
		if (header) {
			header.style.display = 'none';
		}

		return () => {
			document.removeEventListener('keydown', handleKeydown);
			// Restore header when photo viewer closes
			if (header) {
				header.style.display = '';
			}
		};
	});
</script>

<div class="photo-viewer-overlay" onclick={onClose} onkeydown={(e) => e.key === 'Escape' && onClose()} role="button" tabindex="-1">
	<div class="photo-viewer" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" tabindex="-1">
		<!-- Close button -->
		<button class="close-btn" onclick={onClose} aria-label="Close photo viewer">
			<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
				<path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
			</svg>
		</button>

		<!-- Photo counter -->
		<div class="photo-counter">
			{currentIndex + 1} / {photos.length}
		</div>

		<!-- Main photo area -->
		<div class="photo-container">
			<img
				src={currentPhoto.url}
				alt="Photo {currentIndex + 1}"
			/>
		</div>

		<!-- Navigation arrows -->
		{#if photos.length > 1}
			<button
				class="nav-btn nav-prev"
				onclick={handlePrevious}
				disabled={currentIndex === 0}
				aria-label="Previous photo"
			>
				<svg width="32" height="32" viewBox="0 0 32 32" fill="none">
					<path d="M20 24L12 16l8-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
			</button>
			<button
				class="nav-btn nav-next"
				onclick={handleNext}
				disabled={currentIndex === photos.length - 1}
				aria-label="Next photo"
			>
				<svg width="32" height="32" viewBox="0 0 32 32" fill="none">
					<path d="M12 8l8 8-8 8" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
			</button>
		{/if}

		<!-- Photo metadata panel -->
		<div class="photo-info">
			<div class="info-content">
				<div class="info-row">
					<span class="info-label">Uploaded</span>
					<span class="info-value">{formatDate(currentPhoto.uploadedAt)}</span>
				</div>
				{#if currentPhoto.uploadedBy}
					<div class="info-row">
						<span class="info-label">By</span>
						<span class="info-value username">@{currentPhoto.uploadedBy}</span>
					</div>
				{/if}
				{#if currentPhoto.closureName}
					<div class="info-row">
						<span class="info-label">Closure</span>
						<span class="info-value">{currentPhoto.closureName}</span>
					</div>
				{/if}
			</div>

			<div class="info-actions">
				{#if canDelete && onDelete}
					<button
						class="btn btn-delete"
						onclick={handleDelete}
						disabled={deleting}
						aria-label="Delete photo"
					>
						<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
							<path d="M3 5h14M8 5V3h4v2m-5 0v9m4-9v9m2-9v10a1 1 0 01-1 1H6a1 1 0 01-1-1V5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						</svg>
						{deleting ? 'Deleting...' : 'Delete'}
					</button>
				{/if}
			</div>
		</div>
	</div>
</div>

<style>
	.photo-viewer-overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.95);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 9999 !important;
		backdrop-filter: blur(4px);
	}

	.photo-viewer {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 4rem 2rem 2rem;
	}

	.close-btn {
		position: absolute;
		top: 1rem;
		right: 1rem;
		background: rgba(0, 0, 0, 0.6);
		border: none;
		border-radius: 50%;
		width: 3rem;
		height: 3rem;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		color: white;
		transition: background 0.2s ease;
		z-index: 10001;
	}

	.close-btn:hover {
		background: rgba(0, 0, 0, 0.8);
	}

	.photo-counter {
		position: absolute;
		top: 1.5rem;
		left: 50%;
		transform: translateX(-50%);
		background: rgba(0, 0, 0, 0.6);
		color: white;
		padding: 0.5rem 1rem;
		border-radius: 1.5rem;
		font-size: 0.875rem;
		font-weight: 500;
		z-index: 10001;
	}

	.photo-container {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		max-width: 90vw;
		max-height: calc(100vh - 12rem);
		max-height: calc(100dvh - 12rem);
		overflow: hidden;
	}

	.photo-container img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		border-radius: var(--radius-lg);
	}

	.nav-btn {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		background: rgba(0, 0, 0, 0.6);
		border: none;
		border-radius: 50%;
		width: 3.5rem;
		height: 3.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		color: white;
		transition: all 0.2s ease;
		z-index: 10001;
	}

	.nav-btn:hover:not(:disabled) {
		background: rgba(0, 0, 0, 0.8);
		transform: translateY(-50%) scale(1.1);
	}

	.nav-btn:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}

	.nav-prev {
		left: 2rem;
	}

	.nav-next {
		right: 2rem;
	}

	.photo-info {
		width: 100%;
		max-width: 800px;
		background: rgba(0, 0, 0, 0.6);
		backdrop-filter: blur(8px);
		border-radius: var(--radius-lg);
		padding: 1rem 1.5rem;
		margin-top: 1.5rem;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 2rem;
	}

	.info-content {
		display: flex;
		gap: 2rem;
		flex: 1;
	}

	.info-row {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.info-label {
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.6);
		text-transform: uppercase;
		font-weight: 600;
	}

	.info-value {
		font-size: 0.875rem;
		color: white;
	}

	.info-value.username {
		color: var(--color-primary);
		font-weight: 500;
	}

	.info-actions {
		display: flex;
		gap: 0.75rem;
	}

	.btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.625rem 1rem;
		border: none;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.btn-delete {
		background: var(--color-error, #ef4444);
		color: white;
	}

	.btn-delete:hover:not(:disabled) {
		background: #dc2626;
	}

	.btn-delete:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	@media (max-width: 768px) {
		.photo-viewer {
			padding: 3rem 1rem 1rem;
		}

		.nav-btn {
			width: 2.5rem;
			height: 2.5rem;
		}

		.nav-prev {
			left: 0.5rem;
		}

		.nav-next {
			right: 0.5rem;
		}

		.photo-info {
			flex-direction: column;
			gap: 1rem;
			align-items: stretch;
			padding: 1rem;
		}

		.info-content {
			flex-direction: column;
			gap: 0.75rem;
		}

		.info-actions {
			width: 100%;
		}

		.btn {
			flex: 1;
			justify-content: center;
		}

		.photo-container {
			max-height: calc(100vh - 15rem);
			max-height: calc(100dvh - 15rem);
		}
	}
</style>
