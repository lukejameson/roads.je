<script lang="ts">
	import type { User } from '$lib/types';
	import { logout } from '$lib/api';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { env } from '$env/dynamic/public';
	import { isOnline, pendingCount, syncInProgress } from '$lib/offline';

	interface Props {
		user: User | null;
	}

	let { user }: Props = $props();

	// Derive offline status for indicator
	let showOfflineIndicator = $derived(!$isOnline || $pendingCount > 0 || $syncInProgress);
	let indicatorClass = $derived.by(() => {
		if ($syncInProgress) return 'syncing';
		if (!$isOnline) return 'offline';
		if ($pendingCount > 0) return 'pending';
		return '';
	});
	let indicatorTitle = $derived.by(() => {
		if ($syncInProgress) return 'Syncing...';
		if (!$isOnline) return 'Offline';
		if ($pendingCount > 0) return `${$pendingCount} pending`;
		return '';
	});

	const buyMeACoffeeUrl = env.PUBLIC_BUY_ME_A_COFFEE_URL;

	let menuOpen = $state(false);
	let loggingOut = $state(false);
	let headerEl: HTMLElement;

	// Update CSS variable when header height changes
	function updateHeaderHeight() {
		if (headerEl) {
			document.documentElement.style.setProperty('--header-height', `${headerEl.offsetHeight}px`);
		}
	}

	onMount(() => {
		updateHeaderHeight();
		window.addEventListener('resize', updateHeaderHeight);
		return () => window.removeEventListener('resize', updateHeaderHeight);
	});

	// Update height when verification status or menu state changes
	$effect(() => {
		// Reference these to trigger effect when they change
		const _ = user?.emailVerified;
		const __ = menuOpen;
		// Use setTimeout to ensure DOM has updated
		setTimeout(updateHeaderHeight, 0);
	});

	async function handleLogout() {
		loggingOut = true;
		try {
			await logout();
			window.location.href = '/';
		} catch (e) {
			console.error('Logout failed:', e);
		} finally {
			loggingOut = false;
		}
	}
</script>

