<script lang="ts">
	import PhotoViewer from '$lib/components/PhotoViewer.svelte';
	import { formatDate } from '$lib/utils/formatters';
	import type { PageData } from '../$types';

	interface Props {
		photos: PageData['photos'];
		photoViewerOpen: boolean;
		photoViewerIndex: number;
		user: PageData['user'];
		onDeletePhoto: (photoId: string) => void;
		onOpenPhotoViewer: (index: number) => void;
		onClosePhotoViewer: () => void;
		onHandlePhotoDelete: (photoId: string) => Promise<void>;
	}

	let {
		photos,
		photoViewerOpen,
		photoViewerIndex,
		user,
		onDeletePhoto,
		onOpenPhotoViewer,
		onClosePhotoViewer,
		onHandlePhotoDelete
	}: Props = $props();

	let photoViewerPhotos = $derived(
		photos.map(photo => ({
			id: photo.id,
			url: `/storage/photos/${photo.filename}`,
			uploadedAt: photo.uploadedAt,
			closureId: photo.closureId ?? undefined,
			closureName: photo.closureLocation || 'Unknown location'
		}))
	);
</script>

<div class="photos-section">
	<div class="photo-grid">
		{#each photos as photo, i}
			<div class="photo-card">
				<button class="photo-img-btn" onclick={() => onOpenPhotoViewer(i)}>
					<img src="/storage/photos/{photo.filename}" alt="Road closure" class="photo-img" />
				</button>
				<div class="photo-info">
					<div class="photo-details">
						{#if photo.closureLocation}
							<a href="/closure/{photo.closureId}" class="photo-closure-link">
								{photo.closureLocation}
							</a>
						{:else}
							<span class="photo-no-closure">No closure</span>
						{/if}
						<span class="photo-size">{Math.round(photo.filesize / 1024)} KB</span>
						<span class="photo-date">{formatDate(photo.uploadedAt)}</span>
					</div>
					<button
						class="btn btn-sm"
						style="background: #dc2626; color: white;"
						onclick={() => onDeletePhoto(photo.id)}
					>
						Delete
					</button>
				</div>
			</div>
		{/each}
	</div>
	{#if photos.length === 0}
		<p class="empty-state">No photos found.</p>
	{/if}
</div>

{#if photoViewerOpen && photoViewerPhotos.length > 0}
	<PhotoViewer
		photos={photoViewerPhotos}
		initialIndex={photoViewerIndex}
		onClose={onClosePhotoViewer}
		onDelete={onHandlePhotoDelete}
		canDelete={true}
		user={user}
	/>
{/if}

<style>
	.photos-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		overflow-x: hidden;
		width: 100%;
	}

	.photo-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
	}

	@media (min-width: 481px) {
		.photo-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (min-width: 769px) {
		.photo-grid {
			grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		}
	}

	.photo-card {
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.photo-img-btn {
		width: 100%;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		display: block;
		transition: opacity 0.2s ease;
	}

	.photo-img-btn:hover {
		opacity: 0.8;
	}

	.photo-img {
		width: 100%;
		height: 200px;
		object-fit: cover;
		display: block;
	}

	.photo-info {
		padding: 0.75rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.5rem;
	}

	.photo-details {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		flex: 1;
	}

	.photo-closure-link {
		font-weight: 500;
		font-size: 0.875rem;
		color: var(--color-primary);
		word-break: break-word;
		overflow-wrap: break-word;
	}

	.photo-no-closure {
		font-size: 0.875rem;
		color: var(--color-text-muted);
	}

	.photo-size,
	.photo-date {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.empty-state {
		padding: 2rem;
		text-align: center;
		color: var(--color-text-secondary);
	}

	@media (max-width: 480px) {
		.photo-info {
			padding: 0.625rem;
			flex-direction: column;
			align-items: stretch;
		}

		.photo-info .btn {
			width: 100%;
			min-height: 44px;
		}
	}
</style>
