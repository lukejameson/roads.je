<script lang="ts">
	import RoadDataExtractor from '$lib/components/RoadDataExtractor.svelte';
</script>

<svelte:head>
	<title>Sync Road Data - roads.je</title>
</svelte:head>

<div class="sync-page">
	<div class="container">
		<h1>Road & Postcode Data Sync</h1>
		<p class="description">
			Sync the latest road and postcode data from the server to your device for fast offline search.
		</p>

		<RoadDataExtractor />

		<div class="info-section">
			<h2>What is this?</h2>
			<p>
				This page allows you to sync all Jersey roads and postcodes data to your device.
				Once synced, you can search for roads and postcodes even when offline.
			</p>

			<h2>When to sync</h2>
			<ul>
				<li>First time using the app</li>
				<li>If search results seem outdated or incomplete</li>
				<li>After the admin updates the road data</li>
			</ul>

			<p class="note">
				<strong>Note:</strong> Syncing happens automatically when you open the app and are online.
				This page is for manual sync if needed.
			</p>
		</div>
	</div>
</div>

<style>
	.sync-page {
		min-height: 100vh;
		background: var(--color-bg-secondary, #f9fafb);
		padding: 2rem 1rem;
	}

	.container {
		max-width: 800px;
		margin: 0 auto;
	}

	h1 {
		font-size: 2rem;
		color: var(--color-text, #1f2937);
		margin-bottom: 0.5rem;
	}

	.description {
		color: var(--color-text-secondary, #6b7280);
		margin-bottom: 2rem;
		font-size: 1.1rem;
	}

	.info-section {
		background: white;
		border-radius: 8px;
		padding: 2rem;
		margin-top: 2rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.info-section h2 {
		font-size: 1.25rem;
		color: var(--color-text, #1f2937);
		margin-top: 1.5rem;
		margin-bottom: 0.75rem;
	}

	.info-section h2:first-child {
		margin-top: 0;
	}

	.info-section p {
		color: var(--color-text-secondary, #6b7280);
		line-height: 1.6;
		margin: 0.5rem 0;
	}

	.info-section ul {
		color: var(--color-text-secondary, #6b7280);
		line-height: 1.8;
		padding-left: 1.5rem;
	}

	.info-section li {
		margin: 0.5rem 0;
	}

	.note {
		background: #fffbeb;
		border: 1px solid #fbbf24;
		border-radius: 6px;
		padding: 1rem;
		margin-top: 1.5rem;
	}

	.note strong {
		color: #d97706;
	}
</style>
