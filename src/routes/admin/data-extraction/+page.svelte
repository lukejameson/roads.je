<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let extracting = $state(false);
	let extractionType = $state<'roads' | 'postcodes' | 'all' | null>(null);
	let result = $state<{
		success: boolean;
		message: string;
		roadsExtracted?: number;
		postcodesExtracted?: number;
		dataVersion?: string;
		errors?: string[];
	} | null>(null);

	async function startExtraction(type: 'roads' | 'postcodes' | 'all') {
		if (
			!confirm(
				`This will extract ${type === 'all' ? 'all roads and postcodes' : type} from ArcGIS. This may take 30-60 minutes. Continue?`
			)
		) {
			return;
		}

		extracting = true;
		extractionType = type;
		result = null;

		try {
			const response = await fetch('/api/admin/extract-roads', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ type })
			});

			const data = await response.json();

			if (!response.ok) {
				throw new Error(data.message || 'Extraction failed');
			}

			result = data;

			// Reload page data to show updated metadata
			if (data.success) {
				setTimeout(() => {
					window.location.reload();
				}, 3000);
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Unknown error';
			result = {
				success: false,
				message: `Extraction failed: ${message}`,
				errors: [message]
			};
		} finally {
			extracting = false;
			extractionType = null;
		}
	}

	function formatDate(date: Date | string | null): string {
		if (!date) return 'Never';
		const d = typeof date === 'string' ? new Date(date) : date;
		return d.toLocaleString();
	}
</script>

<svelte:head>
	<title>Data Extraction - Admin - roads.je</title>
</svelte:head>