<header class="header" bind:this={headerEl}>
	{#if user && !user.emailVerified}
		<div class="verification-banner">
			<span>Please verify your email address.</span>
			<a href="/verify">Verify now</a>
		</div>
	{/if}
	<div class="header-content">
		<a href="/" class="logo">
			<img src="/icons/icon-64-no-text.png" alt="roads.je" width="28" height="28" />
			<span>roads.je</span>
		</a>

		<nav class="nav-desktop">
			{#if showOfflineIndicator}
				<span class="offline-badge {indicatorClass}" title={indicatorTitle}>
					<span class="offline-badge-dot"></span>
					<span class="offline-badge-text">{indicatorTitle}</span>
				</span>
			{/if}
			<a href="/" class="nav-link" class:active={$page.url.pathname === '/'}>Map</a>
			<a href="/submit" class="nav-link" class:active={$page.url.pathname.startsWith('/submit')}>Report</a>
			<a href="/about" class="nav-link" class:active={$page.url.pathname === '/about'}>About</a>
			<a href="/contact" class="nav-link" class:active={$page.url.pathname === '/contact'}>Contact</a>
			{#if user}
				<a href="/account" class="nav-link" class:active={$page.url.pathname === '/account'}>Account</a>
				{#if user.role === 'admin'}
					<a href="/admin" class="nav-link" class:active={$page.url.pathname.startsWith('/admin')}>Admin</a>
				{/if}
				<button class="btn btn-secondary btn-sm" onclick={handleLogout} disabled={loggingOut}>
					{loggingOut ? 'Logging out...' : 'Logout'}
				</button>
			{:else}
				<a href="/login" class="btn btn-secondary btn-sm">Login</a>
				<a href="/register" class="btn btn-primary btn-sm">Register</a>
			{/if}
			{#if buyMeACoffeeUrl}
				<a href={buyMeACoffeeUrl} target="_blank" rel="noopener noreferrer" class="support-link" title="Support us">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
						<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
					</svg>
				</a>
			{/if}
		</nav>

		<div class="mobile-controls">
			{#if showOfflineIndicator}
				<span class="offline-badge offline-badge-mobile {indicatorClass}" title={indicatorTitle}>
					<span class="offline-badge-dot"></span>
					<span class="offline-badge-text">{indicatorTitle}</span>
				</span>
			{/if}
			<button class="menu-toggle" onclick={() => menuOpen = !menuOpen} aria-label="Toggle menu">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
					{#if menuOpen}
						<path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					{:else}
						<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					{/if}
				</svg>
			</button>
		</div>
	</div>

	{#if menuOpen}
		<nav class="nav-mobile">
			<a href="/" class="nav-link" onclick={() => menuOpen = false}>Map</a>
			<a href="/submit" class="nav-link" onclick={() => menuOpen = false}>Report</a>
			<a href="/about" class="nav-link" onclick={() => menuOpen = false}>About</a>
			<a href="/contact" class="nav-link" onclick={() => menuOpen = false}>Contact</a>
			{#if user}
				<a href="/account" class="nav-link" onclick={() => menuOpen = false}>Account</a>
				{#if user.role === 'admin'}
					<a href="/admin" class="nav-link" onclick={() => menuOpen = false}>Admin</a>
				{/if}
				<button class="nav-link logout-btn" onclick={handleLogout} disabled={loggingOut}>
					{loggingOut ? 'Logging out...' : 'Logout'}
				</button>
			{:else}
				<a href="/login" class="nav-link" onclick={() => menuOpen = false}>Login</a>
				<a href="/register" class="nav-link" onclick={() => menuOpen = false}>Register</a>
			{/if}
			{#if buyMeACoffeeUrl}
				<a href={buyMeACoffeeUrl} target="_blank" rel="noopener noreferrer" class="nav-link support-link-mobile" onclick={() => menuOpen = false}>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
						<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
					</svg>
					Support Us
				</a>
			{/if}
		</nav>
	{/if}
</header>

<style>
	.header {
		position: sticky;
		top: 0;
		z-index: 200;
		background: rgba(255, 255, 255, 0.9);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--color-border);
		/* Fix for iOS Safari sticky positioning bug */
		transform: translateZ(0);
		-webkit-transform: translateZ(0);
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}

	.header-content {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.75rem 1rem;
		max-width: 1400px;
		margin: 0 auto;
	}

	.logo {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--color-text);
		font-size: 1.25rem;
		font-weight: 700;
		font-family: var(--font-display);
		letter-spacing: -0.02em;
		text-decoration: none;
	}

	.logo img {
		display: block;
	}

	.offline-badge {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.25rem 0.5rem;
		border-radius: 9999px;
		font-size: 0.6875rem;
		font-weight: 500;
	}

	.offline-badge-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		flex-shrink: 0;
	}

	.offline-badge.offline {
		background: rgba(239, 68, 68, 0.1);
		color: #dc2626;
	}

	.offline-badge.offline .offline-badge-dot {
		background: #ef4444;
	}

	.offline-badge.pending {
		background: rgba(245, 158, 11, 0.1);
		color: #b45309;
	}

	.offline-badge.pending .offline-badge-dot {
		background: #f59e0b;
	}

	.offline-badge.syncing {
		background: rgba(59, 130, 246, 0.1);
		color: #1d4ed8;
	}

	.offline-badge.syncing .offline-badge-dot {
		background: #3b82f6;
		animation: pulse 1.5s ease infinite;
	}

	@keyframes pulse {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.5; transform: scale(0.8); }
	}

	.offline-badge-mobile {
		display: none;
	}

	.mobile-controls {
		display: none;
		align-items: center;
		gap: 0.5rem;
	}

	.nav-desktop {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.nav-link {
		color: var(--color-text-secondary);
		font-size: 0.875rem;
		font-weight: 500;
		text-decoration: none;
		transition: color 0.2s ease, background-color 0.2s ease;
		padding: 0.375rem 0.75rem;
		border-radius: var(--radius-md);
		position: relative;
	}

	.nav-link:hover {
		color: var(--color-text);
		background-color: var(--color-bg-secondary);
		text-decoration: none;
	}

	.nav-link.active {
		color: var(--color-primary);
		font-weight: 600;
		background-color: rgba(14, 165, 233, 0.1);
	}

	.nav-link.active::after {
		content: '';
		position: absolute;
		bottom: -2px;
		left: 0.75rem;
		right: 0.75rem;
		height: 2px;
		background: var(--color-primary);
		border-radius: 2px;
	}

	.support-link {
		display: flex;
		align-items: center;
		justify-content: center;
		color: #ef4444;
		opacity: 0.7;
		transition: opacity 0.15s ease, transform 0.15s ease;
		padding: 0.25rem;
	}

	.support-link:hover {
		opacity: 1;
		transform: scale(1.1);
		text-decoration: none;
	}

	.support-link-mobile {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: #ef4444 !important;
	}

	.support-link-mobile svg {
		flex-shrink: 0;
	}

	.menu-toggle {
		display: flex;
		padding: 0.5rem;
		background: none;
		border: none;
		color: var(--color-text);
		cursor: pointer;
		min-width: 44px;
		min-height: 44px;
		align-items: center;
		justify-content: center;
	}

	.nav-mobile {
		display: none;
		flex-direction: column;
		padding: 0.5rem 1rem 1rem;
		border-top: 1px solid var(--color-border);
	}

	.nav-mobile .nav-link {
		display: block;
		padding: 0.75rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.logout-btn {
		background: none;
		border: none;
		text-align: left;
		cursor: pointer;
	}

	.verification-banner {
		background: #fef3c7;
		color: #92400e;
		padding: 0.5rem 1rem;
		text-align: center;
		font-size: 0.875rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
	}

	.verification-banner a {
		color: #92400e;
		font-weight: 600;
		text-decoration: underline;
	}

	.verification-banner a:hover {
		color: #78350f;
	}

	@media (max-width: 768px) {
		.nav-desktop {
			display: none;
		}

		.mobile-controls {
			display: flex;
		}

		.nav-mobile {
			display: flex;
		}

		.offline-badge-mobile {
			display: flex;
			padding: 0.3rem;
		}

		.offline-badge-mobile .offline-badge-text {
			display: none;
		}

		.offline-badge-mobile .offline-badge-dot {
			width: 8px;
			height: 8px;
		}

		.verification-banner {
			flex-direction: column;
			gap: 0.25rem;
		}
	}
</style>
