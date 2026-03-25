<script lang="ts">
	import { getCurrentTime, setDebugTime, getDebugTime } from '$lib/utils/timecheck';

	interface Props {
		onTimeChange?: () => void;
	}

	let { onTimeChange }: Props = $props();

	let currentTime = $state(getCurrentTime());
	let debugTime = $state(getDebugTime());
	let inputValue = $state('');

	// Update current time every second
	$effect(() => {
		const interval = setInterval(() => {
			currentTime = getCurrentTime();
			debugTime = getDebugTime();
		}, 1000);

		return () => clearInterval(interval);
	});

	function formatDateTime(date: Date): string {
		return date.toLocaleString('en-GB', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
	}

	function toDatetimeLocalString(date: Date): string {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		const hours = String(date.getHours()).padStart(2, '0');
		const minutes = String(date.getMinutes()).padStart(2, '0');
		return `${year}-${month}-${day}T${hours}:${minutes}`;
	}

	function applyDebugTime() {
		if (!inputValue) return;

		const date = new Date(inputValue);
		if (isNaN(date.getTime())) {
			alert('Invalid date/time');
			return;
		}

		setDebugTime(date);
		currentTime = getCurrentTime();
		debugTime = getDebugTime();
		onTimeChange?.();
	}

	function resetToRealTime() {
		setDebugTime(null);
		currentTime = getCurrentTime();
		debugTime = getDebugTime();
		inputValue = '';
		onTimeChange?.();
	}

	function setPreset(hours: number, minutes: number = 0) {
		const now = new Date();
		now.setHours(hours, minutes, 0, 0);
		inputValue = toDatetimeLocalString(now);
		applyDebugTime();
	}
</script>

<div class="time-debugger">
	<h3>Time Debugger (Admin Only)</h3>

	<div class="current-time">
		<p class="label">Current Time:</p>
		<p class="time">
			{formatDateTime(currentTime)}
			{#if debugTime}
				<span class="override-badge">Override Active</span>
			{/if}
		</p>
	</div>

	<div class="controls">
		<div class="input-group">
			<label for="debug-time-input">Override Time:</label>
			<input
				id="debug-time-input"
				type="datetime-local"
				bind:value={inputValue}
				class="time-input"
			/>
		</div>

		<div class="button-group">
			<button onclick={applyDebugTime} class="btn btn-primary" disabled={!inputValue}>
				Apply
			</button>
			<button onclick={resetToRealTime} class="btn btn-secondary" disabled={!debugTime}>
				Reset to Real Time
			</button>
		</div>

		<div class="presets">
			<p class="label">Quick Presets:</p>
			<div class="preset-buttons">
				<button onclick={() => setPreset(9, 0)} class="btn btn-preset">
					9 AM Today
				</button>
				<button onclick={() => setPreset(17, 0)} class="btn btn-preset">
					5 PM Today
				</button>
				<button onclick={() => setPreset(22, 0)} class="btn btn-preset">
					10 PM Today
				</button>
			</div>
		</div>
	</div>

	<div class="help-text">
		<p>Use this tool to test how closures appear at different times. The override persists across page reloads.</p>
	</div>
</div>

<style>
	.time-debugger {
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		padding: 1.5rem;
		margin-bottom: 2rem;
	}

	h3 {
		margin: 0 0 1rem;
		font-size: 1.125rem;
		color: var(--color-text);
	}

	.current-time {
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
		padding: 1rem;
		margin-bottom: 1.5rem;
	}

	.label {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text-secondary);
		margin: 0 0 0.5rem;
	}

	.time {
		font-size: 1.125rem;
		font-weight: 600;
		font-family: 'Monaco', 'Courier New', monospace;
		color: var(--color-text);
		margin: 0;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.override-badge {
		display: inline-block;
		padding: 0.25rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 600;
		font-family: system-ui, -apple-system, sans-serif;
		background: #f59e0b;
		color: white;
		border-radius: var(--radius-sm);
		text-transform: uppercase;
	}

	.controls {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.input-group {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.input-group label {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text-secondary);
	}

	.time-input {
		padding: 0.625rem;
		font-size: 1rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
		background: var(--color-bg);
		color: var(--color-text);
		font-family: 'Monaco', 'Courier New', monospace;
	}

	.time-input:focus {
		outline: none;
		border-color: var(--color-primary);
		box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
	}

	.button-group {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.btn {
		padding: 0.625rem 1.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		border: none;
		border-radius: var(--radius-sm);
		cursor: pointer;
		transition: all 0.2s;
		min-height: 44px; /* Mobile-first: minimum touch target */
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-primary {
		background: var(--color-primary);
		color: white;
	}

	.btn-primary:hover:not(:disabled) {
		background: #2563eb;
	}

	.btn-secondary {
		background: var(--color-bg-secondary);
		color: var(--color-text);
		border: 1px solid var(--color-border);
	}

	.btn-secondary:hover:not(:disabled) {
		background: var(--color-border);
	}

	.presets {
		margin-top: 0.5rem;
	}

	.preset-buttons {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.btn-preset {
		padding: 0.5rem 1rem;
		font-size: 0.875rem;
		background: var(--color-bg);
		color: var(--color-text);
		border: 1px solid var(--color-border);
		min-height: 44px; /* Mobile-first: minimum touch target */
	}

	.btn-preset:hover {
		background: var(--color-bg-secondary);
		border-color: var(--color-primary);
	}

	.help-text {
		margin-top: 1.5rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}

	.help-text p {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
		margin: 0;
		line-height: 1.5;
	}

	/* Mobile-first responsive adjustments */
	@media (min-width: 768px) {
		.button-group {
			flex-wrap: nowrap;
		}

		.preset-buttons {
			flex-wrap: nowrap;
		}
	}
</style>
