<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import type { PageData } from './$types';
	import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS } from '$lib/types';
	import { formatDate } from '$lib/utils/formatters';
	import {
		getCachedTileCount,
		clearCachedTiles,
		estimateCacheSize,
		checkAndSyncRoadData,
		type RoadDataSyncResult
	} from '$lib/offline';

	let { data }: { data: PageData } = $props();

	let editingUsername = $state(false);
	let username = $state('');
	let usernameError = $state<string | null>(null);
	let usernameSaving = $state(false);
	let usernameSuccess = $state(false);

	// Sync username from data prop changes
	$effect(() => {
		username = data.user.username || '';
	});

	// Offline maps state
	let cachedTileCount = $state(0);

	onMount(() => {
		// Load initial cache stats
		getCachedTileCount().then(count => {
			cachedTileCount = count;
		});

		// Refresh cache count every 30 seconds to show newly cached tiles
		const interval = setInterval(async () => {
			cachedTileCount = await getCachedTileCount();
		}, 30000);

		return () => clearInterval(interval);
	});

	function startEditingUsername() {
		editingUsername = true;
		username = data.user.username || '';
		usernameError = null;
		usernameSuccess = false;
	}

	function cancelEditingUsername() {
		editingUsername = false;
		username = data.user.username || '';
		usernameError = null;
	}

	async function saveUsername() {
		usernameError = null;
		usernameSuccess = false;
		usernameSaving = true;

		try {
			const response = await fetch('/api/account', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ username })
			});

			const result = await response.json();

			if (!response.ok) {
				usernameError = result.error || 'Failed to update username';
				return;
			}

			usernameSuccess = true;
			editingUsername = false;
			// Refresh page data
			await invalidateAll();
		} catch (e) {
			usernameError = 'An error occurred. Please try again.';
		} finally {
			usernameSaving = false;
		}
	}

	async function downloadOfflineMaps() {
		// This function is now disabled - tiles are cached on-demand by the service worker
		console.warn('Bulk tile download is disabled. Tiles are cached automatically as you browse the map.');
		cachedTileCount = await getCachedTileCount();
	}

	async function clearOfflineMaps() {
		if (!confirm('Are you sure you want to clear all offline maps? This will free up storage space.')) {
			return;
		}

		try {
			await clearCachedTiles();
			cachedTileCount = await getCachedTileCount();
		} catch (e) {
			console.error('Failed to clear tiles:', e);
		}
	}

	// Road data sync state
	let isSyncingRoadData = $state(false);
	let roadDataSyncProgress = $state(0);
	let roadDataSyncMessage = $state('');
	let roadDataSyncResult = $state<RoadDataSyncResult | null>(null);

	async function syncRoadData() {
		isSyncingRoadData = true;
		roadDataSyncProgress = 0;
		roadDataSyncMessage = 'Starting sync...';
		roadDataSyncResult = null;

		try {
			const result = await checkAndSyncRoadData((percent, message) => {
				roadDataSyncProgress = percent;
				roadDataSyncMessage = message;
			});

			roadDataSyncResult = result;

			// Auto-hide success message after 5 seconds
			if (result.success) {
				setTimeout(() => {
					roadDataSyncResult = null;
				}, 5000);
			}
		} catch (e) {
			console.error('Failed to sync road data:', e);
			roadDataSyncResult = {
				success: false,
				roadsSync: false,
				postcodesSync: false,
				message: 'Sync failed. Please try again.',
				roadsCount: 0,
				postcodesCount: 0,
				errors: [e instanceof Error ? e.message : 'Unknown error']
			};
		} finally {
			isSyncingRoadData = false;
		}
	}

	// Debug mode toggle (admin only)
	let debugModeEnabled = $state(data.user.debugMode || false);
	let debugModeUpdating = $state(false);

	async function toggleDebugMode() {
		debugModeUpdating = true;

		try {
			const response = await fetch('/api/user/debug-mode', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ enabled: !debugModeEnabled })
			});

			if (!response.ok) {
				throw new Error('Failed to update debug mode');
			}

			const result = await response.json();
			debugModeEnabled = result.debugMode;

			// Refresh page data to update user object
			await invalidateAll();
		} catch (e) {
			console.error('Failed to toggle debug mode:', e);
			alert('Failed to update debug mode. Please try again.');
		} finally {
			debugModeUpdating = false;
		}
	}
</script>

<svelte:head>
	<title>Account - roads.je</title>
</svelte:head>

