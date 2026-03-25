<script lang="ts">
	import { CLOSURE_TYPE_LABELS, CLOSURE_TYPE_COLORS, SEVERITY_LABELS, SEVERITY_COLORS } from '$lib/types';
	import { trackEvent } from '$lib/utils/analytics';

	interface LayerVisibility {
		busStops: boolean;
		busRoutes: boolean;
		roadRestrictions: boolean;
		schoolZones: boolean;
		roadEmbargos: boolean;
	}

	let { referenceLayers }: { referenceLayers?: { visibility: LayerVisibility } } = $props();

	let expanded = $state(false);

	function toggleExpanded() {
		expanded = !expanded;
		if (expanded) {
			trackEvent('legend-opened');
		}
	}
</script>

<div class="map-legend" class:expanded>
	<button class="legend-toggle" onclick={toggleExpanded}>
		<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
			<rect x="2" y="2" width="5" height="5" rx="1" fill="currentColor"/>
			<rect x="9" y="2" width="5" height="5" rx="1" fill="currentColor" opacity="0.6"/>
			<rect x="2" y="9" width="5" height="5" rx="1" fill="currentColor" opacity="0.3"/>
			<rect x="9" y="9" width="5" height="5" rx="1" fill="currentColor" opacity="0.1"/>
		</svg>
		<span>Legend</span>
		<svg class="chevron" class:rotated={expanded} width="16" height="16" viewBox="0 0 16 16" fill="none">
			<path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
	</button>

	{#if expanded}
		<div class="legend-content">
			<div class="legend-section">
				<h4>Official Road Line Types</h4>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #dc2626"></span>
					<span>Road Closure</span>
				</div>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #eab308"></span>
					<span>Diversion (All Vehicles)</span>
				</div>
				<div class="legend-item">
					<span class="line-sample line-sample-striped-yellow"></span>
					<span>Diversion (Cars Only)</span>
				</div>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #3b82f6"></span>
					<span>One Way</span>
				</div>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #22c55e"></span>
					<span>Single Line Traffic</span>
				</div>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #22c55e"></span>
					<span>Lanes Reduced</span>
				</div>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #6b7280"></span>
					<span>Other</span>
				</div>
			</div>

			<div class="legend-section">
				<h4>Time Status</h4>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #dc2626; opacity: 1;"></span>
					<span>Active Now (solid line)</span>
				</div>
				<div class="legend-item">
					<span class="line-sample" style="background-color: #9ca3af; opacity: 0.5;"></span>
					<span>Finished</span>
				</div>
				<div class="legend-item">
					<span class="line-sample line-sample-dashed-red"></span>
					<span>Upcoming (dashed line)</span>
				</div>
				<p class="legend-note">Upcoming works are shown with dashed lines using their type-specific colors (red for closures, yellow for diversions, blue for one-way, green for traffic management, gray for other).</p>
			</div>

			{#if referenceLayers && Object.values(referenceLayers.visibility).some(v => v)}
				<div class="legend-section">
					<h4>Reference Layers</h4>
					{#if referenceLayers.visibility.busStops}
						<div class="legend-item">
							<span class="icon-sample bus-stop-icon"></span>
							<span>Bus Stops</span>
						</div>
					{/if}
					{#if referenceLayers.visibility.busRoutes}
						<div class="legend-item">
							<span class="line-sample line-sample-dashed" style="background-color: #0ea5e9"></span>
							<span>Bus Routes</span>
						</div>
					{/if}
					{#if referenceLayers.visibility.roadRestrictions}
						<div class="legend-item">
							<span class="line-sample" style="background-color: #8b5cf6"></span>
							<span>Road Restrictions</span>
						</div>
					{/if}
					{#if referenceLayers.visibility.schoolZones}
						<div class="legend-item">
							<span class="line-sample" style="background-color: #f59e0b"></span>
							<span>School Zones</span>
						</div>
					{/if}
					{#if referenceLayers.visibility.roadEmbargos}
						<div class="legend-item">
							<span class="line-sample line-sample-dashed-red"></span>
							<span>Road Embargos</span>
						</div>
					{/if}
					<p class="legend-note">Reference layers can be enabled/disabled in admin settings.</p>
				</div>
			{/if}

			<div class="legend-section">
				<h4>Closure Types</h4>
				{#each Object.entries(CLOSURE_TYPE_LABELS) as [key, label]}
					<div class="legend-item">
						<span class="color-dot" style="background-color: {CLOSURE_TYPE_COLORS[key as keyof typeof CLOSURE_TYPE_COLORS]}"></span>
						<span>{label}</span>
					</div>
				{/each}
			</div>

			<div class="legend-section">
				<h4>Severity</h4>
				{#each Object.entries(SEVERITY_LABELS) as [key, label]}
					<div class="legend-item">
						<span class="color-dot" style="background-color: {SEVERITY_COLORS[key as keyof typeof SEVERITY_COLORS]}"></span>
						<span>{label}</span>
					</div>
				{/each}
			</div>

			<div class="legend-section">
				<h4>Trust Score</h4>
				<p class="legend-note">Higher scores indicate more reliable reports. Scores increase with user votes and account reputation.</p>
			</div>
		</div>
	{/if}
</div>

<style>
	.map-legend {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-md);
		overflow: hidden;
	}

	.legend-toggle {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		padding: 0.625rem 0.875rem;
		background: none;
		border: none;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--color-text);
		cursor: pointer;
	}

	.legend-toggle:hover {
		background: var(--color-bg-secondary);
	}

	.chevron {
		margin-left: auto;
		transition: transform 0.2s ease;
	}

	.chevron.rotated {
		transform: rotate(180deg);
	}

	.legend-content {
		padding: 0 0.875rem 0.875rem;
		border-top: 1px solid var(--color-border);
		max-height: 70vh;
		overflow-y: auto;
	}

	.legend-section {
		padding: 0.625rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.legend-section:last-child {
		border-bottom: none;
		padding-bottom: 0;
	}

	.legend-section h4 {
		margin: 0 0 0.375rem;
		font-size: 0.6875rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.legend-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.1875rem 0;
		font-size: 0.75rem;
	}

	.color-dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex-shrink: 0;
	}

	.line-sample {
		width: 24px;
		height: 4px;
		border-radius: 2px;
		flex-shrink: 0;
	}

	.line-sample-dashed {
		background-image: linear-gradient(
			to right,
			currentColor 0%,
			currentColor 30%,
			transparent 30%,
			transparent 50%,
			currentColor 50%,
			currentColor 80%,
			transparent 80%,
			transparent 100%
		);
		background-color: transparent !important;
		color: #60a5fa;
	}

	.line-sample-striped-yellow {
		background-image: linear-gradient(
			to right,
			#eab308 0%,
			#eab308 40%,
			transparent 40%,
			transparent 60%,
			#eab308 60%,
			#eab308 100%
		);
		background-color: transparent !important;
	}

	.line-sample-dashed-red {
		background-image: linear-gradient(
			to right,
			#ef4444 0%,
			#ef4444 30%,
			transparent 30%,
			transparent 50%,
			#ef4444 50%,
			#ef4444 80%,
			transparent 80%,
			transparent 100%
		);
		background-color: transparent !important;
	}

	.icon-sample {
		width: 14px;
		height: 14px;
		flex-shrink: 0;
		border-radius: 50%;
	}

	.bus-stop-icon {
		background: #0ea5e9;
		border: 2px solid white;
		box-shadow: 0 0 0 1px #0ea5e9;
	}

	.legend-note {
		margin: 0;
		font-size: 0.6875rem;
		color: var(--color-text-muted);
		line-height: 1.4;
	}

	@media (max-width: 768px) {
		.map-legend {
			font-size: 0.875rem;
			max-width: 280px;
			/* Position at top of map, below header */
			position: fixed;
			top: calc(var(--header-height, 53px) + 0.5rem);
			left: 0.5rem;
			z-index: 350;
		}

		.legend-toggle {
			padding: 0.625rem 0.875rem;
			font-size: 0.875rem;
			min-height: 44px; /* Touch target */
		}

		.legend-content {
			padding: 0 1rem 1rem;
			max-height: 50vh;
			overflow-y: auto;
		}

		.legend-section {
			padding: 0.75rem 0;
		}

		.legend-section h4 {
			font-size: 0.875rem;
			margin-bottom: 0.625rem;
		}

		.legend-item {
			font-size: 0.875rem;
			padding: 0.375rem 0;
		}

		.line-sample {
			width: 32px;
			height: 4px;
		}

	}
</style>
