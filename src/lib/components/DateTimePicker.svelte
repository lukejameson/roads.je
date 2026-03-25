<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';

	interface Props {
		value: string;
		onChange: (value: string) => void;
		placeholder?: string;
		enableTime?: boolean;
		label?: string;
		maxDate?: string;
		minDate?: string;
	}

	let { value, onChange, placeholder = 'Select date', enableTime = false, label, maxDate, minDate }: Props = $props();

	let inputElement: HTMLInputElement;
	let picker: { destroy: () => void; setDate: (date: string | Date) => void } | null = null;

	// Detect if device supports touch (likely mobile)
	function isTouchDevice(): boolean {
		if (!browser) return false;
		return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
	}

	onMount(() => {
		const isTouch = isTouchDevice();

		if (isTouch) {
			// On mobile/touch devices, use native inputs
			inputElement.type = enableTime ? 'datetime-local' : 'date';
			inputElement.value = value;

			// Set min date if provided
			if (minDate) {
				inputElement.min = minDate;
			}

			// Set max date if provided
			if (maxDate) {
				inputElement.max = maxDate;
			}

			// Listen for native input changes
			const handleChange = (e: Event) => {
				onChange((e.target as HTMLInputElement).value);
			};

			inputElement.addEventListener('change', handleChange);

			return () => {
				inputElement.removeEventListener('change', handleChange);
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
					enableTime,
					dateFormat: enableTime ? 'Y-m-d H:i' : 'Y-m-d',
					time_24hr: true,
					allowInput: true,
					minDate: minDate || undefined,
					maxDate: maxDate || undefined,
					onChange: (selectedDates: Date[]) => {
						if (selectedDates.length > 0) {
							const date = selectedDates[0];
							if (enableTime) {
								// Format as YYYY-MM-DDTHH:mm for datetime-local compatibility
								const formatted = date.toISOString().slice(0, 16);
								onChange(formatted);
							} else {
								// Format as YYYY-MM-DD
								const formatted = date.toISOString().split('T')[0];
								onChange(formatted);
							}
						}
					}
				};

				picker = flatpickr(inputElement, config);

				// Set initial value if provided
				if (value) {
					picker.setDate(value);
				}
			})();

			return () => {
				if (picker) picker.destroy();
			};
		}
	});
</script>

{#if label}
	<label class="date-picker-label">
		<span class="label-text">{label}</span>
		<input
			bind:this={inputElement}
			type="text"
			{placeholder}
			{value}
			class="date-picker-input"
		/>
	</label>
{:else}
	<input
		bind:this={inputElement}
		type="text"
		{placeholder}
		{value}
		class="date-picker-input"
	/>
{/if}

<style>
	.date-picker-label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		width: 100%;
	}

	.label-text {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		font-weight: 500;
	}

	.date-picker-input {
		width: 100%;
		padding: 0.375rem 0.5rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text);
		font-size: 0.8125rem;
		box-sizing: border-box;
		font-family: inherit;
	}

	.date-picker-input:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	/* Flatpickr disabled date styling - grayed out but visible */
	:global(.flatpickr-day.flatpickr-disabled),
	:global(.flatpickr-day.flatpickr-disabled:hover) {
		color: rgba(128, 128, 128, 0.4) !important;
		background: transparent !important;
		cursor: not-allowed !important;
		opacity: 1 !important;
		visibility: visible !important;
	}

	:global(.flatpickr-day.prevMonthDay.flatpickr-disabled),
	:global(.flatpickr-day.nextMonthDay.flatpickr-disabled) {
		color: rgba(128, 128, 128, 0.2) !important;
	}

	@media (max-width: 767px) {
		.date-picker-input {
			padding: 0.75rem 1rem;
			font-size: 16px;
			min-height: 48px;
		}
	}
</style>
