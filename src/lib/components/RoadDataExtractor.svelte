<script lang="ts">
	import { checkAndSyncRoadData, forceResync, type RoadDataSyncResult } from '$lib/offline';
	import { isOnline } from '$lib/offline';

	let syncing = $state(false);
	let lastSync = $state<RoadDataSyncResult | null>(null);
	let syncPercent = $state(0);
	let syncMessage = $state('');

	async function startSync() {
		syncing = true;
		lastSync = null;

		const result = await checkAndSyncRoadData((percent, message) => {
			syncPercent = percent;
			syncMessage = message;
		});

		syncing = false;
		lastSync = result;
	}

	async function forceFullResync() {
		if (!confirm('This will clear all cached road data and re-download from the server. Continue?')) {
			return;
		}

		syncing = true;
		lastSync = null;

		const result = await forceResync((percent, message) => {
			syncPercent = percent;
			syncMessage = message;
		});

		syncing = false;
		lastSync = result;
	}
</script>

<div class="road-data-sync">
	<div class="sync-card">
		<h3>Road & Postcode Data</h3>

		{#if !$isOnline}
			<div class="warning">
				<strong>⚠️ Offline</strong>
				<p>You must be online to sync road data.</p>
			</div>
		{/if}

		{#if !syncing && !lastSync}
			<div class="start-section">
				<p>
					Sync all Jersey roads and postcodes from the server for fast offline search and location
					matching.
				</p>

				<div class="button-group">
					<button onclick={startSync} class="sync-button primary" disabled={!$isOnline}>
						Sync Road Data
					</button>
					<button onclick={forceFullResync} class="sync-button secondary" disabled={!$isOnline}>
						Force Re-Sync
					</button>
				</div>
			</div>
		{/if}

		{#if syncing}
			<div class="progress-section">
				<div class="progress-label">{syncMessage}</div>

				<div class="progress-bar-container">
					<div class="progress-bar" style="width: {syncPercent}%"></div>
				</div>

				<div class="progress-percent">{Math.round(syncPercent)}%</div>
			</div>
		{/if}

		{#if lastSync && !syncing}
			{#if lastSync.success}
				<div class="complete-section">
					<div class="success-icon">✅</div>
					<h4>Sync Complete!</h4>
					<div class="stats">
						<div class="stat-card">
							<div class="stat-value">{lastSync.roadsCount.toLocaleString()}</div>
							<div class="stat-label">Roads</div>
						</div>
						<div class="stat-card">
							<div class="stat-value">{lastSync.postcodesCount.toLocaleString()}</div>
							<div class="stat-label">Postcodes</div>
						</div>
					</div>
					<p>{lastSync.message}</p>
					<button onclick={() => (lastSync = null)} class="done-button">Done</button>
				</div>
			{:else}
				<div class="error-section">
					<div class="error-icon">❌</div>
					<h4>Sync Failed</h4>
					<p>{lastSync.message}</p>

					{#if lastSync.errors.length > 0}
						<details class="errors">
							<summary>Errors ({lastSync.errors.length})</summary>
							<ul>
								{#each lastSync.errors as error}
									<li>{error}</li>
								{/each}
							</ul>
						</details>
					{/if}

					<button onclick={() => (lastSync = null)} class="retry-button">Try Again</button>
				</div>
			{/if}
		{/if}
	</div>
</div>

<style>
	.road-data-sync {
		padding: 1rem;
		max-width: 600px;
		margin: 0 auto;
	}

	.sync-card {
		background: white;
		border-radius: 8px;
		padding: 2rem;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
	}

	h3 {
		margin-top: 0;
		color: #333;
		font-size: 1.5rem;
	}

	h4 {
		color: #333;
		font-size: 1.25rem;
	}

	.warning {
		background: #fffbeb;
		border: 1px solid #fbbf24;
		border-radius: 6px;
		padding: 1rem;
		margin-bottom: 1rem;
	}

	.warning strong {
		color: #d97706;
		display: block;
		margin-bottom: 0.5rem;
	}

	.warning p {
		margin: 0;
		color: #78350f;
	}

	.start-section p {
		color: #666;
		margin-bottom: 1.5rem;
	}

	.button-group {
		display: flex;
		gap: 0.75rem;
	}

	.sync-button {
		flex: 1;
		border: none;
		padding: 1rem 1.5rem;
		font-size: 1rem;
		font-weight: 600;
		border-radius: 6px;
		cursor: pointer;
		transition: transform 0.2s, opacity 0.2s;
	}

	.sync-button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.sync-button:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sync-button:not(:disabled):active {
		transform: translateY(0);
	}

	.sync-button.primary {
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		color: white;
	}

	.sync-button.secondary {
		background: #e5e7eb;
		color: #333;
	}

	.progress-section {
		text-align: center;
	}

	.progress-label {
		font-weight: 600;
		color: #667eea;
		margin-bottom: 1rem;
		min-height: 1.5rem;
	}

	.progress-bar-container {
		width: 100%;
		height: 24px;
		background: #e5e7eb;
		border-radius: 12px;
		overflow: hidden;
		margin-bottom: 1rem;
	}

	.progress-bar {
		height: 100%;
		background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
		transition: width 0.3s ease;
		border-radius: 12px;
	}

	.progress-percent {
		font-size: 1.5rem;
		font-weight: 700;
		color: #667eea;
	}

	.complete-section,
	.error-section {
		text-align: center;
	}

	.success-icon,
	.error-icon {
		font-size: 3rem;
		margin-bottom: 1rem;
	}

	.stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin: 1.5rem 0;
	}

	.stat-card {
		background: #f9fafb;
		padding: 1.5rem;
		border-radius: 8px;
		text-align: center;
	}

	.stat-value {
		font-size: 2rem;
		font-weight: 700;
		color: #667eea;
	}

	.stat-label {
		font-size: 0.9rem;
		color: #666;
		margin-top: 0.5rem;
	}

	.done-button,
	.retry-button {
		background: #667eea;
		color: white;
		border: none;
		padding: 0.75rem 1.5rem;
		font-size: 1rem;
		font-weight: 600;
		border-radius: 6px;
		cursor: pointer;
		margin-top: 1rem;
	}

	.retry-button {
		background: #ef4444;
	}

	.errors {
		margin-top: 1rem;
		padding: 1rem;
		background: #fee;
		border-radius: 6px;
		border: 1px solid #fcc;
		text-align: left;
	}

	.errors summary {
		cursor: pointer;
		font-weight: 600;
		color: #c33;
	}

	.errors ul {
		margin: 0.5rem 0 0 0;
		padding-left: 1.5rem;
	}

	.errors li {
		font-size: 0.85rem;
		color: #666;
		margin: 0.25rem 0;
	}
</style>
