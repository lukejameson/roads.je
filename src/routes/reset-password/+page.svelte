<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	let password = $state('');
	let confirmPassword = $state('');
	let error = $state<string | null>(null);
	let success = $state(false);
	let loading = $state(false);

	// Get token from URL
	let token = $derived($page.url.searchParams.get('token'));

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();

		if (loading) return;

		error = null;

		// Validate passwords match
		if (password !== confirmPassword) {
			error = 'Passwords do not match';
			return;
		}

		// Basic validation
		if (password.length < 8) {
			error = 'Password must be at least 8 characters';
			return;
		}

		loading = true;

		try {
			const response = await fetch('/api/auth/reset-password', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ token, password })
			});

			const result = await response.json();

			if (!response.ok) {
				error = result.error || 'Failed to reset password';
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
	<title>Reset Password - roads.je</title>
</svelte:head>

<div class="reset-page">
	<div class="reset-card card">
		<div class="card-header">
			<h1>Reset Password</h1>
			{#if !success && token}
				<p>Enter your new password below.</p>
			{/if}
		</div>

		<div class="card-body">
			{#if !token}
				<div class="error-state">
					<svg width="48" height="48" viewBox="0 0 48 48" fill="none" class="error-icon">
						<circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="2" />
						<path d="M18 18l12 12M30 18l-12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</svg>
					<h2>Invalid Link</h2>
					<p>This password reset link is invalid or missing the required token.</p>
					<a href="/forgot-password" class="btn btn-primary">Request New Link</a>
				</div>
			{:else if success}
				<div class="success-message">
					<svg width="48" height="48" viewBox="0 0 48 48" fill="none" class="success-icon">
						<circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="2" />
						<path d="M16 24l6 6 12-12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
					<h2>Password Reset!</h2>
					<p>Your password has been successfully reset. You can now log in with your new password.</p>
					<a href="/login" class="btn btn-primary">Go to Login</a>
				</div>
			{:else}
				<form onsubmit={handleSubmit}>
					<div class="form-group">
						<label for="password" class="label">New Password</label>
						<input
							type="password"
							id="password"
							class="input"
							bind:value={password}
							placeholder="At least 8 characters"
							required
							minlength="8"
							disabled={loading}
						/>
					</div>

					<div class="form-group">
						<label for="confirmPassword" class="label">Confirm Password</label>
						<input
							type="password"
							id="confirmPassword"
							class="input"
							bind:value={confirmPassword}
							placeholder="Confirm your password"
							required
							minlength="8"
							disabled={loading}
						/>
					</div>

					<div class="password-requirements">
						<p>Password must contain:</p>
						<ul>
							<li class:met={password.length >= 8}>At least 8 characters</li>
							<li class:met={/[a-z]/.test(password)}>One lowercase letter</li>
							<li class:met={/[A-Z]/.test(password)}>One uppercase letter</li>
							<li class:met={/[0-9]/.test(password)}>One number</li>
						</ul>
					</div>

					{#if error}
						<p class="error-text">{error}</p>
					{/if}

					<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={loading}>
						{loading ? 'Resetting...' : 'Reset Password'}
					</button>
				</form>
			{/if}
		</div>
	</div>
</div>

<style>
	.reset-page {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2rem 1rem;
	}

	.reset-card {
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

	.password-requirements {
		margin-bottom: 1rem;
		padding: 0.75rem;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
		font-size: 0.8125rem;
	}

	.password-requirements p {
		margin: 0 0 0.5rem;
		color: var(--color-text-secondary);
	}

	.password-requirements ul {
		margin: 0;
		padding-left: 1.25rem;
	}

	.password-requirements li {
		color: var(--color-text-muted);
		margin: 0.25rem 0;
	}

	.password-requirements li.met {
		color: var(--color-success);
	}

	.success-message,
	.error-state {
		text-align: center;
	}

	.success-icon {
		color: var(--color-success);
		margin-bottom: 1rem;
	}

	.error-icon {
		color: var(--color-danger);
		margin-bottom: 1rem;
	}

	.success-message h2,
	.error-state h2 {
		margin: 0 0 0.75rem;
		font-size: 1.25rem;
	}

	.success-message p,
	.error-state p {
		color: var(--color-text-secondary);
		font-size: 0.875rem;
		margin: 0 0 1.5rem;
		line-height: 1.6;
	}
</style>
