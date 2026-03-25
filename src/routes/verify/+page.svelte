<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let code = $state('');
	let error = $state<string | null>(null);
	let success = $state<string | null>(null);
	let loading = $state(false);
	let resending = $state(false);
	let lastAutoSubmittedCode = $state<string | null>(null);

	// Auto-submit when 6 digits entered (only once per unique code)
	$effect(() => {
		if (code.length === 6 && /^\d{6}$/.test(code) && code !== lastAutoSubmittedCode && !loading) {
			lastAutoSubmittedCode = code;
			handleVerify();
		}
	});

	async function handleVerify() {
		if (loading) return;

		error = null;
		success = null;
		loading = true;

		try {
			const response = await fetch('/api/auth/verify', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ code })
			});

			const result = await response.json();

			if (!response.ok) {
				error = result.error || 'Verification failed';
				// Reset auto-submit tracking so user can try again
				lastAutoSubmittedCode = null;
				return;
			}

			success = 'Email verified successfully! Redirecting...';
			setTimeout(() => {
				// Full page reload ensures cookies/session are properly read
				window.location.href = '/';
			}, 1500);
		} catch (e) {
			error = 'An error occurred. Please try again.';
			// Reset auto-submit tracking so user can try again
			lastAutoSubmittedCode = null;
		} finally {
			loading = false;
		}
	}

	async function handleResend() {
		if (resending) return;

		error = null;
		success = null;
		resending = true;

		try {
			const response = await fetch('/api/auth/verify', {
				method: 'PUT'
			});

			const result = await response.json();

			if (!response.ok) {
				error = result.error || 'Failed to resend code';
				return;
			}

			success = 'A new verification code has been sent to your email.';
			code = '';
			// Reset auto-submit tracking for new code
			lastAutoSubmittedCode = null;
		} catch (e) {
			error = 'An error occurred. Please try again.';
		} finally {
			resending = false;
		}
	}

	function handleInput(e: Event) {
		const input = e.target as HTMLInputElement;
		// Only allow digits
		code = input.value.replace(/\D/g, '').slice(0, 6);
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		handleVerify();
	}
</script>

<svelte:head>
	<title>Verify Email - roads.je</title>
</svelte:head>

<div class="verify-page">
	<div class="verify-card card">
		<div class="card-header">
			<div class="icon">
				<svg width="48" height="48" viewBox="0 0 48 48" fill="none">
					<circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="2" />
					<path d="M16 24l6 6 12-12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</div>
			<h1>Check your email</h1>
			<p>We sent a verification code to</p>
			<p class="email">{data.email}</p>
		</div>

		<div class="card-body">
			<form onsubmit={handleSubmit}>
				<div class="code-input-wrapper">
					<label for="code" class="sr-only">Verification code</label>
					<input
						id="code"
						type="text"
						inputmode="numeric"
						autocomplete="one-time-code"
						placeholder="000000"
						value={code}
						oninput={handleInput}
						class="code-input"
						maxlength="6"
						disabled={loading}
					/>
				</div>

				{#if error}
					<p class="error-text">{error}</p>
				{/if}

				{#if success}
					<p class="success-text">{success}</p>
				{/if}

				<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={loading || code.length !== 6}>
					{loading ? 'Verifying...' : 'Verify Email'}
				</button>
			</form>

			<div class="resend-section">
				<p>Didn't receive the code?</p>
				<button type="button" class="resend-btn" onclick={handleResend} disabled={resending}>
					{resending ? 'Sending...' : 'Resend code'}
				</button>
			</div>
		</div>
	</div>
</div>

<style>
	.verify-page {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2rem 1rem;
	}

	.verify-card {
		width: 100%;
		max-width: 400px;
	}

	.card-header {
		text-align: center;
		padding: 2rem 1.5rem 1rem;
	}

	.icon {
		color: var(--color-primary);
		margin-bottom: 1rem;
	}

	.card-header h1 {
		margin: 0 0 0.5rem;
		font-size: 1.5rem;
	}

	.card-header p {
		margin: 0;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
	}

	.email {
		font-weight: 600;
		color: var(--color-text);
		margin-top: 0.25rem;
	}

	.card-body {
		padding: 1.5rem;
	}

	.code-input-wrapper {
		margin-bottom: 1.5rem;
	}

	.code-input {
		width: 100%;
		padding: 1rem;
		font-size: 2rem;
		font-weight: 600;
		text-align: center;
		letter-spacing: 0.5em;
		border: 2px solid var(--color-border);
		border-radius: var(--radius-lg);
		background: var(--color-bg);
		color: var(--color-text);
		font-family: monospace;
	}

	.code-input:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	.code-input::placeholder {
		color: var(--color-text-muted);
		letter-spacing: 0.5em;
	}

	.btn-full {
		width: 100%;
	}

	.error-text {
		color: var(--color-danger, #dc2626);
		font-size: 0.875rem;
		margin: 0 0 1rem;
		text-align: center;
	}

	.success-text {
		color: var(--color-success, #16a34a);
		font-size: 0.875rem;
		margin: 0 0 1rem;
		text-align: center;
	}

	.resend-section {
		margin-top: 1.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--color-border);
		text-align: center;
	}

	.resend-section p {
		margin: 0 0 0.5rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.resend-btn {
		background: none;
		border: none;
		color: var(--color-primary);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		text-decoration: underline;
	}

	.resend-btn:hover {
		color: var(--color-primary-dark, #1d4ed8);
	}

	.resend-btn:disabled {
		color: var(--color-text-muted);
		cursor: not-allowed;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		border: 0;
	}
</style>
