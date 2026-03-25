<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import type { CommentData, ReportReason } from '$lib/types';
	import { REPORT_REASON_LABELS } from '$lib/types';
	import { trackEvent } from '$lib/utils/analytics';
	import { getComments, submitComment, deleteComment, reportComment, isOfflineResult } from '$lib/api';
	import { isOnline } from '$lib/offline';

	interface Props {
		closureId: string;
		closureType: 'official' | 'user';
		user: { id: string; username: string | null; role: string } | null;
	}

	let { closureId, closureType, user }: Props = $props();

	let comments = $state<CommentData[]>([]);
	let loading = $state(true);
	let submitting = $state(false);
	let newComment = $state('');
	let error = $state<string | null>(null);
	let hasFetched = $state(false);
	let abortController: AbortController | null = null;
	let isFetching = $state(false);

	// Report modal state
	let reportingCommentId = $state<string | null>(null);
	let reportReason = $state<ReportReason>('spam');
	let reportDetails = $state('');
	let reportSubmitting = $state(false);

	// Handle visibility change - don't re-fetch when returning from tab switch
	// The comments are already loaded and the closure popup is still showing
	function handleVisibilityChange() {
		// Only clear error when becoming visible, don't re-fetch
		// The user can manually retry if needed
		if (document.visibilityState === 'visible' && error) {
			// If there was an error, just clear it - user can retry
			// Don't auto-fetch as this can cause issues with stale state
		}
	}

	// Fetch comments on mount
	onMount(() => {
		if (closureId) {
			fetchComments();
		}

		if (browser) {
			document.addEventListener('visibilitychange', handleVisibilityChange);
		}

		return () => {
			// Cancel any pending request on unmount
			if (abortController) {
				abortController.abort();
			}

			if (browser) {
				document.removeEventListener('visibilitychange', handleVisibilityChange);
			}
		};
	});

	async function fetchComments() {
		// Prevent duplicate requests
		if (isFetching) {
			return;
		}

		if (!closureId) {
			error = 'Invalid closure';
			loading = false;
			return;
		}

		// If offline, show a message instead of trying to fetch
		if (!$isOnline) {
			loading = false;
			error = 'Comments unavailable offline';
			return;
		}

		// Cancel any pending request
		if (abortController) {
			abortController.abort();
		}

		// Create new abort controller for this request
		abortController = new AbortController();
		const currentController = abortController;

		isFetching = true;
		loading = true;
		error = null;

		try {
			const result = await getComments(closureType, closureId);

			// Check if request was cancelled
			if (currentController.signal.aborted) {
				return;
			}

			comments = result.comments || [];
			hasFetched = true;
		} catch (e) {
			// Don't show error if request was cancelled
			if (e instanceof Error && e.name === 'AbortError') {
				return;
			}

			const message = (e as Error).message.toLowerCase();
			// Don't retry automatically for "not found" - closure was deleted
			if (message.includes('not found') || message.includes('no longer exists') || message.includes('404')) {
				error = 'This closure is no longer available';
			} else if (message.includes('failed to fetch') || message.includes('networkerror') || message.includes('offline')) {
				error = 'Comments unavailable offline';
			} else {
				error = 'Failed to load comments';
			}
			console.error('Comments fetch error:', e);
		} finally {
			isFetching = false;
			loading = false;
		}
	}

	async function handleSubmit() {
		if (!newComment.trim() || submitting) return;

		submitting = true;
		error = null;

		try {
			const result = await submitComment(closureType, closureId, newComment);

			// Check if this was an offline submission
			if (isOfflineResult(result)) {
				newComment = '';
				error = result.message; // Show as info, not error
				trackEvent('comment-queued-offline', { closure_type: closureType });
				return;
			}

			comments = [result.comment, ...comments];
			newComment = '';
			trackEvent('comment-posted', { closure_type: closureType });
		} catch (e) {
			error = (e as Error).message;
		} finally {
			submitting = false;
		}
	}

	async function handleDelete(commentId: string) {
		if (!confirm('Delete this comment?')) return;

		try {
			const result = await deleteComment(commentId);

			// Check if this was an offline deletion
			if (isOfflineResult(result)) {
				// Remove from UI optimistically - will be deleted when back online
				comments = comments.filter(c => c.id !== commentId);
				trackEvent('comment-delete-queued-offline', { closure_type: closureType });
				return;
			}

			comments = comments.filter(c => c.id !== commentId);
			trackEvent('comment-deleted', { closure_type: closureType });
		} catch (e) {
			error = 'Failed to delete comment';
		}
	}

	function openReportModal(commentId: string) {
		reportingCommentId = commentId;
		reportReason = 'spam';
		reportDetails = '';
	}

	function closeReportModal() {
		reportingCommentId = null;
	}

	async function handleReport() {
		if (!reportingCommentId || reportSubmitting) return;

		reportSubmitting = true;

		try {
			const result = await reportComment(reportingCommentId);

			// Check if this was an offline report
			if (isOfflineResult(result)) {
				closeReportModal();
				error = result.message; // Show as info
				trackEvent('comment-report-queued-offline', { reason: reportReason });
				return;
			}

			closeReportModal();
			trackEvent('comment-reported', { reason: reportReason });
			error = null;
		} catch (e) {
			error = (e as Error).message;
		} finally {
			reportSubmitting = false;
		}
	}

	function formatDate(dateStr: string): string {
		const date = new Date(dateStr);
		return date.toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit'
		});
	}