<div class="account-page">
	<div class="page-header">
		<h1>Account</h1>
	</div>

	<div class="content-grid">
		<div class="card">
			<div class="card-header">
				<h2>Profile</h2>
			</div>
			<div class="card-body">
				<dl class="profile-details">
					<dt>Username</dt>
					<dd>
						{#if editingUsername}
							<div class="username-edit">
								<input
									type="text"
									class="input input-sm"
									bind:value={username}
									placeholder="Choose a username"
									maxlength="20"
									disabled={usernameSaving}
								/>
								<div class="username-actions">
									<button class="btn btn-sm btn-primary" onclick={saveUsername} disabled={usernameSaving}>
										{usernameSaving ? 'Saving...' : 'Save'}
									</button>
									<button class="btn btn-sm btn-secondary" onclick={cancelEditingUsername} disabled={usernameSaving}>
										Cancel
									</button>
								</div>
								{#if usernameError}
									<p class="error-text">{usernameError}</p>
								{/if}
							</div>
						{:else}
							<div class="username-display">
								{#if data.user.username}
									<span class="username">@{data.user.username}</span>
								{:else}
									<span class="no-username">Not set</span>
								{/if}
								<button class="btn-link" onclick={startEditingUsername}>
									{data.user.username ? 'Edit' : 'Set username'}
								</button>
							</div>
							{#if usernameSuccess}
								<p class="success-text">Username updated!</p>
							{/if}
						{/if}
					</dd>
					<dt>Email</dt>
					<dd>{data.user.email}</dd>
					<dt>Member since</dt>
					<dd>{formatDate(data.user.createdAt)}</dd>
					<dt>Role</dt>
					<dd class="capitalize">{data.user.role}</dd>
				</dl>
			</div>
		</div>

		<div class="card">
			<div class="card-header">
				<h2>Your Reports</h2>
				<span class="count">{data.closures.length}</span>
			</div>
			<div class="card-body">
				{#if data.closures.length === 0}
					<p class="empty-state">You haven't reported any closures yet.</p>
					<a href="/submit" class="btn btn-primary">Report a Closure</a>
				{:else}
					<ul class="closure-list">
						{#each data.closures as closure}
							<li>
								<a href="/closure/{closure.id}" class="closure-item">
									<div class="closure-info">
										<span class="closure-name">{closure.locationName}</span>
										<div class="closure-meta">
											<span class="badge badge-{closure.type}">{CLOSURE_TYPE_LABELS[closure.type]}</span>
											<span class="badge badge-status-{closure.status}">{closure.status}</span>
										</div>
									</div>
									<span class="closure-date">{formatDate(closure.createdAt)}</span>
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>

		<div class="card">
			<div class="card-header">
				<h2>Offline Maps</h2>
			</div>
			<div class="card-body">
				<p class="offline-description">
					Map tiles are automatically cached as you browse the map. Once cached, you can view those areas even without an internet connection.
				</p>

				<div class="offline-stats">
					<div class="stat-item">
						<span class="stat-label">Cached Tiles</span>
						<span class="stat-value">{cachedTileCount}</span>
					</div>
					<div class="stat-item">
						<span class="stat-label">Storage Used</span>
						<span class="stat-value">{estimateCacheSize(cachedTileCount)}</span>
					</div>
				</div>

				<div class="offline-actions">
					<button
						class="btn btn-secondary"
						onclick={async () => cachedTileCount = await getCachedTileCount()}
					>
						Refresh Count
					</button>
					{#if cachedTileCount > 0}
						<button
							class="btn btn-secondary"
							onclick={clearOfflineMaps}
						>
							Clear Cache
						</button>
					{/if}
				</div>

				<p class="offline-note">
					<strong>How it works:</strong> Browse the map while online to cache tiles. The service worker automatically saves tiles as you view them. There's no bulk download option as the tile provider blocks automated downloads.
				</p>
			</div>
		</div>

		<div class="card">
			<div class="card-header">
				<h2>Road & Postcode Data</h2>
			</div>
			<div class="card-body">
				<p class="offline-description">
					Sync all Jersey roads and postcodes to your device for fast offline search and location matching.
				</p>

				<p class="offline-description">
					<strong>Auto-sync:</strong> The app automatically checks for and syncs new data when you're online. You can also manually sync using the button below.
				</p>

				<div class="offline-actions">
					<button
						class="btn btn-primary"
						onclick={syncRoadData}
						disabled={isSyncingRoadData}
					>
						{#if isSyncingRoadData}
							<svg class="spinner" width="16" height="16" viewBox="0 0 16 16">
								<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="9.42 9.42" />
							</svg>
							Syncing... {roadDataSyncProgress}%
						{:else}
							Sync Road Data
						{/if}
					</button>
				</div>

				{#if isSyncingRoadData}
					<div class="sync-status syncing">
						<div class="sync-status-message">{roadDataSyncMessage}</div>
						<div class="sync-progress-bar">
							<div class="sync-progress-fill" style="width: {roadDataSyncProgress}%"></div>
						</div>
					</div>
				{/if}

				{#if roadDataSyncResult}
					<div class="sync-status {roadDataSyncResult.success ? 'success' : 'error'}">
						<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
							{#if roadDataSyncResult.success}
								<path d="M16.7 5.3L8 14 3.3 9.3l1.4-1.4L8 11.2l7.3-7.3 1.4 1.4z" fill="currentColor"/>
							{:else}
								<path d="M10 0C4.5 0 0 4.5 0 10s4.5 10 10 10 10-4.5 10-10S15.5 0 10 0zm1 15H9v-2h2v2zm0-4H9V5h2v6z" fill="currentColor"/>
							{/if}
						</svg>
						<div class="sync-status-content">
							<strong>{roadDataSyncResult.message}</strong>
							{#if roadDataSyncResult.success}
								<span class="sync-details">
									{roadDataSyncResult.roadsCount} roads, {roadDataSyncResult.postcodesCount} postcodes
								</span>
							{/if}
							{#if roadDataSyncResult.errors.length > 0}
								<span class="sync-errors">
									{roadDataSyncResult.errors.join(', ')}
								</span>
							{/if}
						</div>
					</div>
				{/if}

				<p class="offline-note">
					Syncing downloads all Jersey road and postcode data (~2-3MB) for offline search functionality.
				</p>
			</div>
		</div>

		{#if data.user.role === 'admin'}
			<div class="card">
				<div class="card-header">
					<h2>Admin Debug Mode</h2>
				</div>
				<div class="card-body">
					<p class="debug-description">
						Enable debug mode to visualize road polygon geometries on the map. This helps verify data accuracy and debug location matching issues.
					</p>

					<div class="debug-toggle">
						<label class="toggle-label">
							<input
								type="checkbox"
								checked={debugModeEnabled}
								onchange={toggleDebugMode}
								disabled={debugModeUpdating}
								class="toggle-checkbox"
							/>
							<span class="toggle-slider"></span>
							<span class="toggle-text">
								{debugModeEnabled ? 'Debug Mode Enabled' : 'Debug Mode Disabled'}
							</span>
						</label>
					</div>

					<p class="debug-note">
						When enabled, road polygons will be displayed as semi-transparent green overlays on the map. This feature is only available to administrators.
					</p>
				</div>
			</div>
		{/if}
	</div>
</div>

<style>
	.account-page {
		max-width: 800px;
		margin: 0 auto;
		padding: 1.5rem 1rem;
	}

	.page-header h1 {
		margin: 0 0 1.5rem;
		font-size: 1.5rem;
	}

	.content-grid {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 1.5rem;
		border-bottom: 1px solid var(--color-border);
	}

	.card-header h2 {
		margin: 0;
		font-size: 1rem;
	}

	.count {
		padding: 0.25rem 0.5rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-full);
		font-size: 0.75rem;
		font-weight: 600;
	}

	.profile-details {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.5rem 1.5rem;
		margin: 0;
	}

	.profile-details dt {
		color: var(--color-text-secondary);
	}

	.profile-details dd {
		margin: 0;
	}

	.capitalize {
		text-transform: capitalize;
	}

	.empty-state {
		color: var(--color-text-secondary);
		margin: 0 0 1rem;
	}

	.closure-list {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	.closure-list li {
		border-bottom: 1px solid var(--color-border);
	}

	.closure-list li:last-child {
		border-bottom: none;
	}

	.closure-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.75rem 0;
		color: var(--color-text);
		text-decoration: none;
	}

	.closure-item:hover {
		text-decoration: none;
	}

	.closure-item:hover .closure-name {
		color: var(--color-primary);
	}

	.closure-info {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.closure-name {
		font-weight: 500;
	}

	.closure-meta {
		display: flex;
		gap: 0.5rem;
	}

	.badge {
		display: inline-block;
		padding: 0.125rem 0.375rem;
		font-size: 0.625rem;
		font-weight: 500;
		border-radius: var(--radius-sm);
		text-transform: uppercase;
	}

	.badge-accident { background: var(--type-accident); color: white; }
	.badge-tree_down { background: var(--type-tree-down); color: white; }
	.badge-flooding { background: var(--type-flooding); color: white; }
	.badge-event { background: var(--type-event); color: white; }
	.badge-roadworks { background: var(--type-roadworks); color: white; }
	.badge-other { background: var(--type-other); color: white; }

	.badge-status-active { background: var(--color-success); color: white; }
	.badge-status-resolved { background: var(--color-secondary); color: white; }
	.badge-status-hidden { background: var(--color-danger); color: white; }

	.closure-date {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.username-display {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.username {
		font-weight: 500;
	}

	.no-username {
		color: var(--color-text-muted);
		font-style: italic;
	}

	.btn-link {
		background: none;
		border: none;
		color: var(--color-primary);
		cursor: pointer;
		font-size: 0.875rem;
		padding: 0;
	}

	.btn-link:hover {
		text-decoration: underline;
	}

	.username-edit {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.username-edit .input {
		width: 200px;
	}

	.username-actions {
		display: flex;
		gap: 0.5rem;
	}

	.error-text {
		color: var(--color-danger);
		font-size: 0.75rem;
		margin: 0;
	}

	.success-text {
		color: var(--color-success);
		font-size: 0.75rem;
		margin: 0;
	}

	/* Offline Maps Section */
	.offline-description {
		color: var(--color-text-secondary);
		margin: 0 0 1.5rem;
		font-size: 0.875rem;
	}

	.offline-stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 1rem;
		margin: 0 0 1.5rem;
		padding: 1rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-md);
	}

	.stat-item {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.stat-label {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		text-transform: uppercase;
		font-weight: 600;
	}

	.stat-value {
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.download-progress {
		margin: 0 0 1rem;
	}

	.progress-bar {
		width: 100%;
		height: 8px;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-full);
		overflow: hidden;
		margin-bottom: 0.5rem;
	}

	.progress-fill {
		height: 100%;
		background: var(--color-primary);
		transition: width 0.3s ease;
	}

	.progress-text {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
	}

	.offline-actions {
		display: flex;
		gap: 0.75rem;
		margin: 0 0 1rem;
	}

	.offline-note {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		margin: 0;
		padding: 0.75rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-md);
		border-left: 3px solid var(--color-warning, #f59e0b);
	}

	/* Debug Mode Section */
	.debug-description {
		color: var(--color-text-secondary);
		margin: 0 0 1.5rem;
		font-size: 0.875rem;
	}

	.debug-toggle {
		margin: 0 0 1rem;
	}

	.toggle-label {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		cursor: pointer;
		user-select: none;
	}

	.toggle-checkbox {
		position: absolute;
		opacity: 0;
		width: 0;
		height: 0;
	}

	.toggle-slider {
		position: relative;
		width: 48px;
		height: 24px;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-full);
		transition: background 0.2s;
	}

	.toggle-slider::before {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 20px;
		height: 20px;
		background: white;
		border-radius: 50%;
		transition: transform 0.2s;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
	}

	.toggle-checkbox:checked + .toggle-slider {
		background: var(--color-primary);
	}

	.toggle-checkbox:checked + .toggle-slider::before {
		transform: translateX(24px);
	}

	.toggle-checkbox:disabled + .toggle-slider {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.toggle-text {
		font-weight: 500;
		color: var(--color-text);
	}

	.debug-note {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		margin: 0;
		padding: 0.75rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-md);
		border-left: 3px solid var(--color-primary);
	}

	/* Road Data Sync Styles */
	.spinner {
		display: inline-block;
		animation: spin 1s linear infinite;
		margin-right: 0.5rem;
	}

	@keyframes spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.sync-status {
		margin: 1rem 0;
		padding: 0.75rem;
		border-radius: var(--radius-md);
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		font-size: 0.875rem;
	}

	.sync-status.syncing {
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		flex-direction: column;
		gap: 0.5rem;
	}

	.sync-status.success {
		background: rgba(34, 197, 94, 0.1);
		border: 1px solid rgba(34, 197, 94, 0.3);
		color: var(--color-success, #22c55e);
	}

	.sync-status.error {
		background: rgba(239, 68, 68, 0.1);
		border: 1px solid rgba(239, 68, 68, 0.3);
		color: var(--color-error, #ef4444);
	}

	.sync-status svg {
		flex-shrink: 0;
		margin-top: 0.125rem;
	}

	.sync-status-content {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		flex: 1;
	}

	.sync-status-message {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.sync-details {
		font-size: 0.8125rem;
		color: currentColor;
		opacity: 0.8;
	}

	.sync-errors {
		font-size: 0.8125rem;
		color: currentColor;
		opacity: 0.9;
	}

	.sync-progress-bar {
		width: 100%;
		height: 6px;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-full);
		overflow: hidden;
	}

	.sync-progress-fill {
		height: 100%;
		background: var(--color-primary);
		transition: width 0.3s ease;
		border-radius: var(--radius-full);
	}
</style>