<div class="admin-data-extraction">
	<div class="container">
		<h1>Road & Postcode Data Extraction</h1>
		<p class="subtitle">Extract data from ArcGIS and store in PostgreSQL database</p>

		<!-- Current Data Status -->
		<div class="status-grid">
			<div class="status-card">
				<h2>Roads Data</h2>
				{#if data.roads}
					<div class="status-info">
						<div class="info-item">
							<span class="label">Data Version:</span>
							<span class="value">{data.roads.dataVersion}</span>
						</div>
						<div class="info-item">
							<span class="label">Total Records:</span>
							<span class="value">{data.roads.totalRecords.toLocaleString()}</span>
						</div>
						<div class="info-item">
							<span class="label">Last Updated:</span>
							<span class="value">{formatDate(data.roads.lastUpdatedAt)}</span>
						</div>
						{#if data.roads.extractionStartedAt}
							<div class="info-item">
								<span class="label">Last Extraction Started:</span>
								<span class="value">{formatDate(data.roads.extractionStartedAt)}</span>
							</div>
						{/if}
						{#if data.roads.extractionCompletedAt}
							<div class="info-item">
								<span class="label">Last Extraction Completed:</span>
								<span class="value">{formatDate(data.roads.extractionCompletedAt)}</span>
							</div>
						{/if}
					</div>
				{:else}
					<p class="no-data">No roads data available. Run extraction to populate.</p>
				{/if}
			</div>

			<div class="status-card">
				<h2>Postcodes Data</h2>
				{#if data.postcodes}
					<div class="status-info">
						<div class="info-item">
							<span class="label">Data Version:</span>
							<span class="value">{data.postcodes.dataVersion}</span>
						</div>
						<div class="info-item">
							<span class="label">Total Records:</span>
							<span class="value">{data.postcodes.totalRecords.toLocaleString()}</span>
						</div>
						<div class="info-item">
							<span class="label">Last Updated:</span>
							<span class="value">{formatDate(data.postcodes.lastUpdatedAt)}</span>
						</div>
						{#if data.postcodes.extractionStartedAt}
							<div class="info-item">
								<span class="label">Last Extraction Started:</span>
								<span class="value">{formatDate(data.postcodes.extractionStartedAt)}</span>
							</div>
						{/if}
						{#if data.postcodes.extractionCompletedAt}
							<div class="info-item">
								<span class="label">Last Extraction Completed:</span>
								<span class="value">{formatDate(data.postcodes.extractionCompletedAt)}</span>
							</div>
						{/if}
					</div>
				{:else}
					<p class="no-data">No postcodes data available. Run extraction to populate.</p>
				{/if}
			</div>
		</div>

		<!-- Extraction Actions -->
		<div class="actions-section">
			<h2>Extract Data</h2>
			<p class="warning-text">
				⚠️ Extraction takes 30-60 minutes and will replace existing data with the current ArcGIS
				data. Clients will automatically sync the new data on their next app load.
			</p>

			<div class="button-grid">
				<button
					onclick={() => startExtraction('roads')}
					disabled={extracting}
					class="extract-button"
				>
					{extracting && extractionType === 'roads' ? 'Extracting...' : 'Extract Roads Only'}
				</button>

				<button
					onclick={() => startExtraction('postcodes')}
					disabled={extracting}
					class="extract-button"
				>
					{extracting && extractionType === 'postcodes'
						? 'Extracting...'
						: 'Extract Postcodes Only'}
				</button>

				<button
					onclick={() => startExtraction('all')}
					disabled={extracting}
					class="extract-button primary"
				>
					{extracting && extractionType === 'all' ? 'Extracting...' : 'Extract All'}
				</button>
			</div>

			{#if extracting}
				<div class="extraction-progress">
					<div class="spinner"></div>
					<p>Extraction in progress... This may take 30-60 minutes. Do not close this page.</p>
				</div>
			{/if}
		</div>

		<!-- Extraction Result -->
		{#if result}
			<div class="result-section {result.success ? 'success' : 'error'}">
				<h3>{result.success ? '✅ Extraction Successful' : '❌ Extraction Failed'}</h3>
				<p>{result.message}</p>

				{#if result.roadsExtracted !== undefined}
					<div class="result-stat">Roads Extracted: {result.roadsExtracted.toLocaleString()}</div>
				{/if}

				{#if result.postcodesExtracted !== undefined}
					<div class="result-stat">
						Postcodes Extracted: {result.postcodesExtracted.toLocaleString()}
					</div>
				{/if}

				{#if result.dataVersion}
					<div class="result-stat">Data Version: {result.dataVersion}</div>
				{/if}

				{#if result.errors && result.errors.length > 0}
					<details class="errors">
						<summary>Errors ({result.errors.length})</summary>
						<ul>
							{#each result.errors as error}
								<li>{error}</li>
							{/each}
						</ul>
					</details>
				{/if}
			</div>
		{/if}

		<!-- Info Section -->
		<div class="info-section">
			<h3>How It Works</h3>
			<ol>
				<li>
					<strong>Server Extraction:</strong> Data is extracted from the Jersey ArcGIS API and stored
					in PostgreSQL
				</li>
				<li>
					<strong>API Distribution:</strong> Clients fetch data via paginated API endpoints
				</li>
				<li>
					<strong>Client Sync:</strong> Users automatically sync data to their local IndexedDB on app
					load
				</li>
				<li>
					<strong>Offline Search:</strong> Search works offline using locally cached data
				</li>
			</ol>

			<h3>When to Extract</h3>
			<ul>
				<li>When road or postcode data in Jersey has changed significantly</li>
				<li>If you notice missing or outdated roads/postcodes</li>
				<li>As part of regular maintenance (suggested: monthly)</li>
			</ul>
		</div>
	</div>
</div>

<style>
	.admin-data-extraction {
		min-height: 100vh;
		background: #f9fafb;
		padding: 2rem 1rem;
	}

	.container {
		max-width: 1200px;
		margin: 0 auto;
	}

	h1 {
		font-size: 2rem;
		color: #1f2937;
		margin-bottom: 0.5rem;
	}

	.subtitle {
		color: #6b7280;
		margin-bottom: 2rem;
	}

	.status-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.5rem;
		margin-bottom: 2rem;
	}

	@media (max-width: 768px) {
		.status-grid {
			grid-template-columns: 1fr;
		}
	}

	.status-card {
		background: white;
		border-radius: 8px;
		padding: 1.5rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.status-card h2 {
		font-size: 1.25rem;
		color: #1f2937;
		margin-bottom: 1rem;
	}

	.status-info {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.info-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem 0;
		border-bottom: 1px solid #e5e7eb;
	}

	.info-item:last-child {
		border-bottom: none;
	}

	.label {
		font-weight: 600;
		color: #6b7280;
		font-size: 0.9rem;
	}

	.value {
		color: #1f2937;
		font-family: monospace;
		font-size: 0.9rem;
	}

	.no-data {
		color: #9ca3af;
		font-style: italic;
	}

	.actions-section {
		background: white;
		border-radius: 8px;
		padding: 1.5rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
		margin-bottom: 2rem;
	}

	.actions-section h2 {
		font-size: 1.25rem;
		color: #1f2937;
		margin-bottom: 0.5rem;
	}

	.warning-text {
		background: #fffbeb;
		border: 1px solid #fbbf24;
		border-radius: 6px;
		padding: 1rem;
		color: #78350f;
		margin: 1rem 0;
	}

	.button-grid {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		gap: 1rem;
		margin-top: 1rem;
	}

	@media (max-width: 768px) {
		.button-grid {
			grid-template-columns: 1fr;
		}
	}

	.extract-button {
		padding: 1rem 1.5rem;
		font-size: 1rem;
		font-weight: 600;
		border: 2px solid #667eea;
		background: white;
		color: #667eea;
		border-radius: 6px;
		cursor: pointer;
		transition: all 0.2s;
	}

	.extract-button:hover:not(:disabled) {
		background: #667eea;
		color: white;
		transform: translateY(-2px);
	}

	.extract-button.primary {
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		color: white;
		border: none;
	}

	.extract-button.primary:hover:not(:disabled) {
		transform: translateY(-2px);
		box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
	}

	.extract-button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.extraction-progress {
		text-align: center;
		padding: 2rem;
		margin-top: 2rem;
		background: #f3f4f6;
		border-radius: 8px;
	}

	.spinner {
		width: 50px;
		height: 50px;
		border: 4px solid #e5e7eb;
		border-top-color: #667eea;
		border-radius: 50%;
		animation: spin 1s linear infinite;
		margin: 0 auto 1rem;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	.result-section {
		background: white;
		border-radius: 8px;
		padding: 1.5rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
		margin-bottom: 2rem;
	}

	.result-section.success {
		border-left: 4px solid #10b981;
	}

	.result-section.error {
		border-left: 4px solid #ef4444;
	}

	.result-section h3 {
		font-size: 1.25rem;
		margin-bottom: 0.5rem;
	}

	.result-stat {
		margin: 0.5rem 0;
		font-family: monospace;
		color: #6b7280;
	}

	.errors {
		margin-top: 1rem;
		padding: 1rem;
		background: #fee;
		border-radius: 6px;
		border: 1px solid #fcc;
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

	.info-section {
		background: white;
		border-radius: 8px;
		padding: 1.5rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.info-section h3 {
		font-size: 1.1rem;
		color: #1f2937;
		margin-top: 1.5rem;
		margin-bottom: 0.75rem;
	}

	.info-section h3:first-child {
		margin-top: 0;
	}

	.info-section ol,
	.info-section ul {
		color: #6b7280;
		line-height: 1.7;
	}

	.info-section li {
		margin: 0.5rem 0;
	}

	.info-section strong {
		color: #1f2937;
	}
</style>
