<script lang="ts">
	import type { PageData } from '../$types';

	interface Props {
		stats: PageData['stats'];
		layerVisibility: {
			busStops: boolean;
			busRoutes: boolean;
			roadRestrictions: boolean;
			schoolZones: boolean;
			roadEmbargos: boolean;
		};
		savingLayers: boolean;
		refreshingLayers: boolean;
		layerMessage: { type: 'success' | 'error'; text: string } | null;
		onSaveLayerSettings: () => void;
		onRefreshLayers: () => void;
		onLayerVisibilityChange: (key: string, value: boolean) => void;
	}

	let {
		stats,
		layerVisibility,
		savingLayers,
		refreshingLayers,
		layerMessage,
		onSaveLayerSettings,
		onRefreshLayers,
		onLayerVisibilityChange
	}: Props = $props();
</script>

<div class="settings-section">
	<div class="settings-card">
		<h3>Site Information</h3>
		<div class="settings-grid">
			<div class="setting-item">
				<span>Total Official Closures</span>
				<div class="setting-value">{stats.totalOfficialClosures}</div>
			</div>
			<div class="setting-item">
				<span>Database Status</span>
				<div class="setting-value">
					<span class="status-dot status-active"></span>
					Connected
				</div>
			</div>
			<div class="setting-item">
				<span>ArcGIS API</span>
				<div class="setting-value">
					<span class="status-dot status-active"></span>
					Active
				</div>
			</div>
		</div>
	</div>

	<div class="settings-card">
		<div class="settings-header">
			<h3>Map Layers</h3>
			<p class="settings-subtitle">Enable or disable additional map layers from the States ArcGIS API</p>
		</div>

		{#if layerMessage}
			<div class="layer-message layer-message-{layerMessage.type}">
				{layerMessage.text}
			</div>
		{/if}

		<div class="layer-toggles">
			<label class="layer-toggle">
				<input
					type="checkbox"
					checked={layerVisibility.busStops}
					onchange={(e) => onLayerVisibilityChange('busStops', e.currentTarget.checked)}
				/>
				<div class="layer-info">
					<span class="layer-name">Bus Stops</span>
					<span class="layer-desc">Show bus stop locations on the map</span>
				</div>
			</label>

			<label class="layer-toggle">
				<input
					type="checkbox"
					checked={layerVisibility.busRoutes}
					onchange={(e) => onLayerVisibilityChange('busRoutes', e.currentTarget.checked)}
				/>
				<div class="layer-info">
					<span class="layer-name">Bus Routes</span>
					<span class="layer-desc">Show bus route lines on the map</span>
				</div>
			</label>

			<label class="layer-toggle">
				<input
					type="checkbox"
					checked={layerVisibility.roadRestrictions}
					onchange={(e) => onLayerVisibilityChange('roadRestrictions', e.currentTarget.checked)}
				/>
				<div class="layer-info">
					<span class="layer-name">Road Restrictions</span>
					<span class="layer-desc">Show height, width, and weight restrictions</span>
				</div>
			</label>

			<label class="layer-toggle">
				<input
					type="checkbox"
					checked={layerVisibility.schoolZones}
					onchange={(e) => onLayerVisibilityChange('schoolZones', e.currentTarget.checked)}
				/>
				<div class="layer-info">
					<span class="layer-name">School Zones</span>
					<span class="layer-desc">Highlight roads near schools</span>
				</div>
			</label>

			<label class="layer-toggle">
				<input
					type="checkbox"
					checked={layerVisibility.roadEmbargos}
					onchange={(e) => onLayerVisibilityChange('roadEmbargos', e.currentTarget.checked)}
				/>
				<div class="layer-info">
					<span class="layer-name">Road Embargos</span>
					<span class="layer-desc">Show roads under embargo after resurfacing</span>
				</div>
			</label>
		</div>

		<div class="layer-actions">
			<button
				class="btn btn-primary"
				onclick={onSaveLayerSettings}
				disabled={savingLayers}
			>
				{savingLayers ? 'Saving...' : 'Save Layer Settings'}
			</button>
			<button
				class="btn btn-secondary"
				onclick={onRefreshLayers}
				disabled={refreshingLayers}
			>
				{refreshingLayers ? 'Refreshing...' : 'Refresh Layer Data'}
			</button>
		</div>
	</div>

	<div class="settings-card">
		<h3>System Configuration</h3>
		<p class="settings-note">Configuration values are set via environment variables. See <code>.env.example</code> for available options.</p>
		<ul class="config-list">
			<li><strong>Photo Storage:</strong> Configured</li>
			<li><strong>Email Service:</strong> {stats.totalUsers > 0 ? 'Active' : 'Configured'}</li>
			<li><strong>Rate Limiting:</strong> Active</li>
			<li><strong>Session Management:</strong> Active</li>
		</ul>
	</div>
</div>

<style>
	.settings-section {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		overflow-x: hidden;
		width: 100%;
	}

	.settings-card {
		padding: 1.5rem;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	.settings-card h3 {
		margin: 0 0 1rem;
		font-size: 1.125rem;
	}

	.settings-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
	}

	@media (min-width: 480px) {
		.settings-grid {
			grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
			gap: 1.5rem;
		}
	}

	.setting-item {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.setting-item span {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
		font-weight: 500;
	}

	.setting-value {
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--color-text);
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.status-dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}

	.status-active {
		background: var(--color-success);
	}

	.settings-note {
		margin: 0 0 1rem;
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.settings-note code {
		padding: 0.125rem 0.25rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-sm);
		font-family: monospace;
		font-size: 0.8125rem;
	}

	.config-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.config-list li {
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.config-list li:last-child {
		border-bottom: none;
	}

	.settings-header {
		margin-bottom: 1rem;
	}

	.settings-header h3 {
		margin: 0 0 0.25rem;
	}

	.settings-subtitle {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.layer-message {
		padding: 0.75rem 1rem;
		border-radius: var(--radius-md);
		margin-bottom: 1rem;
		font-size: 0.875rem;
	}

	.layer-message-success {
		background: rgba(34, 197, 94, 0.1);
		color: var(--color-success);
		border: 1px solid rgba(34, 197, 94, 0.2);
	}

	.layer-message-error {
		background: rgba(239, 68, 68, 0.1);
		color: var(--color-danger);
		border: 1px solid rgba(239, 68, 68, 0.2);
	}

	.layer-toggles {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
	}

	.layer-toggle {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: background 0.15s ease;
	}

	.layer-toggle:hover {
		background: var(--color-bg-tertiary);
	}

	.layer-toggle input[type="checkbox"] {
		width: 20px;
		height: 20px;
		margin-top: 2px;
		cursor: pointer;
		accent-color: var(--color-primary);
	}

	.layer-info {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.layer-name {
		font-weight: 600;
		color: var(--color-text);
	}

	.layer-desc {
		font-size: 0.8125rem;
		color: var(--color-text-secondary);
	}

	.layer-actions {
		display: flex;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.layer-actions .btn {
		flex: 1 1 auto;
		min-width: 0;
		white-space: nowrap;
	}

	@media (min-width: 481px) and (max-width: 768px) {
		.layer-actions .btn {
			flex: 1 1 100%;
			white-space: normal;
			line-height: 1.3;
		}
	}

	@media (max-width: 480px) {
		.settings-card {
			padding: 1rem;
		}

		.settings-card h3 {
			font-size: 1rem;
		}

		.layer-toggle {
			padding: 0.75rem;
		}

		.layer-actions {
			flex-direction: column;
			gap: 0.75rem;
		}

		.layer-actions .btn {
			width: 100%;
			min-height: 44px;
			flex: 1 1 100%;
			white-space: normal;
			line-height: 1.3;
		}
	}
</style>
