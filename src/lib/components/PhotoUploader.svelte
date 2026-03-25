<script lang="ts">
	import { uploadPhoto } from '$lib/api';

	interface UploadedPhoto {
		id: string;
		url: string;
		file?: File;
	}

	interface Props {
		maxFiles?: number;
		onUpload: (photos: UploadedPhoto[]) => void;
	}

	let { maxFiles = 3, onUpload }: Props = $props();

	let photos = $state<UploadedPhoto[]>([]);
	let uploading = $state(false);
	let error = $state<string | null>(null);
	let fileInput: HTMLInputElement;

	/**
	 * Compress an image file before upload
	 * - Resizes to max 1920px on longest side
	 * - Compresses to JPEG with 0.85 quality
	 * - Reduces file size significantly while maintaining visual quality
	 */
	async function compressImage(file: File): Promise<File> {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();

			reader.onload = (e) => {
				const img = new Image();

				img.onload = () => {
					// Calculate new dimensions (max 1920px on longest side)
					const maxDimension = 1920;
					let width = img.width;
					let height = img.height;

					if (width > maxDimension || height > maxDimension) {
						if (width > height) {
							height = Math.round((height * maxDimension) / width);
							width = maxDimension;
						} else {
							width = Math.round((width * maxDimension) / height);
							height = maxDimension;
						}
					}

					// Create canvas and draw resized image
					const canvas = document.createElement('canvas');
					canvas.width = width;
					canvas.height = height;
					const ctx = canvas.getContext('2d');

					if (!ctx) {
						reject(new Error('Failed to get canvas context'));
						return;
					}

					ctx.drawImage(img, 0, 0, width, height);

					// Convert to blob with compression
					canvas.toBlob(
						(blob) => {
							if (!blob) {
								reject(new Error('Failed to compress image'));
								return;
							}

							// Create new File from blob
							const compressedFile = new File(
								[blob],
								file.name.replace(/\.[^.]+$/, '.jpg'), // Change extension to .jpg
								{ type: 'image/jpeg' }
							);

							resolve(compressedFile);
						},
						'image/jpeg',
						0.85 // 85% quality - good balance of size and quality
					);
				};

				img.onerror = () => reject(new Error('Failed to load image'));
				img.src = e.target?.result as string;
			};

			reader.onerror = () => reject(new Error('Failed to read file'));
			reader.readAsDataURL(file);
		});
	}

	async function handleFileSelect(event: Event) {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files || []);

		if (photos.length + files.length > maxFiles) {
			error = `Maximum ${maxFiles} photos allowed`;
			return;
		}

		error = null;
		uploading = true;

		try {
			for (const file of files) {
				// Compress image before upload
				const compressedFile = await compressImage(file);

				// Validate compressed file size (should be well under 5MB after compression)
				const maxSizeBytes = 5 * 1024 * 1024;
				if (compressedFile.size > maxSizeBytes) {
					error = `File too large even after compression. Please choose a smaller image.`;
					continue;
				}

				const result = await uploadPhoto(compressedFile);
				photos = [...photos, { id: result.id, url: result.url, file: compressedFile }];
			}
			onUpload(photos);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Upload failed';
		} finally {
			uploading = false;
			input.value = '';
		}
	}

	function removePhoto(id: string) {
		photos = photos.filter(p => p.id !== id);
		onUpload(photos);
	}
</script>

<div class="photo-uploader">
	<div class="photos-grid">
		{#each photos as photo}
			<div class="photo-preview">
				<img src={photo.url} alt="Preview" />
				<button class="remove-btn" onclick={() => removePhoto(photo.id)} aria-label="Remove photo">
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M12 4L4 12M4 4l8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					</svg>
				</button>
			</div>
		{/each}

		{#if photos.length < maxFiles}
			<button class="add-photo-btn" onclick={() => fileInput.click()} disabled={uploading}>
				{#if uploading}
					<svg class="spinner" width="24" height="24" viewBox="0 0 24 24" fill="none">
						<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" opacity="0.3"/>
						<path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					</svg>
				{:else}
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					</svg>
				{/if}
				<span>{uploading ? 'Uploading...' : 'Add Photo'}</span>
			</button>
		{/if}
	</div>

	<input
		bind:this={fileInput}
		type="file"
		accept="image/jpeg,image/png,image/webp,image/gif"
		capture="environment"
		multiple
		hidden
		onchange={handleFileSelect}
	/>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	<p class="hint">{photos.length}/{maxFiles} photos • Auto-compressed before upload</p>
</div>

<style>
	.photo-uploader {
		width: 100%;
	}

	.photos-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
		gap: 0.75rem;
	}

	.photo-preview {
		position: relative;
		aspect-ratio: 4/3;
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.photo-preview img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.remove-btn {
		position: absolute;
		top: 0.25rem;
		right: 0.25rem;
		width: 24px;
		height: 24px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(0, 0, 0, 0.6);
		border: none;
		border-radius: 50%;
		color: white;
		cursor: pointer;
	}

	.remove-btn:hover {
		background: rgba(239, 68, 68, 0.9);
	}

	.add-photo-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		aspect-ratio: 4/3;
		border: 2px dashed var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg-secondary);
		color: var(--color-text-secondary);
		font-size: 0.75rem;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.add-photo-btn:hover:not(:disabled) {
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.add-photo-btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.spinner {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	.error {
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--color-danger);
	}

	.hint {
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}
</style>
