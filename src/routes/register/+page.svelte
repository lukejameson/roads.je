<script lang="ts">
	import { register, logout } from '$lib/api';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let error = $state<string | null>(null);
	let loading = $state(false);
	let loggingOut = $state(false);

	// Password strength checks
	let hasMinLength = $derived(password.length >= 8);
	let hasLowercase = $derived(/[a-z]/.test(password));
	let hasUppercase = $derived(/[A-Z]/.test(password));
	let hasNumber = $derived(/[0-9]/.test(password));
	let passwordValid = $derived(hasMinLength && hasLowercase && hasUppercase && hasNumber);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = null;

		if (password !== confirmPassword) {
			error = 'Passwords do not match';
			return;
		}

		if (!passwordValid) {
			error = 'Password does not meet requirements';
			return;
		}

		loading = true;

		try {
			const result = await register(email, password);
			// Full page reload ensures cookies are properly read by the server
			// and the nav bar updates correctly
			if (result.requiresVerification) {
				window.location.href = '/verify';
			} else {
				window.location.href = '/';
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Registration failed';
		} finally {
			loading = false;
		}
	}

	async function handleLogout() {
		loggingOut = true;
		try {
			await logout();
			window.location.href = '/register';
		} catch (e) {
			console.error('Logout failed:', e);
		} finally {
			loggingOut = false;
		}
	}
</script>

<svelte:head>
	<title>Register - roads.je</title>
</svelte:head>

<div class="auth-page">
	<div class="auth-card card">
		{#if data.user}
			<div class="card-header">
				<h1>Already Logged In</h1>
				<p>You're logged in as {data.user.email}</p>
			</div>

			<div class="card-body">
				<p class="info-text">You already have an account and are logged in. Would you like to:</p>

				<div class="action-buttons">
					<a href="/account" class="btn btn-primary btn-lg btn-full">Go to Account</a>
					<a href="/" class="btn btn-secondary btn-lg btn-full">Go to Map</a>
					<button
						type="button"
						class="btn btn-secondary btn-lg btn-full"
						onclick={handleLogout}
						disabled={loggingOut}
					>
						{loggingOut ? 'Logging out...' : 'Logout & Create Different Account'}
					</button>
				</div>
			</div>
		{:else}
			<div class="card-header">
				<h1>Create Account</h1>
				<p>Join the roads.je community</p>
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
							autocomplete="new-password"
							minlength="8"
						/>
						<div class="password-requirements">
							<p class="req" class:met={hasMinLength}>At least 8 characters</p>
							<p class="req" class:met={hasLowercase}>One lowercase letter</p>
							<p class="req" class:met={hasUppercase}>One uppercase letter</p>
							<p class="req" class:met={hasNumber}>One number</p>
						</div>
					</div>

					<div class="form-group">
						<label class="label" for="confirm-password">Confirm Password</label>
						<input
							id="confirm-password"
							class="input"
							type="password"
							bind:value={confirmPassword}
							required
							autocomplete="new-password"
						/>
					</div>

					{#if error}
						<p class="error-text">{error}</p>
					{/if}

					<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={loading}>
						{loading ? 'Creating account...' : 'Create Account'}
					</button>
				</form>

				<p class="auth-footer">
					Already have an account? <a href="/login">Login</a>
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

	.password-requirements {
		margin: 0.5rem 0 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.25rem;
	}

	.req {
		margin: 0;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.req::before {
		content: '\2717 ';
		color: var(--color-danger, #dc2626);
	}

	.req.met {
		color: var(--color-success, #16a34a);
	}

	.req.met::before {
		content: '\2713 ';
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
