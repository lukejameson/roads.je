<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import type { ClosureType, Severity } from '$lib/types';
	import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS } from '$lib/types';
	import PhotoUploader from './PhotoUploader.svelte';
	import { trackEvent } from '$lib/utils/analytics';

	interface SubmitData {
		location_name: string;
		lat: number;
		lng: number;
		type: ClosureType;
		severity: Severity;
		description: string;
		start_time: string;
		end_time: string;
		photo_ids: string[];
		share_username: boolean;
	}

	interface Props {
		location: { lng: number; lat: number } | null;
		onSubmit: (data: SubmitData) => Promise<void>;
		onCancel: () => void;
		user?: { username?: string | null } | null;
		onDateRangeChange?: (startTime: string, endTime: string) => void;
	}

	let { location, onSubmit, onCancel, user, onDateRangeChange }: Props = $props();

	let locationName = $state('');
	let type = $state<ClosureType>('accident');
	let severity = $state<Severity>('medium');
	let description = $state('');

	// Datetime values
	let startTime = $state(new Date().toISOString().slice(0, 16));
	let endTime = $state('');

	// Get current datetime in YYYY-MM-DDTHH:mm format for min attribute
	const now = new Date().toISOString().slice(0, 16);

	let photoIds = $state<string[]>([]);
	let shareUsername = $state(true);
	let submitting = $state(false);
	let error = $state<string | null>(null);

	// Flatpickr instances and input refs
	let startInput: HTMLInputElement;
	let endInput: HTMLInputElement;
	let startPicker: { destroy: () => void } | null = null;
	let endPicker: { destroy: () => void } | null = null;

	const types: ClosureType[] = ['accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other'];
	const severities: Severity[] = ['low', 'medium', 'high'];

	// Detect if device supports touch (likely mobile)
	function isTouchDevice(): boolean {
		if (!browser) return false;
		return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
	}

	onMount(() => {
		const isTouch = isTouchDevice();

		if (isTouch) {
			// On mobile/touch devices, use native datetime-local inputs
			startInput.type = 'datetime-local';
			startInput.value = startTime;
			startInput.min = now;
			endInput.type = 'datetime-local';
			endInput.value = endTime;
			endInput.min = now;

			// Listen for native input changes
			const handleStartChange = (e: Event) => {
				startTime = (e.target as HTMLInputElement).value;
			};
			const handleEndChange = (e: Event) => {
				endTime = (e.target as HTMLInputElement).value;
			};

			startInput.addEventListener('change', handleStartChange);
			endInput.addEventListener('change', handleEndChange);

			return () => {
				startInput.removeEventListener('change', handleStartChange);
				endInput.removeEventListener('change', handleEndChange);
			};
		} else {
			// On desktop, dynamically import Flatpickr for better UX
			(async () => {
				const [flatpickrModule] = await Promise.all([
					import('flatpickr'),
					import('flatpickr/dist/flatpickr.min.css')
				]);
				const flatpickr = flatpickrModule.default;

				const config = {
					enableTime: true,
					dateFormat: 'Y-m-d H:i',
					time_24hr: true,
					allowInput: true,
					minDate: new Date()
				};

				startPicker = flatpickr(startInput, {
					...config,
					defaultDate: new Date(),
					onChange: (selectedDates: Date[]) => {
						if (selectedDates[0]) {
							startTime = formatDateForInput(selectedDates[0]);
						}
					}
				});

				endPicker = flatpickr(endInput, {
					...config,
					onChange: (selectedDates: Date[]) => {
						if (selectedDates[0]) {
							endTime = formatDateForInput(selectedDates[0]);
						} else {
							endTime = '';
						}
					}
				});
			})();

			return () => {
				startPicker?.destroy();
				endPicker?.destroy();
			};
		}
	});

	function formatDateForInput(date: Date): string {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		const hours = String(date.getHours()).padStart(2, '0');
		const minutes = String(date.getMinutes()).padStart(2, '0');
		return `${year}-${month}-${day}T${hours}:${minutes}`;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();

		if (!location) {
			error = 'Please select a location on the map';
			return;
		}

		if (!locationName.trim()) {
			error = 'Please enter a location name';
			return;
		}

		error = null;
		submitting = true;

		try {
			await onSubmit({
				location_name: locationName.trim(),
				lat: location.lat,
				lng: location.lng,
				type,
				severity,
				description: description.trim(),
				start_time: new Date(startTime).toISOString(),
				end_time: endTime ? new Date(endTime).toISOString() : '',
				photo_ids: photoIds,
				share_username: shareUsername && !!user?.username
			});

			// Track successful report submission
			trackEvent('report-submitted', {
				type,
				severity,
				has_photos: photoIds.length > 0,
				has_description: description.trim().length > 0
			});
		} catch (e) {
			error = e instanceof Error ? e.message : 'Submission failed';
			trackEvent('report-submit-error');
		} finally {
			submitting = false;
		}
	}

	function handlePhotosUpload(photos: { id: string }[]) {
		photoIds = photos.map(p => p.id);
		// Track photo uploads
		if (photos.length > 0) {
			trackEvent('photos-uploaded', { count: photos.length });
		}
	}

	// Notify parent when date range changes
	$effect(() => {
		onDateRangeChange?.(startTime, endTime);
	});
