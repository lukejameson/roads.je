/**
 * Form submission helpers using Svelte 5 runes
 * Provides consistent form handling with offline support across the application
 */

import { isOfflineResult, type OfflineSubmissionResult } from '$lib/api';

interface FormState {
	submitting: boolean;
	error: string | null;
	success: boolean;
}

/**
 * Creates a form submission handler with built-in offline support
 *
 * @param apiCall - The API function to call on form submission
 * @param onSuccess - Optional callback to run after successful submission
 * @returns Form state and submit function
 *
 * @example
 * ```typescript
 * const { submitting, error, success, submit } = createFormHandler(
 *   () => submitComment(closureId, content),
 *   () => { content = ''; showToast('Comment posted!'); }
 * );
 *
 * <button onclick={submit} disabled={submitting}>Submit</button>
 * {#if error}<div class="error">{error}</div>{/if}
 * ```
 */
export function createFormHandler<T>(
	apiCall: () => Promise<T | OfflineSubmissionResult>,
	onSuccess?: (result: T) => void
) {
	let submitting = $state(false);
	let error = $state<string | null>(null);
	let success = $state(false);

	async function submit() {
		// Prevent double submission
		if (submitting) return;

		submitting = true;
		error = null;
		success = false;

		try {
			const result = await apiCall();

			// Handle offline result
			if (isOfflineResult(result)) {
				error = result.message;
				success = false;
				return;
			}

			// Success
			success = true;
			onSuccess?.(result as T);
		} catch (e) {
			console.error('Form submission error:', e);
			error = (e as Error).message || 'Something went wrong. Please try again.';
			success = false;
		} finally {
			submitting = false;
		}
	}

	function reset() {
		error = null;
		success = false;
		submitting = false;
	}

	return {
		get submitting() { return submitting; },
		get error() { return error; },
		get success() { return success; },
		submit,
		reset
	};
}

/**
 * Creates a delete action handler with confirmation
 *
 * @param apiCall - The API delete function to call
 * @param confirmMessage - Confirmation message to show
 * @param onSuccess - Optional callback after successful deletion
 * @returns Delete state and handler
 *
 * @example
 * ```typescript
 * const { deleting, error, handleDelete } = createDeleteHandler(
 *   (id) => deleteComment(id),
 *   'Are you sure you want to delete this comment?',
 *   (id) => { comments = comments.filter(c => c.id !== id); }
 * );
 * ```
 */
export function createDeleteHandler<T>(
	apiCall: (id: string) => Promise<T | OfflineSubmissionResult>,
	confirmMessage: string,
	onSuccess?: (id: string) => void
) {
	let deleting = $state<string | null>(null);
	let error = $state<string | null>(null);

	async function handleDelete(id: string) {
		if (!confirm(confirmMessage)) return;

		deleting = id;
		error = null;

		try {
			const result = await apiCall(id);

			// Handle offline result
			if (isOfflineResult(result)) {
				error = result.message;
				return;
			}

			// Success
			onSuccess?.(id);
		} catch (e) {
			console.error('Delete error:', e);
			error = (e as Error).message || 'Failed to delete. Please try again.';
		} finally {
			deleting = null;
		}
	}

	return {
		get deleting() { return deleting; },
		get error() { return error; },
		handleDelete
	};
}
