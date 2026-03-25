<script lang="ts">
	let email = $state('');
	let error = $state<string | null>(null);
	let success = $state(false);
	let loading = $state(false);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();

		if (loading) return;

		error = null;
		loading = true;

		try {
			const response = await fetch('/api/auth/forgot-password', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email })
			});

			const result = await response.json();

			if (!response.ok) {
				error = result.error || 'Failed to send reset email';
				return;
			}

			success = true;
		} catch (e) {
			error = 'An error occurred. Please try again.';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>Forgot Password - roads.je</title>
</svelte:head>

<div class="forgot-page">
	<div class="forgot-card card">
		<div class="card-header">
			<h1>Forgot Password</h1>
			{#if !success}
				<p>Enter your email address and we'll send you a link to reset your password.</p>
			{/if}
		</div>

		<div class="card-body">
			{#if success}
				<div class="success-message">
					<svg width="48" height="48" viewBox="0 0 48 48" fill="none" class="success-icon">
						<circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="2" />
						<path d="M16 24l6 6 12-12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
					<h2>Check your email</h2>
					<p>
						If an account exists with <strong>{email}</strong>, we've sent a password reset link.
						Please check your inbox and spam folder.
					</p>
					<p class="note">The link will expire in 1 hour.</p>
					<a href="/login" class="btn btn-primary">Back to Login</a>
				</div>
			{:else}
				<form onsubmit={handleSubmit}>
					<div class="form-group">
						<label for="email" class="label">Email</label>
						<input
							type="email"
							id="email"
							class="input"
							bind:value={email}
							placeholder="your@email.com"
							required
							disabled={loading}
						/>
					</div>

					{#if error}
						<p class="error-text">{error}</p>
					{/if}

					<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={loading}>
						{loading ? 'Sending...' : 'Send Reset Link'}
					</button>
				</form>

				<p class="back-link">
					<a href="/login">Back to login</a>
				</p>
			{/if}
		</div>
	</div>
</div>

<style>
	.forgot-page {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2rem 1rem;
	}

	.forgot-card {
		width: 100%;
		max-width: 400px;
	}

	.card-header {
		text-align: center;
		padding: 2rem 1.5rem 1rem;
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

	.card-body {
		padding: 1.5rem;
	}

	.form-group {
		margin-bottom: 1rem;
	}

	.btn-full {
		width: 100%;
	}

	.btn-lg {
		margin-top: 0.5rem;
	}

	.error-text {
		color: var(--color-danger);
		font-size: 0.875rem;
		margin: 0 0 1rem;
	}

	.back-link {
		text-align: center;
		margin-top: 1.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--color-border);
		font-size: 0.875rem;
	}

	.success-message {
		text-align: center;
	}

	.success-icon {
		color: var(--color-success);
		margin-bottom: 1rem;
	}

	.success-message h2 {
		margin: 0 0 0.75rem;
		font-size: 1.25rem;
	}

	.success-message p {
		color: var(--color-text-secondary);
		font-size: 0.875rem;
		margin: 0 0 0.75rem;
		line-height: 1.6;
	}

	.success-message .note {
		color: var(--color-text-muted);
		font-size: 0.8125rem;
	}

	.success-message .btn {
		margin-top: 1.5rem;
	}
</style>