</script>

<form class="submit-form" onsubmit={handleSubmit}>
	<div class="form-group">
		<label class="label" for="location-name">Location Name *</label>
		<input
			id="location-name"
			class="input"
			type="text"
			bind:value={locationName}
			placeholder="e.g., Les Banques near Havelet Bay"
			required
		/>
	</div>

	<div class="form-group">
		<span class="label">Selected Location</span>
		{#if location}
			<p class="location-display">
				{location.lat.toFixed(6)}, {location.lng.toFixed(6)}
			</p>
		{:else}
			<p class="location-hint">Click on the map to select a location</p>
		{/if}
	</div>

	<div class="form-row">
		<div class="form-group">
			<label class="label" for="type">Type *</label>
			<select id="type" class="input" bind:value={type} required>
				{#each types as t}
					<option value={t}>{CLOSURE_TYPE_LABELS[t]}</option>
				{/each}
			</select>
		</div>

		<div class="form-group">
			<label class="label" for="severity">Severity *</label>
			<select id="severity" class="input" bind:value={severity} required>
				{#each severities as s}
					<option value={s}>{SEVERITY_LABELS[s]}</option>
				{/each}
			</select>
		</div>
	</div>

	<div class="form-group">
		<label class="label" for="description">Description</label>
		<textarea
			id="description"
			class="input"
			bind:value={description}
			placeholder="Provide details about the closure..."
			rows="3"
		></textarea>
	</div>

	<div class="form-row">
		<div class="form-group">
			<label class="label" for="start-datetime">Start Date & Time *</label>
			<input
				bind:this={startInput}
				id="start-datetime"
				class="input datetime-input"
				type="text"
				placeholder="Select date & time"
				required
			/>
		</div>

		<div class="form-group">
			<label class="label" for="end-datetime">Expected End (optional)</label>
			<input
				bind:this={endInput}
				id="end-datetime"
				class="input datetime-input"
				type="text"
				placeholder="Select date & time"
			/>
		</div>
	</div>

	<div class="form-group">
		<span class="label">Photos (optional)</span>
		<PhotoUploader maxFiles={3} onUpload={handlePhotosUpload} />
	</div>

	{#if user?.username}
		<div class="form-group checkbox-group">
			<label class="checkbox-label">
				<input type="checkbox" bind:checked={shareUsername} />
				<span>Show my username (@{user.username}) on this report</span>
			</label>
		</div>
	{/if}

	{#if error}
		<p class="error-text">{error}</p>
	{/if}

	<div class="form-actions">
		<button type="button" class="btn btn-secondary" onclick={onCancel} disabled={submitting}>
			Cancel
		</button>
		<button type="submit" class="btn btn-primary" disabled={submitting || !location}>
			{submitting ? 'Submitting...' : 'Submit Report'}
		</button>
	</div>
</form>

<style>
	.submit-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.form-group {
		display: flex;
		flex-direction: column;
	}

	.form-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		min-width: 0; /* Allow grid items to shrink below min-content */
	}

	.form-row > * {
		min-width: 0; /* Ensure children can shrink */
	}

	/* Datetime input */
	.datetime-input {
		cursor: pointer;
	}

	.location-display {
		margin: 0;
		padding: 0.5rem 0.75rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-md);
		font-family: monospace;
		font-size: 0.875rem;
	}

	.location-hint {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-text-muted);
		font-style: italic;
	}

	textarea.input {
		resize: vertical;
		min-height: 80px;
	}

	.checkbox-group {
		padding: 0.75rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}

	.checkbox-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		cursor: pointer;
		font-size: 0.875rem;
	}

	.checkbox-label input[type="checkbox"] {
		width: 1rem;
		height: 1rem;
		cursor: pointer;
	}

	.form-actions {
		display: flex;
		gap: 0.75rem;
		justify-content: flex-end;
		padding-top: 0.5rem;
	}

	@media (max-width: 480px) {
		.form-row {
			grid-template-columns: 1fr;
		}

		.form-actions {
			flex-direction: column-reverse;
		}

		.form-actions button {
			width: 100%;
		}
	}
</style>
