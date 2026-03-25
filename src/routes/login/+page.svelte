<script lang="ts">
	import { login, logout } from '$lib/api';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let email = $state('');
	let password = $state('');
	let error = $state<string | null>(null);
	let loading = $state(false);
	let loggingOut = $state(false);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		loading = true;

		try {
			await login(email, password);
			// Full page reload ensures cookies are properly read by the server
			// and the nav bar updates correctly
			window.location.href = '/';
		} catch (e) {
			error = e instanceof Error ? e.message : 'Login failed';
		} finally {
			loading = false;
		}
	}

	async function handleLogout() {
		loggingOut = true;
		try {
			await logout();
			window.location.href = '/login';
		} catch (e) {
			console.error('Logout failed:', e);
		} finally {
			loggingOut = false;
		}
	}
</script>

<svelte:head>
	<title>Login - roads.je</title>
</svelte:head>

<div class="auth-page">
	<div class="auth-card card">
		{#if data.user}
			<div class="card-header">
				<h1>Already Logged In</h1>
				<p>You're logged in as {data.user.email}</p>
			</div>

			<div class="card-body">
				<p class="info-text">You're already logged in. Would you like to:</p>

				<div class="action-buttons">
					<a href="/account" class="btn btn-primary btn-lg btn-full">Go to Account</a>
					<a href="/" class="btn btn-secondary btn-lg btn-full">Go to Map</a>
					<button
						type="button"
						class="btn btn-secondary btn-lg btn-full"
						onclick={handleLogout}
						disabled={loggingOut}
					>
						{loggingOut ? 'Logging out...' : 'Logout & Login as Different User'}
					</button>
				</div>
			</div>
		{:else}
			<div class="card-header">
				<h1>Login</h1>
				<p>Welcome back to roads.je</p>
			</div>

			<div class="card-body">
				<form onsubmit={handleSubmit}>
					<div class="form-group">
						<label class="label" for="email">Email</label>
						<input
							id="email"
							class="input"
							type="email"
							bind:value={email}
							required
							autocomplete="email"
						/>
					</div>

					<div class="form-group">
						<label class="label" for="password">Password</label>
						<input
							id="password"
							class="input"
							type="password"
							bind:value={password}
							required
							autocomplete="current-password"
						/>
						<a href="/forgot-password" class="forgot-link">Forgot password?</a>
					</div>

					{#if error}
						<p class="error-text">{error}</p>
					{/if}

					<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={loading}>
						{loading ? 'Logging in...' : 'Login'}
					</button>
				</form>

				<p class="auth-footer">
					Don't have an account? <a href="/register">Register</a>
				</p>
			</div>
		{/if}
	</div>
</div>

<style>
	.auth-page {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2rem 1rem;
	}

	.auth-card {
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

	.auth-footer {
		margin: 1.5rem 0 0;
		text-align: center;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.forgot-link {
		display: block;
		margin-top: 0.5rem;
		font-size: 0.8125rem;
		color: var(--color-text-secondary);
	}

	.forgot-link:hover {
		color: var(--color-primary);
	}

	.info-text {
		margin-bottom: 1.5rem;
		text-align: center;
		color: var(--color-text-secondary);
	}

	.action-buttons {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
</style>
