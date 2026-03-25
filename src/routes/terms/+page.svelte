<svelte:head>
	<title>Terms of Service - roads.je</title>
</svelte:head>

<div class="terms-page">
	<div class="container">
		<h1>Terms of Service</h1>
		<p class="last-updated">Last updated: January 2026</p>

		<section class="section">
			<h2>1. Acceptance of Terms</h2>
			<p>
				By accessing and using roads.je ("the Service"), you agree to be bound by these Terms of Service.
				If you do not agree to these terms, please do not use the Service.
			</p>
		</section>

		<section class="section">
			<h2>2. Description of Service</h2>
			<p>
				roads.je is a community platform that provides information about road closures in Jersey.
				The Service combines official data from the States of Jersey with user-submitted reports.
			</p>
			<p>
				<strong>Important:</strong> Information on this site is provided for general informational purposes only.
				Always verify road conditions through official channels and exercise caution when driving.
			</p>
		</section>

		<section class="section">
			<h2>3. User Accounts</h2>
			<p>To submit reports and vote on closures, you must create an account. You agree to:</p>
			<ul>
				<li>Provide accurate and complete registration information</li>
				<li>Keep your password secure and confidential</li>
				<li>Be responsible for all activities under your account</li>
				<li>Notify us immediately of any unauthorized use of your account</li>
			</ul>
		</section>

		<section class="section">
			<h2>4. User Content</h2>
			<p>
				When you submit reports, photos, or other content ("User Content"), you grant roads.je a
				non-exclusive, worldwide, royalty-free license to use, display, and distribute your content
				in connection with the Service.
			</p>
			<p>You agree not to submit content that:</p>
			<ul>
				<li>Is false, misleading, or intentionally inaccurate</li>
				<li>Infringes on any third party's intellectual property rights</li>
				<li>Contains personal information about others without their consent</li>
				<li>Is illegal, harmful, threatening, abusive, or harassing</li>
				<li>Contains malware, spam, or advertising</li>
			</ul>
		</section>

		<section class="section">
			<h2>5. Accuracy of Information</h2>
			<p>
				We strive to provide accurate information, but we cannot guarantee the accuracy, completeness,
				or timeliness of any information on the Service. Official closure data is sourced from the
				States of Jersey and user reports are community-submitted.
			</p>
			<p>
				<strong>You acknowledge that:</strong>
			</p>
			<ul>
				<li>Road conditions can change rapidly</li>
				<li>User-submitted reports may not be verified</li>
				<li>The Service should not be your only source of information for road conditions</li>
				<li>You use the information at your own risk</li>
			</ul>
		</section>

		<section class="section">
			<h2>6. Limitation of Liability</h2>
			<p>
				To the fullest extent permitted by law, roads.je and its operators shall not be liable for
				any indirect, incidental, special, consequential, or punitive damages arising from your use
				of the Service or reliance on information provided.
			</p>
		</section>

		<section class="section">
			<h2>7. Termination</h2>
			<p>
				We reserve the right to suspend or terminate your account at any time, with or without cause,
				including for violation of these terms. You may delete your account at any time.
			</p>
		</section>

		<section class="section">
			<h2>8. Changes to Terms</h2>
			<p>
				We may update these terms from time to time. Continued use of the Service after changes
				constitutes acceptance of the new terms.
			</p>
		</section>

		<hr />

		<h1 id="privacy">Privacy Policy</h1>
		<p class="last-updated">Last updated: January 2025</p>

		<section class="section">
			<h2>Information We Collect</h2>

			<h3>Account Information</h3>
			<p>When you create an account, we collect:</p>
			<ul>
				<li>Email address</li>
				<li>Password (stored securely using bcrypt hashing)</li>
				<li>Username (optional)</li>
			</ul>

			<h3>Usage Information</h3>
			<p>We automatically collect:</p>
			<ul>
				<li>IP addresses (for rate limiting and security)</li>
				<li>Pages visited and actions taken</li>
				<li>Browser type and device information</li>
			</ul>

			<h3>User Content</h3>
			<p>Content you submit, including:</p>
			<ul>
				<li>Road closure reports</li>
				<li>Photos</li>
				<li>Votes on reports</li>
			</ul>
		</section>

		<section class="section">
			<h2>How We Use Your Information</h2>
			<p>We use your information to:</p>
			<ul>
				<li>Provide and improve the Service</li>
				<li>Send you account-related emails (verification, password reset)</li>
				<li>Prevent abuse and ensure security</li>
				<li>Display your username on reports (if you choose to share it)</li>
			</ul>
		</section>

		<section class="section">
			<h2>Data Sharing</h2>
			<p>We do not sell your personal information. We may share information:</p>
			<ul>
				<li>With service providers who assist in operating the Service</li>
				<li>When required by law or to protect our rights</li>
				<li>In anonymized, aggregated form for analytics</li>
			</ul>
		</section>

		<section class="section">
			<h2>Data Security</h2>
			<p>
				We implement appropriate security measures to protect your information, including:
			</p>
			<ul>
				<li>Secure password hashing (bcrypt)</li>
				<li>HTTPS encryption</li>
				<li>Rate limiting to prevent abuse</li>
				<li>Regular security reviews</li>
			</ul>
		</section>

		<section class="section">
			<h2>Your Rights</h2>
			<p>You have the right to:</p>
			<ul>
				<li>Access your personal data</li>
				<li>Correct inaccurate information</li>
				<li>Delete your account and associated data</li>
				<li>Export your data</li>
			</ul>
			<p>
				To exercise these rights, please contact us through the information below.
			</p>
		</section>

		<section class="section">
			<h2>Cookies</h2>
			<p>
				We use essential cookies for authentication and session management.
				These are necessary for the Service to function and cannot be disabled.
			</p>
		</section>

		<section class="section">
			<h2>Contact</h2>
			<p>
				For questions about these terms or your privacy, please contact us at:
				<a href="mailto:contact@roads.je">contact@roads.je</a>
			</p>
		</section>
	</div>
</div>

<style>
	.terms-page {
		padding: 2rem 1rem;
		max-width: 800px;
		margin: 0 auto;
	}

	h1 {
		font-size: 2rem;
		margin: 0 0 0.5rem;
	}

	.last-updated {
		color: var(--color-text-muted);
		font-size: 0.875rem;
		margin-bottom: 2rem;
	}

	.section {
		margin-bottom: 2rem;
	}

	.section h2 {
		font-size: 1.25rem;
		margin: 0 0 0.75rem;
		color: var(--color-text);
	}

	.section h3 {
		font-size: 1rem;
		margin: 1rem 0 0.5rem;
		color: var(--color-text);
	}

	.section p {
		line-height: 1.7;
		color: var(--color-text-secondary);
		margin: 0 0 0.75rem;
	}

	ul {
		padding-left: 1.5rem;
		color: var(--color-text-secondary);
		margin: 0 0 0.75rem;
	}

	li {
		margin: 0.375rem 0;
		line-height: 1.6;
	}

	hr {
		border: none;
		border-top: 2px solid var(--color-border);
		margin: 3rem 0;
	}

	@media (max-width: 640px) {
		h1 {
			font-size: 1.5rem;
		}

		.section h2 {
			font-size: 1.1rem;
		}
	}
</style>
