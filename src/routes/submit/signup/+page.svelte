<script lang="ts">
	import { page } from '$app/stores';
</script>

<svelte:head>
	<title>Join roads.je - Report Road Closures</title>
</svelte:head>

<div class="signup-page">
	<div class="signup-container">
		<div class="signup-header">
			<div class="icon-circle">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none">
					<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
					<path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
			</div>
			<h1>Help Keep Jersey Moving</h1>
			<p class="subtitle">Create a free account to report road closures and help your community stay informed</p>
		</div>

		<div class="benefits">
			<div class="benefit-item">
				<div class="benefit-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						<circle cx="12" cy="10" r="3" stroke="currentColor" stroke-width="2"/>
					</svg>
				</div>
				<div class="benefit-content">
					<h3>Report Closures</h3>
					<p>Instantly alert the community about road closures, accidents, flooding, and more</p>
				</div>
			</div>

			<div class="benefit-item">
				<div class="benefit-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2"/>
						<circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/>
						<path d="M21 15l-5-5L5 21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
				</div>
				<div class="benefit-content">
					<h3>Upload Photos</h3>
					<p>Add up to 3 photos per report to provide visual context</p>
				</div>
			</div>

			<div class="benefit-item">
				<div class="benefit-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
				</div>
				<div class="benefit-content">
					<h3>Higher Trust Score</h3>
					<p>Your reports start with a trust score of 5, making them more visible</p>
				</div>
			</div>

			<div class="benefit-item">
				<div class="benefit-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
						<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						<circle cx="9" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
						<path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
				</div>
				<div class="benefit-content">
					<h3>Build Reputation</h3>
					<p>Earn reputation points by submitting accurate reports</p>
				</div>
			</div>
		</div>

		<div class="cta-buttons">
			<a href="/register?redirect=/submit" class="btn btn-primary btn-lg">
				Create Free Account
			</a>
			<a href="/login?redirect=/submit" class="btn btn-secondary btn-lg">
				Already Have an Account?
			</a>
		</div>

		<div class="info-note">
			<p>Creating an account is quick and free. We only need your email address to get started.</p>
		</div>
	</div>
</div>

<style>
	.signup-page {
		min-height: calc(100vh - var(--header-height));
		min-height: calc(100dvh - var(--header-height));
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2rem 1rem;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
	}

	.signup-container {
		max-width: 600px;
		width: 100%;
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
		padding: 3rem 2rem;
	}

	.signup-header {
		text-align: center;
		margin-bottom: 2.5rem;
	}

	.icon-circle {
		width: 80px;
		height: 80px;
		margin: 0 auto 1.5rem;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
	}

	.signup-header h1 {
		font-size: 2rem;
		font-weight: 700;
		margin: 0 0 0.5rem;
		color: var(--color-text);
	}

	.subtitle {
		font-size: 1.125rem;
		color: var(--color-text-secondary);
		margin: 0;
		line-height: 1.6;
	}

	.benefits {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		margin-bottom: 2.5rem;
	}

	.benefit-item {
		display: flex;
		gap: 1rem;
		align-items: flex-start;
	}

	.benefit-icon {
		width: 48px;
		height: 48px;
		min-width: 48px;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border-radius: var(--radius-md);
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
	}

	.benefit-content h3 {
		margin: 0 0 0.25rem;
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.benefit-content p {
		margin: 0;
		font-size: 0.9375rem;
		color: var(--color-text-secondary);
		line-height: 1.5;
	}

	.cta-buttons {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}

	.info-note {
		text-align: center;
		padding-top: 1.5rem;
		border-top: 1px solid var(--color-border);
	}

	.info-note p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-text-muted);
	}

	@media (max-width: 768px) {
		.signup-page {
			padding: 1rem;
		}

		.signup-container {
			padding: 2rem 1.5rem;
		}

		.signup-header h1 {
			font-size: 1.5rem;
		}

		.subtitle {
			font-size: 1rem;
		}

		.icon-circle {
			width: 64px;
			height: 64px;
		}

		.icon-circle svg {
			width: 32px;
			height: 32px;
		}
	}
</style>
