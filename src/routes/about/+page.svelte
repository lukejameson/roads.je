<script>
	import SEO from '$lib/components/SEO.svelte';
	import { generateMetaTags } from '$lib/utils/seo';
	import { env } from '$env/dynamic/public';

	const seoData = generateMetaTags({
		title: 'About',
		description: 'Learn about roads.je - the community-powered platform for tracking road closures in Jersey. Combining official States of Jersey data with real-time community reports.',
		keywords: ['about roads.je', 'Jersey road closures', 'community reporting', 'road conditions Jersey']
	});

	// Get Buy Me a Coffee URL from environment
	const buyMeACoffeeUrl = env.PUBLIC_BUY_ME_A_COFFEE_URL;
</script>

<SEO metadata={seoData} />

<div class="about-page">
	<div class="container">
		<h1>About roads.je</h1>

		<section class="section">
			<h2>What is roads.je?</h2>
			<p>
				roads.je is a community-powered platform for tracking road closures in Jersey.
				We combine official data from the States of Jersey with real-time reports from local residents
				to give you the most up-to-date picture of road conditions on the island.
			</p>
			<div class="howto-cta">
				<p>New to roads.je?</p>
				<a href="/how-to" class="btn btn-primary">View Our Guides</a>
			</div>
		</section>

		<section class="section">
			<h2>How It Works</h2>

			<div class="feature">
				<h3>Official Closures</h3>
				<p>
					We automatically pull data from the States of Jersey's official roadworks system.
					Official closures are shown as <strong>coloured lines on the road</strong> indicating the type of disruption.
					Click the legend button on the map to see what each line colour means.
				</p>
			</div>

			<div class="feature">
				<h3>User Reports</h3>
				<p>
					Anyone can report a road closure they encounter. User reports are shown as
					<strong>coloured dot markers</strong> on the map, with the colour indicating the type of incident.
					User reports are especially valuable for unexpected incidents like accidents, fallen trees,
					or flooding that aren't in the official system.
				</p>
			</div>

			<div class="feature">
				<h3>Community Voting</h3>
				<p>
					Users can vote on reported closures to help verify their accuracy:
				</p>
				<ul>
					<li><strong>Confirm</strong> - The closure is real and still active</li>
					<li><strong>Dispute</strong> - The report appears to be incorrect</li>
					<li><strong>Resolved</strong> - The road has reopened</li>
				</ul>
			</div>

			<div class="feature">
				<h3>Feedback on Official Data</h3>
				<p>
					Official closure data comes from the States of Jersey, but sometimes it may not reflect
					real-world conditions. You can provide feedback on official closures too:
				</p>
				<ul>
					<li><strong>Confirm</strong> - The official closure information is accurate</li>
					<li><strong>Dispute</strong> - Report an issue with the official data (road is actually open, wrong dates, wrong location, etc.)</li>
					<li><strong>Resolved</strong> - The road has reopened ahead of schedule</li>
				</ul>
				<p class="feature-note">
					When multiple users dispute an official closure, administrators are automatically notified
					to review and update the information.
				</p>
			</div>

			<div class="feature">
				<h3>Discussion</h3>
				<p>
					Each closure has a discussion section where logged-in users can share additional
					information, ask questions, or provide updates. This helps the community stay
					informed about changing conditions.
				</p>
			</div>

			<div class="feature">
				<h3>Bus Route Information</h3>
				<p>
					Official closures automatically display which bus routes are affected, helping
					commuters plan alternative travel arrangements. When 5 or more routes are impacted,
					a warning is shown to highlight significant disruption.
				</p>
			</div>

			<div class="feature">
				<h3>Overlapping Works</h3>
				<p>
					When multiple roadworks affect the same road segment, clicking on the road will show
					all overlapping closures with an intuitive carousel interface. Active works are shown
					first, followed by upcoming and finished works, all sorted by start date.
				</p>
				<p>
					Navigate between overlapping closures using:
				</p>
				<ul>
					<li><strong>Arrow buttons</strong> in the closure popup</li>
					<li><strong>Dot indicators</strong> below the closure details (click any dot to jump directly)</li>
					<li><strong>Keyboard arrows</strong> (left/right) when the popup is open</li>
				</ul>
				<p class="feature-note">
					This helps you see all work happening on a road at once, so you can plan around multiple
					closures, diversions, or restrictions in the same area.
				</p>
			</div>

			<div class="feature">
				<h3>Time-Aware Display</h3>
				<p>
					roads.je automatically tracks when closures are active based on their start and end times,
					showing you which closures are affecting roads <strong>right now</strong>.
				</p>
				<ul>
					<li><strong>Active closures</strong> - shown with full color and opacity (affecting roads now)</li>
					<li><strong>Finished closures</strong> - shown with gray color and reduced opacity (past their end time)</li>
					<li><strong>Upcoming works</strong> - shown with dashed lines using their type-specific colors (not yet started)</li>
				</ul>
				<p>
					Each closure popup displays its current status ("Active Now", "Finished", or "Not Yet Active")
					with timing information like "Ended 2 hours ago" or "Starts in 3 hours". You can filter
					finished/upcoming closures using the map filters if you want to see only currently active closures.
				</p>
				<p class="feature-note">
					Official closures marked as "Finished" by the States of Jersey are completely removed
					from the map as they represent fully completed roadworks with no residual effects.
				</p>
			</div>
		</section>

		<section class="section">
			<h2>Trust Score System</h2>
			<p>
				Every user-reported closure has a <strong>trust score</strong> that indicates how reliable
				the report is likely to be. Higher scores mean more trustworthy reports.
			</p>

			<div class="score-explanation">
				<h3>How Trust Scores Work</h3>

				<div class="score-item">
					<div class="score-header">
						<span class="score-label">Starting Score</span>
					</div>
					<p>
						Reports from logged-in users start at <strong>5 points</strong>.
						Anonymous reports start at <strong>1 point</strong>.
					</p>
				</div>

				<div class="score-item">
					<div class="score-header">
						<span class="score-label">Vote Effects</span>
					</div>
					<ul>
						<li><strong>Confirm vote:</strong> +1 point</li>
						<li><strong>Dispute vote:</strong> -1 point</li>
						<li><strong>Resolved vote:</strong> No change (but may resolve the closure)</li>
					</ul>
				</div>

				<div class="score-item">
					<div class="score-header">
						<span class="score-label">Automatic Resolution</span>
					</div>
					<p>
						If a closure receives <strong>3 or more "resolved" votes</strong>, it's automatically
						marked as resolved. If the trust score drops <strong>below 0</strong>,
						the report is hidden from the map.
					</p>
				</div>

				<div class="score-item">
					<div class="score-header">
						<span class="score-label">Score Ranges</span>
					</div>
					<div class="score-ranges">
						<div class="range">
							<span class="range-score high">8+</span>
							<span>Highly trusted - multiple confirmations</span>
						</div>
						<div class="range">
							<span class="range-score medium">4-7</span>
							<span>Trusted - verified by community</span>
						</div>
						<div class="range">
							<span class="range-score low">1-3</span>
							<span>New report - not yet verified</span>
						</div>
						<div class="range">
							<span class="range-score hidden">0 or less</span>
							<span>Hidden - disputed by community</span>
						</div>
					</div>
				</div>
			</div>
		</section>

		<section class="section">
			<h2>Map Legend</h2>
			<p>
				The map uses different visual indicators to show closure information at a glance.
				Click the <strong>Legend</strong> button on the map for a quick reference.
			</p>

			<div class="feature">
				<h3>Official Road Line Types</h3>
				<p>Official closures from the States of Jersey are shown as coloured lines on the affected roads:</p>
				<div class="legend-grid">
					<div class="legend-row">
						<span class="line-sample line-solid-red"></span>
						<span>Road Closure - road is fully closed</span>
					</div>
					<div class="legend-row">
						<span class="line-sample line-solid-yellow"></span>
						<span>Diversion (All Vehicles) - alternative route for all traffic</span>
					</div>
					<div class="legend-row">
						<span class="line-sample line-striped-yellow"></span>
						<span>Diversion (Cars Only) - alternative route for cars only</span>
					</div>
					<div class="legend-row">
						<span class="line-sample line-solid-blue"></span>
						<span>One Way - temporary one-way restriction</span>
					</div>
					<div class="legend-row">
						<span class="line-sample line-solid-green"></span>
						<span>Single Line Traffic / Lanes Reduced - partial restriction</span>
					</div>
				</div>
			</div>

			<div class="feature">
				<h3>Time Status Indicators</h3>
				<p>Closures are visually distinguished based on their current time status:</p>
				<div class="legend-grid">
					<div class="legend-row">
						<span class="line-sample line-solid-red" style="opacity: 1;"></span>
						<span>Active Now - currently affecting roads (solid line)</span>
					</div>
					<div class="legend-row">
						<span class="line-sample line-solid-gray" style="opacity: 0.5; background: #9ca3af;"></span>
						<span>Finished - ended, road may be clear</span>
					</div>
					<div class="legend-row">
						<span class="line-sample line-dashed-red"></span>
						<span>Upcoming Works - not yet started (dashed line)</span>
					</div>
				</div>
				<p class="feature-note">
					Upcoming works are shown with dashed lines using their type-specific colors: red for closures, yellow for diversions, blue for one-way, green for traffic management, and gray for other. You can toggle finished/upcoming closures in the map filters to focus on currently active closures only.
				</p>
			</div>

			<div class="feature">
				<h3>User Report Markers</h3>
				<p>User-submitted closures are shown as coloured dot markers. The colour indicates the type of incident:</p>
			</div>
		</section>

		<section class="section">
			<h2>Location Features</h2>
			<div class="content">
				<p>roads.je offers location tracking features to help you navigate road closures:</p>

				<h3>Track Location</h3>
				<p>
					The radar button (concentric circles icon) enables continuous GPS tracking. When active:
				</p>
				<ul>
					<li>Your position is shown as a blue marker on the map</li>
					<li>The marker updates in real-time as you move with smooth position interpolation</li>
					<li>You can still pan, zoom, and explore the map freely</li>
					<li>The map does not automatically follow your movement</li>
				</ul>
				<p>
					This mode is ideal when you want to see where you are while browsing the map or planning a route. GPS positions are smoothed to reduce jitter from signal variations.
				</p>

				<h3>Driving Mode (Mobile Only)</h3>
				<p>
					The compass button enables full navigation mode. When active:
				</p>
				<ul>
					<li>Automatically enables location tracking</li>
					<li>Camera locked to your position (continuously centered on you)</li>
					<li>Map automatically zooms to navigation level (zoom 17) for better detail</li>
					<li>Map rotates to match your device direction - the compass icon rotates in real-time as visual feedback</li>
					<li>Direction cone shows which way you're facing</li>
					<li>Keeps screen awake</li>
					<li>Auto-disables after 15 minutes of inactivity</li>
				</ul>
				<p>
					<strong>Note:</strong> Driving mode uses GPS continuously and may drain battery faster. It requires both location permission and device orientation permission (on iOS).
				</p>
			</div>
		</section>

		<section class="section">
			<h2>Closure Types</h2>
			<div class="types-grid">
				<div class="type-item">
					<span class="type-badge accident">Accident</span>
					<p>Traffic incidents, collisions</p>
				</div>
				<div class="type-item">
					<span class="type-badge tree_down">Tree Down</span>
					<p>Fallen trees blocking roads</p>
				</div>
				<div class="type-item">
					<span class="type-badge flooding">Flooding</span>
					<p>Water on roads, flooded areas</p>
				</div>
				<div class="type-item">
					<span class="type-badge event">Event</span>
					<p>Parades, races, public events</p>
				</div>
				<div class="type-item">
					<span class="type-badge roadworks">Roadworks</span>
					<p>Construction, repairs, maintenance</p>
				</div>
				<div class="type-item">
					<span class="type-badge other">Other</span>
					<p>Any other type of closure</p>
				</div>
			</div>
		</section>

		<section class="section">
			<h2>Severity Levels</h2>
			<p>Each closure has a severity level indicating how much it affects traffic:</p>
			<div class="severity-grid">
				<div class="severity-item">
					<span class="severity-badge low">Low</span>
					<p>Minor disruption - slight delays possible</p>
				</div>
				<div class="severity-item">
					<span class="severity-badge medium">Medium</span>
					<p>Moderate disruption - expect delays, consider alternatives</p>
				</div>
				<div class="severity-item">
					<span class="severity-badge high">High</span>
					<p>Major disruption - road blocked or significant delays</p>
				</div>
			</div>
		</section>

		<section class="section">
			<h2>Contributing</h2>
			<p>
				Help keep Jersey's roads safe and informed! You can contribute by:
			</p>
			<ul>
				<li>Reporting closures you encounter</li>
				<li>Voting on existing reports to verify or update them</li>
				<li>Adding photos to help others understand the situation</li>
				<li>Marking closures as resolved when roads reopen</li>
				<li>Joining discussions to share local knowledge and updates</li>
				<li>Reporting inappropriate comments to help keep discussions helpful</li>
			</ul>
			<p>Create an account to start contributing today:</p>
			<p>
				<a href="/register" class="btn btn-primary">Create an Account</a>
			</p>
		</section>

		{#if buyMeACoffeeUrl}
			<section class="section support-section">
				<h2>Support the Project</h2>
				<p>
					roads.je is free to use and maintained by the community. If you find it helpful,
					consider buying us a coffee to help keep the lights on!
				</p>
				<p>
					<a href={buyMeACoffeeUrl} target="_blank" rel="noopener noreferrer" class="btn-coffee">
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
							<path d="M2 21h19v-3H2v3zM20 8H4V6h16v2zm1.7-4.28L19.62 2 15 6.62 10.38 2l-2.08 1.72L4 2 2 4l2 2H2v2h20V6h2l-2-2.28zM7.5 12c-1.1 0-2-.9-2-2h10c0 1.1-.9 2-2 2h-6z" fill="currentColor"/>
						</svg>
						Buy Me a Coffee
					</a>
				</p>
			</section>
		{/if}

		<section class="section contact-cta">
			<h2>Get in Touch</h2>
			<p>
				Have questions, found a bug, or want to suggest a feature? We'd love to hear from you!
			</p>
			<p>
				<a href="/contact" class="btn btn-secondary">Contact Us</a>
			</p>
		</section>

		<footer class="about-footer">
			<div class="footer-links">
				<a href="https://www.facebook.com/profile.php?id=61586121464103" target="_blank" rel="noopener noreferrer" class="footer-link">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
						<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
					</svg>
					Follow us on Facebook
				</a>
				<a href="/changelog" class="footer-link">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
						<polyline points="14 2 14 8 20 8"/>
						<line x1="16" y1="13" x2="8" y2="13"/>
						<line x1="16" y1="17" x2="8" y2="17"/>
						<polyline points="10 9 9 9 8 9"/>
					</svg>
					Changelog
				</a>
				<a href="https://lukejameson.co.uk" target="_blank" rel="noopener noreferrer" class="footer-link">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<circle cx="12" cy="12" r="10"/>
						<path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
					</svg>
					Created by Luke Jameson
				</a>
			</div>
		</footer>
	</div>
</div>

<style>
	.about-page {
		padding: 2rem 1rem;
		max-width: 800px;
		margin: 0 auto;
	}

	h1 {
		font-size: 2rem;
		margin: 0 0 2rem;
	}

	.section {
		margin-bottom: 3rem;
	}

	.section h2 {
		font-size: 1.5rem;
		margin: 0 0 1rem;
		padding-bottom: 0.5rem;
		border-bottom: 2px solid var(--color-border);
	}

	.section p {
		line-height: 1.7;
		color: var(--color-text-secondary);
	}

	.feature {
		margin: 1.5rem 0;
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-lg);
	}

	.feature h3 {
		margin: 0 0 0.5rem;
		font-size: 1.1rem;
	}

	.feature p {
		margin: 0;
	}

	.feature ul {
		margin: 0.5rem 0 0;
		padding-left: 1.5rem;
	}

	.feature li {
		margin: 0.25rem 0;
		color: var(--color-text-secondary);
	}

	.feature-note {
		margin-top: 0.75rem;
		padding: 0.625rem 0.875rem;
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-sm);
		font-size: 0.875rem;
		border-left: 3px solid var(--color-primary);
	}


	.score-explanation {
		margin-top: 1.5rem;
	}

	.score-explanation h3 {
		font-size: 1.1rem;
		margin: 0 0 1rem;
	}

	.score-item {
		margin: 1rem 0;
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}

	.score-header {
		margin-bottom: 0.5rem;
	}

	.score-label {
		font-weight: 600;
		color: var(--color-text);
	}

	.score-item p {
		margin: 0;
	}

	.score-item ul {
		margin: 0;
		padding-left: 1.5rem;
	}

	.score-item li {
		margin: 0.25rem 0;
		color: var(--color-text-secondary);
	}

	.score-ranges {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.range {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.range-score {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 60px;
		padding: 0.25rem 0.5rem;
		border-radius: var(--radius-sm);
		font-size: 0.75rem;
		font-weight: 600;
		color: white;
	}

	.range-score.high { background: #22c55e; }
	.range-score.medium { background: #f59e0b; }
	.range-score.low { background: #6b7280; }
	.range-score.hidden { background: #ef4444; }

	.types-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 1rem;
		margin-top: 1rem;
	}

	.type-item {
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}

	.type-item p {
		margin: 0.5rem 0 0;
		font-size: 0.875rem;
	}

	.type-badge {
		display: inline-block;
		padding: 0.25rem 0.75rem;
		border-radius: var(--radius-sm);
		font-size: 0.75rem;
		font-weight: 600;
		color: white;
	}

	.type-badge.accident { background: #ef4444; }
	.type-badge.tree_down { background: #84cc16; }
	.type-badge.flooding { background: #3b82f6; }
	.type-badge.event { background: #a855f7; }
	.type-badge.roadworks { background: #f97316; }
	.type-badge.other { background: #6b7280; }

	/* Legend styles */
	.legend-grid {
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
		margin-top: 0.75rem;
	}

	.legend-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.line-sample {
		width: 32px;
		height: 5px;
		border-radius: 2px;
		flex-shrink: 0;
	}

	.line-dashed-red {
		background-image: linear-gradient(
			to right,
			#dc2626 0%, #dc2626 30%,
			transparent 30%, transparent 50%,
			#dc2626 50%, #dc2626 80%,
			transparent 80%, transparent 100%
		);
	}

	.line-solid-red {
		background-color: #dc2626;
	}

	.line-solid-yellow {
		background-color: #eab308;
	}

	.line-striped-yellow {
		background-image: linear-gradient(
			to right,
			#eab308 0%, #eab308 40%,
			transparent 40%, transparent 60%,
			#eab308 60%, #eab308 100%
		);
	}

	.line-solid-blue {
		background-color: #3b82f6;
	}

	.line-solid-green {
		background-color: #22c55e;
	}

	.line-solid-gray {
		background-color: #9ca3af;
	}

	/* Severity styles */
	.severity-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 1rem;
		margin-top: 1rem;
	}

	.severity-item {
		padding: 1rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}

	.severity-item p {
		margin: 0.5rem 0 0;
		font-size: 0.875rem;
	}

	.severity-badge {
		display: inline-block;
		padding: 0.25rem 0.75rem;
		border-radius: var(--radius-sm);
		font-size: 0.75rem;
		font-weight: 600;
		color: white;
	}

	.severity-badge.low { background: #22c55e; }
	.severity-badge.medium { background: #f59e0b; }
	.severity-badge.high { background: #ef4444; }

	ul {
		padding-left: 1.5rem;
		color: var(--color-text-secondary);
	}

	li {
		margin: 0.5rem 0;
		line-height: 1.6;
	}

	/* Button styles inherit from global app.css, no need to override */

	.support-section {
		text-align: center;
		padding: 2rem;
		background: linear-gradient(135deg, #FFDD00 0%, #FBB034 100%);
		border-radius: var(--radius-lg);
	}

	.support-section h2 {
		color: #000;
		border-bottom: none;
	}

	.support-section p {
		color: #000;
	}

	.btn-coffee {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem 1.5rem;
		font-size: 1rem;
		font-weight: 600;
		color: #000;
		background: #fff;
		border: none;
		border-radius: var(--radius-md);
		text-decoration: none;
		transition: all 0.2s ease;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
	}

	.btn-coffee:hover {
		transform: translateY(-2px);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
		text-decoration: none;
	}

	.btn-coffee svg {
		flex-shrink: 0;
	}

	.contact-cta {
		text-align: center;
		padding: 2rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-lg);
	}

	.howto-cta {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-top: 1.5rem;
		padding: 1rem 1.25rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		border-left: 3px solid var(--color-primary);
	}

	.howto-cta p {
		margin: 0;
		font-weight: 500;
		color: var(--color-text);
	}

	.about-footer {
		margin-top: 3rem;
		padding-top: 2rem;
		border-top: 1px solid var(--color-border);
	}

	.footer-links {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem;
		justify-content: center;
	}

	.footer-link {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--color-text-secondary);
		text-decoration: none;
		font-size: 0.875rem;
		transition: color 0.2s;
	}

	.footer-link:hover {
		color: var(--color-primary);
	}

	.footer-link svg {
		flex-shrink: 0;
	}

	@media (max-width: 640px) {
		h1 {
			font-size: 1.5rem;
		}

		.section h2 {
			font-size: 1.25rem;
		}

		.types-grid {
			grid-template-columns: 1fr;
		}

		.severity-grid {
			grid-template-columns: 1fr;
		}

		.legend-row {
			font-size: 0.8125rem;
		}

		.howto-cta {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.75rem;
		}
	}
</style>
