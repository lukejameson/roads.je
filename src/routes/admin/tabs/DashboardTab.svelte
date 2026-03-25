<script lang="ts">
	import type { PageData } from '../$types';

	interface Props {
		stats: PageData['stats'];
		userActivity: PageData['userActivity'];
		potentialDuplicates: PageData['potentialDuplicates'];
	}

	let { stats, userActivity, potentialDuplicates }: Props = $props();
</script>

<div class="dashboard">
	<div class="stats-grid">
		<div class="stat-card">
			<div class="stat-icon" style="background: #dbeafe; color: #2563eb;">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
					<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
			</div>
			<div class="stat-content">
				<div class="stat-value">{stats.totalUsers}</div>
				<div class="stat-label">Total Users</div>
			</div>
		</div>

		<div class="stat-card">
			<div class="stat-icon" style="background: #fef3c7; color: #f59e0b;">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
					<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					<circle cx="12" cy="10" r="3" stroke="currentColor" stroke-width="2"/>
				</svg>
			</div>
			<div class="stat-content">
				<div class="stat-value">{stats.totalClosures}</div>
				<div class="stat-label">User Closures</div>
			</div>
		</div>

		<div class="stat-card">
			<div class="stat-icon" style="background: #fce7f3; color: #ec4899;">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
					<rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					<circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/>
					<path d="M21 15l-5-5L5 21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
			</div>
			<div class="stat-content">
				<div class="stat-value">{stats.totalPhotos}</div>
				<div class="stat-label">Photos Uploaded</div>
			</div>
		</div>

		<div class="stat-card">
			<div class="stat-icon" style="background: #dcfce7; color: #22c55e;">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
					<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
			</div>
			<div class="stat-content">
				<div class="stat-value">{stats.totalVotes}</div>
				<div class="stat-label">Total Votes</div>
			</div>
		</div>
	</div>

	<div class="info-grid">
		<div class="info-card quick-action-card">
			<h3>Road & Postcode Data</h3>
			<p class="quick-action-desc">
				Extract road and postcode data from ArcGIS and store in the database. Users will automatically sync the data.
			</p>
			<a href="/admin/data-extraction" class="quick-action-btn">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none">
					<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
				Extract Road Data
			</a>
		</div>

		<div class="info-card">
			<h3>Closures by Status</h3>
			<div class="status-list">
				<div class="status-item">
					<span class="status-dot status-active"></span>
					<span>Active:</span>
					<strong>{stats.closuresByStatus.active || 0}</strong>
				</div>
				<div class="status-item">
					<span class="status-dot status-resolved"></span>
					<span>Resolved:</span>
					<strong>{stats.closuresByStatus.resolved || 0}</strong>
				</div>
				<div class="status-item">
					<span class="status-dot status-hidden"></span>
					<span>Hidden:</span>
					<strong>{stats.closuresByStatus.hidden || 0}</strong>
				</div>
			</div>
			<div class="info-footer">
				Last 7 days: <strong>{stats.recentClosures}</strong> new closures
			</div>
		</div>

		<div class="info-card">
			<h3>Top Contributors</h3>
			<div class="contributors-list">
				{#each stats.topContributors as contributor}
					<div class="contributor-item">
						<div class="contributor-info">
							<span class="contributor-name">
								{contributor.username || contributor.email}
							</span>
							{#if !contributor.username}
								<span class="contributor-email">{contributor.email}</span>
							{/if}
						</div>
						<span class="contributor-count">{contributor.count} reports</span>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<div class="info-grid">
		<div class="info-card">
			<h3>User Activity</h3>
			<div class="activity-list">
				{#each userActivity.slice(0, 10) as activity}
					<div class="activity-item">
						<div class="activity-user">
							<span class="activity-name">{activity.username || activity.email}</span>
							<span class="activity-stats">
								{activity.totalClosures} total
								• {activity.activeClosures} active
								• {activity.resolvedClosures} resolved
							</span>
						</div>
					</div>
				{/each}
			</div>
		</div>

		<div class="info-card">
			<h3>Potential Duplicates</h3>
			{#if potentialDuplicates.length > 0}
				<div class="duplicates-list">
					{#each potentialDuplicates.slice(0, 10) as dup}
						<div class="duplicate-item">
							<div class="duplicate-pair">
								<a href="/closure/{dup.id1}" class="duplicate-link">{dup.location1}</a>
								<span class="duplicate-vs">↔</span>
								<a href="/closure/{dup.id2}" class="duplicate-link">{dup.location2}</a>
							</div>
							<span class="duplicate-distance">{Math.round(dup.distance_meters)}m apart</span>
						</div>
					{/each}
				</div>
			{:else}
				<p class="empty-state">No potential duplicates found</p>
			{/if}
		</div>
	</div>
</div>

<style>
	.dashboard {
		display: flex;
		flex-direction: column;
		gap: 2rem;
		overflow-x: hidden;
		width: 100%;
	}

	.stats-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
	}

	@media (min-width: 480px) {
		.stats-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (min-width: 768px) {
		.stats-grid {
			grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
		}
	}

	.stat-card {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1.5rem;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	.stat-icon {
		width: 56px;
		height: 56px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-md);
	}

	.stat-content {
		flex: 1;
	}

	.stat-value {
		font-size: 2rem;
		font-weight: 700;
		color: var(--color-text);
	}

	.stat-label {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.info-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1.5rem;
	}

	@media (min-width: 768px) {
		.info-grid {
			grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
		}
	}

	.info-card {
		padding: 1.5rem;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	.info-card h3 {
		margin: 0 0 1rem;
		font-size: 1.125rem;
	}

	.quick-action-card {
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		color: white;
		border: none;
	}

	.quick-action-card h3 {
		color: white;
	}

	.quick-action-desc {
		color: rgba(255, 255, 255, 0.9);
		font-size: 0.875rem;
		line-height: 1.5;
		margin: 0 0 1rem;
	}

	.quick-action-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem 1.5rem;
		background: white;
		color: #667eea;
		font-weight: 600;
		border-radius: 6px;
		text-decoration: none;
		transition: transform 0.2s, box-shadow 0.2s;
	}

	.quick-action-btn:hover {
		transform: translateY(-2px);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
		text-decoration: none;
	}

	.status-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.status-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.status-dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}

	.status-active { background: var(--color-success); }
	.status-resolved { background: var(--color-secondary); }
	.status-hidden { background: var(--color-danger); }

	.info-footer {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.contributors-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.contributor-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.contributor-item:last-child {
		border-bottom: none;
	}

	.contributor-info {
		display: flex;
		flex-direction: column;
	}

	.contributor-name {
		font-weight: 500;
		color: var(--color-text);
		word-break: break-word;
		overflow-wrap: break-word;
	}

	.contributor-email {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.contributor-count {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-primary);
	}

	.activity-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.activity-item {
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.activity-item:last-child {
		border-bottom: none;
	}

	.activity-user {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.activity-name {
		font-weight: 500;
		color: var(--color-text);
		word-break: break-word;
		overflow-wrap: break-word;
	}

	.activity-stats {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		word-wrap: break-word;
	}

	.duplicates-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.duplicate-item {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.duplicate-item:last-child {
		border-bottom: none;
	}

	.duplicate-pair {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.duplicate-link {
		font-weight: 500;
		color: var(--color-primary);
		font-size: 0.875rem;
		word-break: break-word;
		overflow-wrap: break-word;
	}

	.duplicate-vs {
		color: var(--color-text-muted);
		font-size: 0.75rem;
	}

	.duplicate-distance {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.empty-state {
		padding: 2rem;
		text-align: center;
		color: var(--color-text-secondary);
	}

	@media (max-width: 480px) {
		.dashboard {
			gap: 1.5rem;
		}

		.stat-card {
			padding: 1rem;
		}

		.stat-icon {
			width: 48px;
			height: 48px;
		}

		.stat-value {
			font-size: 1.5rem;
		}

		.info-card {
			padding: 1rem;
		}

		.info-card h3 {
			font-size: 1rem;
		}
	}
</style>
