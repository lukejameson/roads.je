<script lang="ts">
	import { formatDate } from '$lib/utils/formatters';
	import type { PageData } from '../$types';

	interface Props {
		stats: PageData['stats'];
		pendingReports: PageData['pendingReports'];
		handlingReport: string | null;
		onHandleReport: (reportId: string, action: 'dismiss' | 'hide_comment' | 'hide_and_warn' | 'ban_user') => void;
	}

	let { stats, pendingReports, handlingReport, onHandleReport }: Props = $props();

	const REPORT_REASON_LABELS: Record<string, string> = {
		spam: 'Spam',
		harassment: 'Harassment',
		misinformation: 'Misinformation',
		inappropriate: 'Inappropriate',
		other: 'Other'
	};
</script>

<div class="moderation-section">
	<div class="moderation-stats">
		<div class="mod-stat">
			<span class="mod-stat-value">{stats.pendingReports}</span>
			<span class="mod-stat-label">Pending Reports</span>
		</div>
		<div class="mod-stat">
			<span class="mod-stat-value">{stats.totalComments}</span>
			<span class="mod-stat-label">Total Comments</span>
		</div>
		<div class="mod-stat">
			<span class="mod-stat-value">{stats.totalReports}</span>
			<span class="mod-stat-label">Total Reports</span>
		</div>
	</div>

	<h3 class="section-title">Pending Reports</h3>

	{#if pendingReports.length === 0}
		<div class="empty-state-card">
			<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
				<path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" stroke-linecap="round" stroke-linejoin="round"/>
			</svg>
			<p>No pending reports</p>
			<span>All comment reports have been reviewed</span>
		</div>
	{:else}
		<div class="reports-list">
			{#each pendingReports as report}
				<div class="report-card" class:processing={handlingReport === report.reportId}>
					<div class="report-header">
						<span class="report-reason badge-{report.reason}">
							{REPORT_REASON_LABELS[report.reason] || report.reason}
						</span>
						<span class="report-date">{formatDate(report.reportedAt)}</span>
					</div>

					<div class="report-content">
						<div class="comment-preview">
							<p class="comment-text">"{report.commentContent}"</p>
							<div class="comment-meta">
								<span class="comment-author">
									by @{report.commentAuthorUsername || report.commentAuthorEmail}
								</span>
								<span class="comment-date">{formatDate(report.commentCreatedAt)}</span>
							</div>
						</div>

						{#if report.details}
							<div class="report-details">
								<strong>Reporter notes:</strong> {report.details}
							</div>
						{/if}

						<div class="report-reporter">
							Reported by @{report.reporterUsername || report.reporterEmail}
						</div>
					</div>

					<div class="report-actions">
						<button
							class="btn btn-sm btn-secondary"
							onclick={() => onHandleReport(report.reportId, 'dismiss')}
							disabled={handlingReport === report.reportId}
						>
							Dismiss
						</button>
						<button
							class="btn btn-sm btn-warning"
							onclick={() => onHandleReport(report.reportId, 'hide_comment')}
							disabled={handlingReport === report.reportId}
						>
							Hide Comment
						</button>
						<button
							class="btn btn-sm btn-danger"
							onclick={() => onHandleReport(report.reportId, 'hide_and_warn')}
							disabled={handlingReport === report.reportId}
						>
							Hide + Warn
						</button>
						<button
							class="btn btn-sm"
							style="background: #7f1d1d; color: white;"
							onclick={() => onHandleReport(report.reportId, 'ban_user')}
							disabled={handlingReport === report.reportId}
						>
							Ban User
						</button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.moderation-section {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		overflow-x: hidden;
		width: 100%;
	}

	.moderation-stats {
		display: flex;
		gap: 1.5rem;
		flex-wrap: wrap;
	}

	.mod-stat {
		display: flex;
		flex-direction: column;
		padding: 1rem 1.5rem;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
	}

	.mod-stat-value {
		font-size: 1.75rem;
		font-weight: 700;
		color: var(--color-text);
	}

	.mod-stat-label {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		text-transform: uppercase;
	}

	.section-title {
		margin: 0;
		font-size: 1.125rem;
		font-weight: 600;
	}

	.empty-state-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 3rem;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		text-align: center;
		color: var(--color-text-secondary);
	}

	.empty-state-card svg {
		color: var(--color-success);
		margin-bottom: 1rem;
	}

	.empty-state-card p {
		margin: 0;
		font-size: 1.125rem;
		font-weight: 500;
		color: var(--color-text);
	}

	.empty-state-card span {
		font-size: 0.875rem;
		margin-top: 0.25rem;
	}

	.reports-list {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.report-card {
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
		transition: opacity 0.2s ease;
	}

	.report-card.processing {
		opacity: 0.6;
		pointer-events: none;
	}

	.report-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.75rem 1rem;
		background: var(--color-bg-secondary);
		border-bottom: 1px solid var(--color-border);
	}

	.report-reason {
		display: inline-block;
		padding: 0.25rem 0.625rem;
		font-size: 0.75rem;
		font-weight: 600;
		border-radius: var(--radius-sm);
		text-transform: uppercase;
	}

	.badge-spam { background: #fef3c7; color: #92400e; }
	.badge-harassment { background: #fee2e2; color: #991b1b; }
	.badge-misinformation { background: #dbeafe; color: #1e40af; }
	.badge-inappropriate { background: #fce7f3; color: #9d174d; }
	.badge-other { background: var(--color-bg-tertiary); color: var(--color-text); }

	.report-date {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.report-content {
		padding: 1rem;
	}

	.comment-preview {
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		border-left: 3px solid var(--color-border);
		margin-bottom: 0.75rem;
	}

	.comment-text {
		margin: 0 0 0.5rem;
		font-style: italic;
		color: var(--color-text);
		word-break: break-word;
	}

	.comment-meta {
		display: flex;
		gap: 1rem;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.comment-author {
		color: var(--color-primary);
		font-weight: 500;
	}

	.report-details {
		padding: 0.75rem;
		background: rgba(245, 158, 11, 0.1);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		margin-bottom: 0.75rem;
	}

	.report-reporter {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.report-actions {
		display: flex;
		gap: 0.5rem;
		padding: 0.75rem 1rem;
		background: var(--color-bg-secondary);
		border-top: 1px solid var(--color-border);
		flex-wrap: wrap;
	}

	.report-actions .btn {
		flex: 1 1 auto;
		min-width: 0;
		white-space: nowrap;
	}

	@media (min-width: 481px) and (max-width: 768px) {
		.report-actions .btn {
			flex: 1 1 calc(50% - 0.25rem);
			white-space: normal;
			line-height: 1.3;
		}
	}

	.btn-warning {
		background: #f59e0b;
		color: white;
	}

	.btn-warning:hover {
		background: #d97706;
	}

	@media (max-width: 480px) {
		.moderation-stats {
			flex-direction: column;
			gap: 0.5rem;
		}

		.mod-stat {
			padding: 0.75rem 1rem;
		}

		.mod-stat-value {
			font-size: 1.5rem;
		}

		.report-card {
			font-size: 0.9375rem;
		}

		.report-header {
			padding: 0.625rem 0.75rem;
		}

		.report-content {
			padding: 0.75rem;
		}

		.report-actions {
			flex-direction: column;
			padding: 0.75rem;
			gap: 0.625rem;
		}

		.report-actions .btn {
			width: 100%;
			min-height: 44px;
			flex: 1 1 100%;
			white-space: normal;
			line-height: 1.3;
		}
	}
</style>
