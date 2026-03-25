<script lang="ts">
	import PhotoUploader from '$lib/components/PhotoUploader.svelte';
	import { CLOSURE_TYPE_LABELS, CLOSURE_TYPE_COLORS, type ClosureType } from '$lib/types';

	interface Props {
		location: { lat: number; lng: number };
		locationName: string;
		onSubmit: (data: any) => Promise<void>;
		user: { username?: string | null };
		submitting: boolean;
	}

	let { location, locationName, onSubmit, user, submitting }: Props = $props();

	// Form state
	let selectedType = $state<ClosureType | null>(null);
	let description = $state('');
	let photoIds = $state<string[]>([]);
	let editingLocationName = $state(false);
	let customLocationName = $state('');
	let submitError = $state<string | null>(null);

	// Set initial location name
	$effect(() => {
		if (!customLocationName) {
			customLocationName = locationName;
		}
	});

	function selectType(type: ClosureType) {
		selectedType = type;
	}

	function handlePhotosUpload(photos: { id: string; url: string }[]) {
		photoIds = photos.map(p => p.id);
	}

	async function handleSubmit() {
		if (!selectedType) {
			submitError = 'Please select a closure type';
			return;
		}

		submitError = null;

		const formData = {
			location_name: customLocationName || locationName,
			lat: location.lat,
			lng: location.lng,
			type: selectedType,
			severity: 'medium', // Smart default
			description: description || null,
			start_time: new Date().toISOString(),
			end_time: null, // Unknown
			photo_ids: photoIds,
			share_username: !!user.username // Default to true if user has username
		};

		try {
			await onSubmit(formData);
		} catch (e: any) {
			submitError = e.message || 'Failed to submit report. Please try again.';
		}
	}
</script>

<div class="quick-report-form">
	<div class="form-card">
		<!-- Location Display -->
		<div class="form-section">
			<h3>Location</h3>
			{#if editingLocationName}
				<div class="location-edit">
					<input
						type="text"
						bind:value={customLocationName}
						placeholder="Enter location name"
						class="location-input"
					/>
					<button
						type="button"
						class="btn-icon"
						onclick={() => editingLocationName = false}
					>
						✓
					</button>
				</div>
			{:else}
				<div class="location-display">
					<span class="location-name">{customLocationName || locationName}</span>
					<button
						type="button"
						class="btn-icon"
						onclick={() => editingLocationName = true}
						title="Edit location name"
					>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M11.333 2.667a1.886 1.886 0 0 1 2.667 2.667L4.667 14.667H2v-2.667L11.333 2.667Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
						</svg>
					</button>
				</div>
				<p class="location-coords">{location.lat.toFixed(6)}, {location.lng.toFixed(6)}</p>
			{/if}
		</div>

		<!-- Type Selection -->
		<div class="form-section">
			<h3>What's happening? <span class="required">*</span></h3>
			<div class="type-grid">
				{#each Object.entries(CLOSURE_TYPE_LABELS) as [type, label]}
					<button
						type="button"
						class="type-button"
						class:selected={selectedType === type}
						style="--type-color: {CLOSURE_TYPE_COLORS[type as ClosureType]}"
						onclick={() => selectType(type as ClosureType)}
					>
						<div class="type-icon" style="background-color: {CLOSURE_TYPE_COLORS[type as ClosureType]}"></div>
						<span class="type-label">{label}</span>
					</button>
				{/each}
			</div>
		</div>

		<!-- Description -->
		<div class="form-section">
			<h3>Description (optional)</h3>
			<textarea
				bind:value={description}
				placeholder="What's happening? (optional)"
				rows="3"
				class="description-textarea"
			></textarea>
		</div>

		<!-- Photos -->
		<div class="form-section">
			<h3>Photos (optional)</h3>
			<PhotoUploader maxFiles={3} onUpload={handlePhotosUpload} />
		</div>

		<!-- Error Message -->
		{#if submitError}
			<div class="error-message">
				{submitError}
			</div>
		{/if}
	</div>

	<!-- Submit Button (fixed at bottom on mobile) -->
	<div class="submit-container">
		<button
			type="button"
			class="btn-submit"
			disabled={!selectedType || submitting}
			onclick={handleSubmit}
		>
			{#if submitting}
				Submitting...
			{:else}
				Submit Report
			{/if}
		</button>
	</div>
</div>

<style>
	.quick-report-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding-bottom: 6rem; /* Space for fixed submit button */
	}

	.form-card {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-md);
		padding: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.form-section {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.form-section h3 {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.required {
		color: var(--color-error, #ef4444);
	}

	/* Location */
	.location-display {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}

	.location-name {
		flex: 1;
		font-size: 0.875rem;
		color: var(--color-text);
	}

	.location-coords {
		margin: 0.25rem 0 0;
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		font-family: monospace;
	}

	.location-edit {
		display: flex;
		gap: 0.5rem;
	}

	.location-input {
		flex: 1;
		padding: 0.75rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		background: var(--color-bg);
		color: var(--color-text);
	}

	.btn-icon {
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.btn-icon:hover,
	.btn-icon:active {
		background: var(--color-bg-secondary);
		color: var(--color-text);
	}

	/* Type Selection */
	.type-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 0.75rem;
	}

	.type-button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 1rem;
		min-height: 80px;
		background: var(--color-bg);
		border: 2px solid var(--color-border);
		border-radius: var(--radius-lg);
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.type-button:hover {
		border-color: var(--type-color);
		background: color-mix(in srgb, var(--type-color) 5%, var(--color-bg));
	}

	.type-button.selected {
		border-color: var(--type-color);
		background: color-mix(in srgb, var(--type-color) 10%, var(--color-bg));
	}

	.type-icon {
		width: 32px;
		height: 32px;
		border-radius: 50%;
	}

	.type-label {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text);
		text-align: center;
	}

	/* Description */
	.description-textarea {
		width: 100%;
		padding: 0.75rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-family: inherit;
		background: var(--color-bg);
		color: var(--color-text);
		resize: vertical;
		min-height: 80px;
	}

	.description-textarea:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	/* Error Message */
	.error-message {
		padding: 0.75rem 1rem;
		background: color-mix(in srgb, var(--color-error, #ef4444) 10%, var(--color-bg));
		border: 1px solid var(--color-error, #ef4444);
		border-radius: var(--radius-md);
		color: var(--color-error, #ef4444);
		font-size: 0.875rem;
	}

	/* Submit Button */
	.submit-container {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		padding: 1rem;
		padding-bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
		background: var(--color-bg);
		border-top: 1px solid var(--color-border);
		z-index: 10;
	}

	.btn-submit {
		width: 100%;
		max-width: 600px;
		margin: 0 auto;
		display: block;
		padding: 0.875rem 1.5rem;
		min-height: 48px;
		background: var(--color-primary);
		color: white;
		border: none;
		border-radius: var(--radius-md);
		font-size: 1rem;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.btn-submit:hover:not(:disabled) {
		background: var(--color-primary-hover);
		transform: translateY(-1px);
		box-shadow: var(--shadow-md);
	}

	.btn-submit:disabled {
		background: var(--color-border);
		color: var(--color-text-secondary);
		cursor: not-allowed;
	}

	@media (min-width: 480px) {
		.type-grid {
			grid-template-columns: repeat(3, 1fr);
		}

		.type-button {
			min-height: 100px;
		}
	}

	@media (max-width: 768px) {
		.form-card {
			padding: 1.25rem;
		}

		.quick-report-form {
			padding-bottom: 5rem;
		}
	}
</style>
