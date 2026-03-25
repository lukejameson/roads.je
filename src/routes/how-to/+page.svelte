<script lang="ts">
	import SEO from '$lib/components/SEO.svelte';
	import { generateMetaTags } from '$lib/utils/seo';

	const seoData = generateMetaTags({
		title: 'How To Use roads.je',
		description: 'Learn how to use roads.je - guides for viewing closures, reporting incidents, voting, and more.',
		keywords: ['roads.je guide', 'how to report closure', 'Jersey road closures help', 'road closure app tutorial']
	});

	let activeGuide = $state<string | null>(null);

	function toggleGuide(id: string) {
		activeGuide = activeGuide === id ? null : id;
	}
</script>

<SEO metadata={seoData} />

<div class="howto-page">
	<div class="container">
		<h1>How to Use roads.je</h1>
		<p class="intro">
			Welcome to roads.je! This guide will help you get started with viewing road closures,
			reporting incidents, and contributing to the community.
		</p>

		<section class="guide-section">
			<h2>Getting Started</h2>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('view-map')}>
					<div class="guide-title">
						<span class="guide-icon">🗺️</span>
						<h3>Viewing the Map</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'view-map'}>▼</span>
				</button>
				{#if activeGuide === 'view-map'}
					<div class="guide-content">
						<ol>
							<li>Visit <a href="/">roads.je</a> to see the interactive map of Jersey</li>
							<li>The map shows all current road closures and incidents</li>
							<li><strong>Coloured lines</strong> on roads indicate official closures from the States of Jersey:
								<ul>
									<li><strong>Solid lines</strong> - Currently active works</li>
									<li><strong>Red dashed lines</strong> - Upcoming road closures</li>
									<li><strong>Blue dashed lines</strong> - Upcoming diversions/traffic control</li>
									<li><strong>Gray lines</strong> - Finished works</li>
								</ul>
							</li>
							<li><strong>Coloured dots</strong> indicate user-reported closures</li>
							<li>Click on any marker or line to see more details about the closure</li>
							<li>Use pinch-to-zoom on mobile or scroll wheel on desktop to zoom in/out</li>
							<li>Drag the map to pan around the island</li>
						</ol>
						<div class="tip">
							<strong>Tip:</strong> Click the Legend button on the map to see the full colour guide for all closure types.
						</div>
					</div>
				{/if}
			</div>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('filter')}>
					<div class="guide-title">
						<span class="guide-icon">🔍</span>
						<h3>Filtering Closures</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'filter'}>▼</span>
				</button>
				{#if activeGuide === 'filter'}
					<div class="guide-content">
						<ol>
							<li>Click the <strong>Filter</strong> button on the map</li>
							<li>Choose which types of closures to show:
								<ul>
									<li><strong>Official</strong> - States of Jersey roadworks</li>
									<li><strong>User Reports</strong> - Community-submitted closures</li>
								</ul>
							</li>
							<li>Filter by closure type (Accident, Roadworks, Flooding, etc.)</li>
							<li>Filter by severity (Low, Medium, High)</li>
							<li>Filter by traffic impact level (for official closures)</li>
							<li>Toggle <strong>"Show Inactive"</strong> to include finished and upcoming closures</li>
							<li>Use the search box to find closures by location or road name</li>
						</ol>
						<div class="tip">
							<strong>Tip:</strong> Filters are saved automatically so they'll be remembered next time you visit.
						</div>
					</div>
				{/if}
			</div>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('closure-details')}>
					<div class="guide-title">
						<span class="guide-icon">📋</span>
						<h3>Viewing Closure Details</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'closure-details'}>▼</span>
				</button>
				{#if activeGuide === 'closure-details'}
					<div class="guide-content">
						<ol>
							<li>Click on any closure marker or line on the map</li>
							<li>A popup will appear showing:
								<ul>
									<li>Location name and description</li>
									<li>Type of closure and severity</li>
									<li>Start and end times (if known)</li>
									<li>Current status (Active Now, Upcoming, or Finished)</li>
									<li>Photos (if any have been uploaded)</li>
									<li>Trust score (for user reports)</li>
								</ul>
							</li>
							<li><strong>Multiple works on same road?</strong> Use the carousel:
								<ul>
									<li>Click the arrow buttons to navigate between closures</li>
									<li>Click the dots to jump to a specific closure</li>
									<li>Use left/right arrow keys on your keyboard</li>
								</ul>
							</li>
							<li>Click the Share button to copy a link to the closure</li>
						</ol>
						<div class="tip">
							<strong>Tip:</strong> Active works are shown first in the carousel, followed by upcoming and finished works.
						</div>
					</div>
				{/if}
			</div>
		</section>

		<section class="guide-section">
			<h2>Reporting Closures</h2>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('report-closure')}>
					<div class="guide-title">
						<span class="guide-icon">📍</span>
						<h3>How to Report a Closure</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'report-closure'}>▼</span>
				</button>
				{#if activeGuide === 'report-closure'}
					<div class="guide-content">
						<ol>
							<li>Click the <strong>Report</strong> button on the map</li>
							<li>Click on the map where the closure is located</li>
							<li>The location will be automatically detected, or you can search for an address</li>
							<li>Select the <strong>type</strong> of closure:
								<ul>
									<li>Accident - Traffic incidents</li>
									<li>Tree Down - Fallen trees</li>
									<li>Flooding - Water on roads</li>
									<li>Event - Parades, races, etc.</li>
									<li>Roadworks - Construction/repairs</li>
									<li>Other - Anything else</li>
								</ul>
							</li>
							<li>Select the <strong>severity</strong> (how badly the road is affected)</li>
							<li>Add an optional <strong>description</strong> with more details</li>
							<li>Upload <strong>photos</strong> if you have them (optional but helpful)</li>
							<li>Click <strong>Submit</strong> to create the report</li>
						</ol>
						<div class="tip">
							<strong>Tip:</strong> You can report anonymously, but logging in gives your reports a higher trust score.
						</div>
					</div>
				{/if}
			</div>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('add-photos')}>
					<div class="guide-title">
						<span class="guide-icon">📸</span>
						<h3>Adding Photos</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'add-photos'}>▼</span>
				</button>
				{#if activeGuide === 'add-photos'}
					<div class="guide-content">
						<ol>
							<li>When reporting a closure, click <strong>"Add Photos"</strong></li>
							<li>Select photos from your device or take a new photo on mobile</li>
							<li>Photos help others understand the situation better</li>
							<li>You can also add photos to existing closures:
								<ul>
									<li>Open the closure details page</li>
									<li>Click <strong>"Add Photo"</strong> (requires login)</li>
								</ul>
							</li>
						</ol>
						<div class="tip">
							<strong>Safety First:</strong> Never take photos while driving. Only photograph closures when safely parked or on foot.
						</div>
					</div>
				{/if}
			</div>
		</section>

		<section class="guide-section">
			<h2>Voting & Community</h2>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('voting')}>
					<div class="guide-title">
						<span class="guide-icon">👍</span>
						<h3>How to Vote on Closures</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'voting'}>▼</span>
				</button>
				{#if activeGuide === 'voting'}
					<div class="guide-content">
						<p>Voting helps the community verify reports. You must be logged in to vote.</p>
						<ol>
							<li>Open any user-reported closure</li>
							<li>You'll see three voting options:
								<ul>
									<li><strong>Confirm</strong> - The closure is real and still active (+1 trust)</li>
									<li><strong>Dispute</strong> - The report appears incorrect (-1 trust)</li>
									<li><strong>Resolved</strong> - The road has reopened</li>
								</ul>
							</li>
							<li>Click your vote - you can change it later if needed</li>
						</ol>
						<div class="tip">
							<strong>Note:</strong> If a closure gets 3+ "resolved" votes, it's automatically marked as resolved.
						</div>
					</div>
				{/if}
			</div>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('comments')}>
					<div class="guide-title">
						<span class="guide-icon">💬</span>
						<h3>Joining Discussions</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'comments'}>▼</span>
				</button>
				{#if activeGuide === 'comments'}
					<div class="guide-content">
						<ol>
							<li>Open any closure's detail page</li>
							<li>Scroll down to the <strong>Comments</strong> section</li>
							<li>Log in to add a comment</li>
							<li>Use comments to:
								<ul>
									<li>Share additional information about the closure</li>
									<li>Provide updates on changing conditions</li>
									<li>Ask questions about the situation</li>
									<li>Suggest alternative routes</li>
								</ul>
							</li>
						</ol>
						<div class="tip">
							<strong>Be helpful:</strong> Keep comments relevant and respectful. You can report inappropriate comments using the flag icon.
						</div>
					</div>
				{/if}
			</div>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('trust-score')}>
					<div class="guide-title">
						<span class="guide-icon">⭐</span>
						<h3>Understanding Trust Scores</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'trust-score'}>▼</span>
				</button>
				{#if activeGuide === 'trust-score'}
					<div class="guide-content">
						<p>Every user report has a trust score showing how reliable it is:</p>
						<ul>
							<li><strong>8+</strong> (Green) - Highly trusted, multiple confirmations</li>
							<li><strong>4-7</strong> (Amber) - Trusted, verified by community</li>
							<li><strong>1-3</strong> (Grey) - New report, not yet verified</li>
							<li><strong>0 or less</strong> - Hidden due to disputes</li>
						</ul>
						<p>Scores start at 5 for logged-in users, 1 for anonymous reports.</p>
					</div>
				{/if}
			</div>
		</section>

		<section class="guide-section">
			<h2>Your Account</h2>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('create-account')}>
					<div class="guide-title">
						<span class="guide-icon">👤</span>
						<h3>Creating an Account</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'create-account'}>▼</span>
				</button>
				{#if activeGuide === 'create-account'}
					<div class="guide-content">
						<ol>
							<li>Click <strong>"Login"</strong> in the top right corner</li>
							<li>Click <strong>"Create Account"</strong></li>
							<li>Enter your email address and create a password</li>
							<li>Check your email and click the verification link</li>
							<li>You're all set!</li>
						</ol>
						<p><strong>Benefits of having an account:</strong></p>
						<ul>
							<li>Your reports start with a higher trust score</li>
							<li>Vote on closures to help verify them</li>
							<li>Join discussions with comments</li>
							<li>Track your reporting history</li>
							<li>Build reputation in the community</li>
						</ul>
					</div>
				{/if}
			</div>

			<div class="guide-card">
				<button class="guide-header" onclick={() => toggleGuide('manage-reports')}>
					<div class="guide-title">
						<span class="guide-icon">📝</span>
						<h3>Managing Your Reports</h3>
					</div>
					<span class="guide-chevron" class:open={activeGuide === 'manage-reports'}>▼</span>
				</button>
				{#if activeGuide === 'manage-reports'}
					<div class="guide-content">
						<ol>
							<li>Log in to your account</li>
							<li>Click your profile icon and select <strong>"Account"</strong></li>
							<li>View all your submitted reports</li>
							<li>Click on any report to:
								<ul>
									<li>Edit the details</li>
									<li>Add more photos</li>
									<li>Mark it as resolved</li>
									<li>Delete it if needed</li>
								</ul>
							</li>
						</ol>
					</div>
				{/if}
			</div>
		</section>

		<section class="guide-section">
			<h2>Tips & Best Practices</h2>

			<div class="tips-grid">
				<div class="tip-card">
					<span class="tip-icon">🚗</span>
					<h4>Check Before You Travel</h4>
					<p>Open roads.je before leaving to check your route for any closures or delays.</p>
				</div>
				<div class="tip-card">
					<span class="tip-icon">🔔</span>
					<h4>Report What You See</h4>
					<p>If you encounter a closure not on the map, report it to help other drivers.</p>
				</div>
				<div class="tip-card">
					<span class="tip-icon">✅</span>
					<h4>Verify Reports</h4>
					<p>If you pass a reported closure, vote to confirm or mark it as resolved.</p>
				</div>
				<div class="tip-card">
					<span class="tip-icon">📱</span>
					<h4>Add to Home Screen</h4>
					<p>On mobile, add roads.je to your home screen for quick access like an app.</p>
				</div>
				<div class="tip-card">
					<span class="tip-icon">🎯</span>
					<h4>Check Time Status</h4>
					<p>Look for dashed lines to see upcoming works - red means full closures, blue means diversions.</p>
				</div>
				<div class="tip-card">
					<span class="tip-icon">🔄</span>
					<h4>Multiple Works?</h4>
					<p>When multiple roadworks overlap, use the carousel dots to see all of them at once.</p>
				</div>
			</div>
		</section>

		<section class="help-cta">
			<h2>Still Need Help?</h2>
			<p>Can't find what you're looking for? We're here to help!</p>
			<div class="cta-buttons">
				<a href="/about" class="btn btn-secondary">Learn More About roads.je</a>
				<a href="/contact" class="btn btn-primary">Contact Us</a>
			</div>
		</section>
	</div>
</div>

<style>
	.howto-page {
		padding: 2rem 1rem;
		max-width: 800px;
		margin: 0 auto;
	}

	h1 {
		font-size: 2rem;
		margin: 0 0 0.5rem;
	}

	.intro {
		font-size: 1.125rem;
		color: var(--color-text-secondary);
		margin: 0 0 2rem;
		line-height: 1.6;
	}

	.guide-section {
		margin-bottom: 2.5rem;
	}

	.guide-section h2 {
		font-size: 1.375rem;
		margin: 0 0 1rem;
		padding-bottom: 0.5rem;
		border-bottom: 2px solid var(--color-border);
	}

	.guide-card {
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		margin-bottom: 0.75rem;
		overflow: hidden;
	}

	.guide-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		padding: 1rem 1.25rem;
		background: none;
		border: none;
		cursor: pointer;
		text-align: left;
	}

	.guide-header:hover {
		background: var(--color-bg-secondary);
	}

	.guide-title {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.guide-icon {
		font-size: 1.25rem;
	}

	.guide-title h3 {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
		color: var(--color-text);
	}

	.guide-chevron {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		transition: transform 0.2s ease;
	}

	.guide-chevron.open {
		transform: rotate(180deg);
	}

	.guide-content {
		padding: 0 1.25rem 1.25rem;
		border-top: 1px solid var(--color-border);
		background: var(--color-bg-secondary);
	}

	.guide-content ol,
	.guide-content ul {
		margin: 1rem 0;
		padding-left: 1.5rem;
		color: var(--color-text-secondary);
	}

	.guide-content li {
		margin: 0.5rem 0;
		line-height: 1.6;
	}


	.guide-content p {
		margin: 1rem 0;
		color: var(--color-text-secondary);
		line-height: 1.6;
	}

	.tip {
		margin-top: 1rem;
		padding: 0.875rem 1rem;
		background: var(--color-bg);
		border-radius: var(--radius-md);
		border-left: 3px solid var(--color-primary);
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.tips-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 1rem;
	}

	.tip-card {
		padding: 1.25rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-lg);
		text-align: center;
	}

	.tip-icon {
		font-size: 2rem;
		display: block;
		margin-bottom: 0.75rem;
	}

	.tip-card h4 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}

	.tip-card p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
		line-height: 1.5;
	}

	.help-cta {
		text-align: center;
		padding: 2rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-lg);
		margin-top: 2rem;
	}

	.help-cta h2 {
		margin: 0 0 0.5rem;
		font-size: 1.25rem;
	}

	.help-cta p {
		margin: 0 0 1.25rem;
		color: var(--color-text-secondary);
	}

	.cta-buttons {
		display: flex;
		gap: 0.75rem;
		justify-content: center;
		flex-wrap: wrap;
	}

	/* Button styles inherit from global app.css */

	@media (max-width: 640px) {
		h1 {
			font-size: 1.5rem;
		}

		.intro {
			font-size: 1rem;
		}

		.guide-section h2 {
			font-size: 1.25rem;
		}

		.guide-header {
			padding: 0.875rem 1rem;
		}

		.guide-title h3 {
			font-size: 0.9375rem;
		}

		.guide-content {
			padding: 0 1rem 1rem;
		}

		.tips-grid {
			grid-template-columns: 1fr;
		}

		.help-cta {
			padding: 1.5rem;
		}

		.cta-buttons {
			flex-direction: column;
		}

		.cta-buttons .btn {
			width: 100%;
			text-align: center;
		}
	}
</style>