</script>

<div class="comments-section">
	<h4 class="comments-title">
		<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
			<path d="M14 10c0 .55-.45 1-1 1H4l-3 3V2c0-.55.45-1 1-1h11c.55 0 1 .45 1 1v8z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
		Discussion ({comments.length})
	</h4>

	{#if error && !loading}
		<div class="error-message">
			{error}
			{#if !error.includes('no longer available')}
				<button class="retry-btn" onclick={fetchComments}>Retry</button>
			{/if}
		</div>
	{/if}

	<!-- Comment form -->
	{#if user}
		<form class="comment-form" onsubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
			<textarea
				bind:value={newComment}
				placeholder="Share additional info about this closure..."
				maxlength={2000}
				rows={3}
				disabled={submitting}
			></textarea>
			<div class="form-footer">
				<span class="char-count">{newComment.length}/2000</span>
				<button type="submit" class="submit-btn" disabled={submitting || !newComment.trim()}>
					{submitting ? 'Posting...' : 'Post'}
				</button>
			</div>
		</form>
	{:else}
		<p class="login-prompt">
			<a href="/login">Log in</a> to join the discussion
		</p>
	{/if}

	<!-- Comments list -->
	{#if loading}
		<div class="loading">Loading comments...</div>
	{:else if comments.length === 0}
		<p class="no-comments">No comments yet</p>
	{:else}
		<ul class="comments-list">
			{#each comments as comment (comment.id)}
				<li class="comment">
					<div class="comment-header">
						<span class="author">@{comment.author.username || 'Anonymous'}</span>
						<span class="date">{formatDate(comment.createdAt)}</span>
					</div>
					<p class="comment-content">{comment.content}</p>
					<div class="comment-actions">
						{#if user && !comment.isOwner}
							<button class="action-btn" onclick={() => openReportModal(comment.id)}>
								Report
							</button>
						{/if}
						{#if comment.canDelete}
							<button class="action-btn delete" onclick={() => handleDelete(comment.id)}>
								Delete
							</button>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<!-- Report Modal -->
{#if reportingCommentId}
	<div class="modal-overlay" onclick={closeReportModal} role="button" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && closeReportModal()}>
		<div class="modal-content" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" tabindex="-1">
			<h3>Report Comment</h3>
			<form onsubmit={(e) => { e.preventDefault(); handleReport(); }}>
				<label class="field">
					<span>Reason</span>
					<select bind:value={reportReason}>
						{#each Object.entries(REPORT_REASON_LABELS) as [value, label]}
							<option {value}>{label}</option>
						{/each}
					</select>
				</label>
				<label class="field">
					<span>Additional details (optional)</span>
					<textarea bind:value={reportDetails} rows={3} maxlength={500} placeholder="Provide more context..."></textarea>
				</label>
				<div class="modal-actions">
					<button type="button" class="cancel-btn" onclick={closeReportModal}>Cancel</button>
					<button type="submit" class="submit-btn" disabled={reportSubmitting}>
						{reportSubmitting ? 'Submitting...' : 'Submit Report'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.comments-section {
		padding: 1rem 1.5rem;
		border-top: 1px solid var(--color-border);
	}

	.comments-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0 0 1rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.comments-title svg {
		color: var(--color-text-secondary);
	}

	.error-message {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem;
		margin-bottom: 0.75rem;
		background: rgba(239, 68, 68, 0.1);
		border: 1px solid var(--color-danger);
		border-radius: var(--radius-md);
		color: var(--color-danger);
		font-size: 0.8125rem;
	}

	.retry-btn {
		padding: 0.25rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 500;
		background: var(--color-danger);
		color: white;
		border: none;
		border-radius: var(--radius-sm);
		cursor: pointer;
		flex-shrink: 0;
	}

	.retry-btn:hover {
		opacity: 0.9;
	}

	.comment-form {
		margin-bottom: 1rem;
	}

	.comment-form textarea {
		width: 100%;
		padding: 0.625rem 0.75rem;
		font-size: 0.875rem;
		font-family: inherit;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text);
		resize: vertical;
		min-height: 60px;
	}

	.comment-form textarea:focus {
		outline: none;
		border-color: var(--color-primary);
		box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.1);
	}

	.comment-form textarea:disabled {
		opacity: 0.6;
	}

	.form-footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 0.5rem;
	}

	.char-count {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
	}

	.submit-btn {
		padding: 0.625rem 1.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		background: var(--color-primary);
		color: white;
		border: none;
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: background 0.15s ease;
		min-height: 44px;
	}

	@media (max-width: 768px) {
		.submit-btn {
			padding: 0.75rem 1.5rem;
			font-size: 0.9375rem;
		}
	}

	.submit-btn:hover:not(:disabled) {
		background: var(--color-primary-dark, #1d4ed8);
	}

	.submit-btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.login-prompt {
		margin: 0 0 1rem;
		padding: 0.75rem;
		font-size: 0.8125rem;
		color: var(--color-text-secondary);
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		text-align: center;
	}

	.login-prompt a {
		color: var(--color-primary);
		font-weight: 500;
	}

	.loading,
	.no-comments {
		padding: 1rem;
		text-align: center;
		font-size: 0.8125rem;
		color: var(--color-text-secondary);
	}

	.comments-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.comment {
		padding: 0.75rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}

	.comment-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.375rem;
	}

	.author {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--color-primary);
	}

	.date {
		font-size: 0.6875rem;
		color: var(--color-text-secondary);
	}

	.comment-content {
		margin: 0;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--color-text);
		white-space: pre-wrap;
		word-break: break-word;
	}

	.comment-actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}

	.action-btn {
		padding: 0.5rem 0.75rem;
		font-size: 0.75rem;
		font-weight: 500;
		background: none;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.15s ease;
		min-height: 36px;
	}

	@media (max-width: 768px) {
		.action-btn {
			padding: 0.625rem 1rem;
			font-size: 0.8125rem;
			min-height: 44px;
		}
	}

	.action-btn:hover {
		border-color: var(--color-text-secondary);
		color: var(--color-text);
	}

	.action-btn.delete:hover {
		border-color: var(--color-danger);
		color: var(--color-danger);
	}

	/* Modal styles */
	.modal-overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
	}

	.modal-content {
		width: 90%;
		max-width: 400px;
		padding: 1.5rem;
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
	}

	.modal-content h3 {
		margin: 0 0 1rem;
		font-size: 1rem;
		font-weight: 600;
	}

	.field {
		display: block;
		margin-bottom: 1rem;
	}

	.field span {
		display: block;
		margin-bottom: 0.375rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--color-text-secondary);
	}

	.field select,
	.field textarea {
		width: 100%;
		padding: 0.5rem 0.75rem;
		font-size: 0.875rem;
		font-family: inherit;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg);
		color: var(--color-text);
	}

	.field select:focus,
	.field textarea:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		margin-top: 1.5rem;
	}

	.cancel-btn {
		padding: 0.625rem 1.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		background: none;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		color: var(--color-text);
		cursor: pointer;
		min-height: 44px;
	}

	.cancel-btn:hover {
		background: var(--color-bg-secondary);
	}

	@media (max-width: 768px) {
		.comments-section {
			padding: 1rem;
		}

		.modal-content {
			margin: 1rem;
		}

		.cancel-btn {
			flex: 1;
			font-size: 0.9375rem;
			padding: 0.75rem 1.5rem;
		}

		.modal-actions .submit-btn {
			flex: 1;
		}
	}
</style>
