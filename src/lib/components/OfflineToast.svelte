<script lang="ts">
	import { onMount } from 'svelte';
	import { isOnline, pendingCount, failedSubmissions, clearFailedSubmission, clearAllFailedSubmissions } from '$lib/offline';

	let visible = $state(false);
	let message = $state('');
	let toastType = $state<'offline' | 'online' | 'synced' | 'error'>('offline');
	let hideTimeout: ReturnType<typeof setTimeout> | null = null;

	// Track previous online state to detect changes
	let wasOnline = $state(true);
	let prevPendingCount = $state(0);
	let prevFailedCount = $state(0);

	// Friendly names for submission types
	const TYPE_NAMES: Record<string, string> = {
		closure: 'Road report',
		vote: 'Vote',
		photo: 'Photo upload',
		comment: 'Comment',
		comment_delete: 'Comment deletion',
		comment_report: 'Comment report',
		photo_delete: 'Photo deletion',
		contact: 'Contact message'
	};

	onMount(() => {
		wasOnline = $isOnline;
		prevPendingCount = $pendingCount;
		prevFailedCount = $failedSubmissions.length;
	});

	// React to online state changes
	$effect(() => {
		const currentlyOnline = $isOnline;
		const currentPending = $pendingCount;

		// Detect offline -> online transition
		if (!wasOnline && currentlyOnline) {
			showToast('Back online', 'online');
		}
		// Detect online -> offline transition
		else if (wasOnline && !currentlyOnline) {
			showToast('You are offline', 'offline');
		}
		// Detect pending items synced
		else if (currentlyOnline && prevPendingCount > 0 && currentPending === 0) {
			showToast('All items synced', 'synced');
		}

		wasOnline = currentlyOnline;
		prevPendingCount = currentPending;
	});

	// React to failed submissions
	$effect(() => {
		const failed = $failedSubmissions;

		// Show toast for new failures
		if (failed.length > prevFailedCount && failed.length > 0) {
			const latest = failed[failed.length - 1];
			const typeName = TYPE_NAMES[latest.type] || latest.type;
			showToast(`${typeName} failed to sync`, 'error', 6000);
		}

		prevFailedCount = failed.length;
	});

	function showToast(msg: string, type: 'offline' | 'online' | 'synced' | 'error', duration = 3000) {
		// Clear any existing timeout
		if (hideTimeout) {
			clearTimeout(hideTimeout);
		}

		message = msg;
		toastType = type;
		visible = true;

		// Auto-hide after specified duration
		hideTimeout = setTimeout(() => {
			visible = false;
		}, duration);
	}

	function dismiss() {
		visible = false;
		if (hideTimeout) {
			clearTimeout(hideTimeout);
		}
		// Clear failed submissions when dismissing error toast
		if (toastType === 'error') {
			clearAllFailedSubmissions();
		}
	}
</script>

{#if visible}
	<div
		class="offline-toast {toastType}"
		role="alert"
		aria-live="assertive"
	>
		<span class="toast-icon">
			{#if toastType === 'offline'}
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<line x1="1" y1="1" x2="23" y2="23"/>
					<path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
					<path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
					<path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
					<path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
					<path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
					<line x1="12" y1="20" x2="12.01" y2="20"/>
				</svg>
			{:else if toastType === 'online'}
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M5 12.55a11 11 0 0 1 14.08 0"/>
					<path d="M1.42 9a16 16 0 0 1 21.16 0"/>
					<path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
					<line x1="12" y1="20" x2="12.01" y2="20"/>
				</svg>
			{:else if toastType === 'error'}
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<circle cx="12" cy="12" r="10"/>
					<line x1="12" y1="8" x2="12" y2="12"/>
					<line x1="12" y1="16" x2="12.01" y2="16"/>
				</svg>
			{:else}
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<polyline points="20 6 9 17 4 12"/>
				</svg>
			{/if}
		</span>
		<span class="toast-message">{message}</span>
		<button class="toast-dismiss" onclick={dismiss} aria-label="Dismiss">
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<line x1="18" y1="6" x2="6" y2="18"/>
				<line x1="6" y1="6" x2="18" y2="18"/>
			</svg>
		</button>
	</div>
{/if}

<style>
	.offline-toast {
		position: fixed;
		bottom: 2rem;
		bottom: calc(2rem + env(safe-area-inset-bottom, 0px));
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.875rem 1.25rem;
		border-radius: var(--radius-lg);
		font-size: 0.875rem;
		font-weight: 600;
		font-family: var(--font-display);
		box-shadow:
			0 20px 25px rgba(0, 0, 0, 0.15),
			0 8px 10px rgba(0, 0, 0, 0.1);
		z-index: 9999;
		animation: toast-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
		backdrop-filter: blur(8px);
	}

	.offline-toast.offline {
		background: linear-gradient(135deg, rgba(254, 242, 242, 0.95) 0%, rgba(254, 226, 226, 0.95) 100%);
		color: #dc2626;
		border: 1px solid rgba(220, 38, 38, 0.2);
	}

	.offline-toast.online {
		background: linear-gradient(135deg, rgba(240, 253, 244, 0.95) 0%, rgba(220, 252, 231, 0.95) 100%);
		color: #16a34a;
		border: 1px solid rgba(22, 163, 74, 0.2);
	}

	.offline-toast.synced {
		background: linear-gradient(135deg, rgba(239, 246, 255, 0.95) 0%, rgba(219, 234, 254, 0.95) 100%);
		color: #0ea5e9;
		border: 1px solid rgba(14, 165, 233, 0.2);
	}

	.offline-toast.error {
		background: linear-gradient(135deg, rgba(254, 242, 242, 0.95) 0%, rgba(254, 226, 226, 0.95) 100%);
		color: #dc2626;
		border: 1px solid rgba(220, 38, 38, 0.2);
	}

	.toast-icon {
		display: flex;
		align-items: center;
		flex-shrink: 0;
		animation: icon-bounce 0.6s ease;
	}

	@keyframes icon-bounce {
		0%, 100% { transform: scale(1); }
		50% { transform: scale(1.2); }
	}

	.toast-message {
		flex: 1;
	}

	.toast-dismiss {
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		margin: -0.5rem -0.5rem -0.5rem 0; /* Extend touch area without affecting layout */
		padding: 0;
		background: transparent;
		border: none;
		border-radius: var(--radius-md);
		cursor: pointer;
		opacity: 0.6;
		transition: all 0.2s ease;
	}

	.toast-dismiss:hover,
	.toast-dismiss:active {
		opacity: 1;
		background: rgba(0, 0, 0, 0.1);
		transform: scale(1.1);
	}

	@keyframes toast-in {
		0% {
			opacity: 0;
			transform: translateX(-50%) translateY(2rem) scale(0.9);
		}
		60% {
			transform: translateX(-50%) translateY(-0.25rem) scale(1.02);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@media (max-width: 768px) {
		.offline-toast {
			bottom: 7rem;
			bottom: calc(7rem + env(safe-area-inset-bottom, 0px));
			left: 1rem;
			right: 1rem;
			transform: none;
		}

		@keyframes toast-in {
			from {
				opacity: 0;
				transform: translateY(1rem);
			}
			to {
				opacity: 1;
				transform: translateY(0);
			}
		}
	}
</style>
