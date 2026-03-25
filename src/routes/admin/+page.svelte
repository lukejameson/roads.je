<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { isOnline } from '$lib/offline';
	import { updateClosureAdmin } from '$lib/api';
	import type { ClosureStatus } from '$lib/types';
	import type { PageData } from './$types';

	import DashboardTab from './tabs/DashboardTab.svelte';
	import ClosuresTab from './tabs/ClosuresTab.svelte';
	import UsersTab from './tabs/UsersTab.svelte';
	import PhotosTab from './tabs/PhotosTab.svelte';
	import ModerationTab from './tabs/ModerationTab.svelte';
	import SettingsTab from './tabs/SettingsTab.svelte';

	let { data }: { data: PageData } = $props();

	let currentTab = $state<'dashboard' | 'closures' | 'users' | 'photos' | 'moderation' | 'settings'>('dashboard');
	let closures = $state<typeof data.closures>(data.closures);
	let users = $state<typeof data.users>(data.users);
	let photos = $state<typeof data.photos>(data.photos);
	let pendingReports = $state<typeof data.pendingReports>(data.pendingReports);
	let statusFilter = $state('all');
	let updating = $state<string | null>(null);
	let userFilter = $state('');
	let selectedClosures = $state<Set<string>>(new Set());
	let bulkAction = $state<'' | 'delete' | ClosureStatus>('');
	let performingBulk = $state(false);
	let photoViewerOpen = $state(false);
	let photoViewerIndex = $state(0);

	// Layer visibility settings - initialize from server data
	let layerVisibility = $state({
		busStops: data.layerVisibility?.busStops ?? false,
		busRoutes: data.layerVisibility?.busRoutes ?? false,
		roadRestrictions: data.layerVisibility?.roadRestrictions ?? false,
		schoolZones: data.layerVisibility?.schoolZones ?? false,
		roadEmbargos: data.layerVisibility?.roadEmbargos ?? false
	});
	let savingLayers = $state(false);
	let refreshingLayers = $state(false);
	let layerMessage = $state<{ type: 'success' | 'error'; text: string } | null>(null);

	// Moderation state
	let handlingReport = $state<string | null>(null);

	// Track previous data reference to avoid unnecessary updates
	let prevData = data;

	// Update state only when data reference changes (indicates refetch)
	// Use untrack to prevent circular dependencies
	$effect(() => {
		if (data !== prevData) {
			prevData = data;

			// Update state from new data
			closures = data.closures;
			users = data.users;
			pendingReports = data.pendingReports;
			photos = data.photos;
			layerVisibility = {
				busStops: data.layerVisibility?.busStops ?? false,
				busRoutes: data.layerVisibility?.busRoutes ?? false,
				roadRestrictions: data.layerVisibility?.roadRestrictions ?? false,
				schoolZones: data.layerVisibility?.schoolZones ?? false,
				roadEmbargos: data.layerVisibility?.roadEmbargos ?? false
			};
		}
	});

	async function updateStatus(id: string, status: string) {
		updating = id;
		try {
			const result = await updateClosureAdmin(id, { status });
			closures = closures.map(c =>
				c.id === id ? { ...c, status: result.closure.status } : c
			);
		} catch (e) {
			console.error('Update failed:', e);
			alert('Failed to update closure');
		} finally {
			updating = null;
		}
	}

	async function updateUserRole(userId: string, role: 'user' | 'admin') {
		if (!confirm(`Are you sure you want to change this user's role to ${role}?`)) return;

		try {
			const response = await fetch(`/api/admin/users/${userId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ role })
			});

			if (!response.ok) throw new Error('Failed to update user');

			users = users.map(u => u.id === userId ? { ...u, role } : u);
		} catch (e) {
			console.error('Update failed:', e);
			alert('Failed to update user role');
		}
	}

	async function toggleUserBan(userId: string, currentlyBanned: boolean) {
		const action = currentlyBanned ? 'unban' : 'ban';
		if (!confirm(`Are you sure you want to ${action} this user?`)) return;

		try {
			const response = await fetch(`/api/admin/users/${userId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ban: !currentlyBanned })
			});

			if (!response.ok) throw new Error(`Failed to ${action} user`);

			const result = await response.json();
			users = users.map(u => u.id === userId ? { ...u, bannedAt: result.user.bannedAt } : u);
		} catch (e) {
			console.error('Ban toggle failed:', e);
			alert(`Failed to ${action} user`);
		}
	}

	function toggleClosureSelection(id: string) {
		if (selectedClosures.has(id)) {
			selectedClosures.delete(id);
		} else {
			selectedClosures.add(id);
		}
		selectedClosures = selectedClosures;
	}

	function toggleAllClosures() {
		const filteredClosures = statusFilter === 'all'
			? closures
			: closures.filter(c => c.status === statusFilter);

		if (selectedClosures.size === filteredClosures.length) {
			selectedClosures.clear();
		} else {
			filteredClosures.forEach(c => selectedClosures.add(c.id));
		}
		selectedClosures = selectedClosures;
	}

	async function executeBulkAction() {
		if (selectedClosures.size === 0) {
			alert('No closures selected');
			return;
		}

		if (!bulkAction) {
			alert('Please select an action');
			return;
		}

		const ids = Array.from(selectedClosures);
		let confirmMsg = '';

		if (bulkAction === 'delete') {
			confirmMsg = `Are you sure you want to DELETE ${ids.length} closures? This cannot be undone.`;
		} else {
			confirmMsg = `Are you sure you want to set ${ids.length} closures to ${bulkAction}?`;
		}

		if (!confirm(confirmMsg)) return;

		performingBulk = true;
		try {
			const response = await fetch('/api/admin/closures/bulk', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					ids,
					action: bulkAction === 'delete' ? 'delete' : 'update_status',
					status: bulkAction !== 'delete' ? bulkAction : undefined
				})
			});

			if (!response.ok) throw new Error('Bulk action failed');

			// Update local state
			if (bulkAction === 'delete') {
				closures = closures.filter(c => !ids.includes(c.id));
			} else {
				const newStatus = bulkAction;
				closures = closures.map(c =>
					ids.includes(c.id) ? { ...c, status: newStatus } : c
				);
			}

			selectedClosures.clear();
			selectedClosures = selectedClosures;
			bulkAction = '';
		} catch (e) {
			console.error('Bulk action failed:', e);
			alert('Bulk action failed');
		} finally {
			performingBulk = false;
		}
	}

	async function deleteClosure(id: string) {
		if (!confirm('Are you sure you want to delete this closure? This cannot be undone.')) return;

		try {
			const response = await fetch(`/api/admin/closures/${id}`, {
				method: 'DELETE'
			});

			if (!response.ok) throw new Error('Delete failed');

			closures = closures.filter(c => c.id !== id);
		} catch (e) {
			console.error('Delete failed:', e);
			alert('Failed to delete closure');
		}
	}

	async function deletePhoto(photoId: string) {
		if (!confirm('Are you sure you want to delete this photo?')) return;

		try {
			const response = await fetch(`/api/admin/photos/${photoId}`, {
				method: 'DELETE'
			});

			if (!response.ok) throw new Error('Delete failed');

			photos = photos.filter(p => p.id !== photoId);
		} catch (e) {
			console.error('Delete failed:', e);
			alert('Failed to delete photo');
		}
	}

	function openPhotoViewer(index: number) {
		photoViewerIndex = index;
		photoViewerOpen = true;
	}

	function closePhotoViewer() {
		photoViewerOpen = false;
	}

	async function handlePhotoDelete(photoId: string) {
		const response = await fetch(`/api/admin/photos/${photoId}`, {
			method: 'DELETE'
		});

		if (!response.ok) {
			throw new Error('Failed to delete photo');
		}

		photos = photos.filter(p => p.id !== photoId);
	}

	async function saveLayerSettings() {
		savingLayers = true;
		layerMessage = null;
		try {
			const response = await fetch('/api/admin/settings', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ layerVisibility })
			});

			if (!response.ok) throw new Error('Failed to save settings');

			layerMessage = { type: 'success', text: 'Layer settings saved successfully' };
			setTimeout(() => layerMessage = null, 3000);
		} catch (e) {
			layerMessage = { type: 'error', text: 'Failed to save layer settings' };
		} finally {
			savingLayers = false;
		}
	}

	async function saveLayerSettingsAndReload() {
		await saveLayerSettings();
		// Reload the page data to reflect changes on the map
		await invalidateAll();
	}

	async function refreshLayers() {
		refreshingLayers = true;
		layerMessage = null;
		try {
			const response = await fetch('/api/admin/refresh-layers', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({})
			});

			if (!response.ok) throw new Error('Failed to refresh layers');

			layerMessage = { type: 'success', text: 'All reference layers refreshed from ArcGIS' };
			setTimeout(() => layerMessage = null, 5000);
		} catch (e) {
			layerMessage = { type: 'error', text: 'Failed to refresh layers' };
		} finally {
			refreshingLayers = false;
		}
	}

	async function handleReport(reportId: string, action: 'dismiss' | 'hide_comment' | 'hide_and_warn' | 'ban_user') {
		const actionLabels = {
			dismiss: 'dismiss this report',
			hide_comment: 'hide the comment',
			hide_and_warn: 'hide the comment and warn the user',
			ban_user: 'hide the comment and BAN the user'
		};

		if (!confirm(`Are you sure you want to ${actionLabels[action]}?`)) return;

		handlingReport = reportId;
		try {
			const response = await fetch(`/api/admin/reports/${reportId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action })
			});

			if (!response.ok) throw new Error('Failed to handle report');

			// Remove the report from the list
			pendingReports = pendingReports.filter(r => r.reportId !== reportId);
		} catch (e) {
			console.error('Handle report failed:', e);
			alert('Failed to handle report');
		} finally {
			handlingReport = null;
		}
	}

	function handleLayerVisibilityChange(key: string, value: boolean) {
		layerVisibility = { ...layerVisibility, [key]: value };
	}
</script>

<svelte:head>
	<title>Admin - roads.je</title>
</svelte:head>

<div class="admin-page">
	{#if !$isOnline}
		<div class="offline-warning">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<line x1="1" y1="1" x2="23" y2="23"/>
				<path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
				<path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
				<path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
				<path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
				<path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
				<line x1="12" y1="20" x2="12.01" y2="20"/>
			</svg>
			<span>You're offline. Admin actions will fail until you reconnect.</span>
		</div>
	{/if}

	<div class="page-header">
		<h1>Admin Dashboard</h1>
		<p>Manage users, closures, and view site statistics</p>
	</div>

	<nav class="tabs">
		<button
			class="tab"
			class:active={currentTab === 'dashboard'}
			onclick={() => currentTab = 'dashboard'}
		>
			Dashboard
		</button>
		<button
			class="tab"
			class:active={currentTab === 'closures'}
			onclick={() => currentTab = 'closures'}
		>
			Closures ({data.stats.totalClosures})
		</button>
		<button
			class="tab"
			class:active={currentTab === 'users'}
			onclick={() => currentTab = 'users'}
		>
			Users ({data.stats.totalUsers})
		</button>
		<button
			class="tab"
			class:active={currentTab === 'photos'}
			onclick={() => currentTab = 'photos'}
		>
			Photos ({data.stats.totalPhotos})
		</button>
		<button
			class="tab"
			class:active={currentTab === 'moderation'}
			onclick={() => currentTab = 'moderation'}
		>
			Moderation
			{#if data.stats.pendingReports > 0}
				<span class="tab-badge">{data.stats.pendingReports}</span>
			{/if}
		</button>
		<button
			class="tab"
			class:active={currentTab === 'settings'}
			onclick={() => currentTab = 'settings'}
		>
			Settings
		</button>
	</nav>

	<div class="tab-content">
		<div class="tab-panel" class:active={currentTab === 'dashboard'}>
			{#if currentTab === 'dashboard'}
				<DashboardTab
					stats={data.stats}
					userActivity={data.userActivity}
					potentialDuplicates={data.potentialDuplicates}
				/>
			{/if}
		</div>
		<div class="tab-panel" class:active={currentTab === 'closures'}>
			{#if currentTab === 'closures'}
				<ClosuresTab
					{closures}
					{statusFilter}
					{updating}
					{selectedClosures}
					{bulkAction}
					{performingBulk}
					onUpdateStatus={updateStatus}
					onDeleteClosure={deleteClosure}
					onToggleSelection={toggleClosureSelection}
					onToggleAllClosures={toggleAllClosures}
					onPerformBulkAction={executeBulkAction}
					onClearSelection={() => {selectedClosures.clear(); selectedClosures = selectedClosures;}}
					onStatusFilterChange={(filter) => statusFilter = filter}
					onBulkActionChange={(action) => bulkAction = action}
				/>
			{/if}
		</div>
		<div class="tab-panel" class:active={currentTab === 'users'}>
			{#if currentTab === 'users'}
				<UsersTab
					{users}
					{userFilter}
					onUpdateUserRole={updateUserRole}
					onToggleUserBan={toggleUserBan}
					onUserFilterChange={(filter) => userFilter = filter}
				/>
			{/if}
		</div>
		<div class="tab-panel" class:active={currentTab === 'photos'}>
			{#if currentTab === 'photos'}
				<PhotosTab
					{photos}
					{photoViewerOpen}
					{photoViewerIndex}
					user={data.user}
					onDeletePhoto={deletePhoto}
					onOpenPhotoViewer={openPhotoViewer}
					onClosePhotoViewer={closePhotoViewer}
					onHandlePhotoDelete={handlePhotoDelete}
				/>
			{/if}
		</div>
		<div class="tab-panel" class:active={currentTab === 'moderation'}>
			{#if currentTab === 'moderation'}
				<ModerationTab
					stats={data.stats}
					{pendingReports}
					{handlingReport}
					onHandleReport={handleReport}
				/>
			{/if}
		</div>
		<div class="tab-panel" class:active={currentTab === 'settings'}>
			{#if currentTab === 'settings'}
				<SettingsTab
					stats={data.stats}
					{layerVisibility}
					{savingLayers}
					{refreshingLayers}
					{layerMessage}
						onSaveLayerSettings={saveLayerSettingsAndReload}
					onRefreshLayers={refreshLayers}
					onLayerVisibilityChange={handleLayerVisibilityChange}
				/>
			{/if}
		</div>
	</div>
</div>

<style>
	.admin-page {
		max-width: 1400px;
		margin: 0 auto;
		padding: 1.5rem 1rem;
		/* Prevent layout shifts during tab switching */
		position: relative;
		/* Prevent horizontal overflow on mobile */
		overflow-x: hidden;
		width: 100%;
	}

	.offline-warning {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		margin-bottom: 1rem;
		background: rgba(239, 68, 68, 0.1);
		border: 1px solid rgba(239, 68, 68, 0.3);
		border-radius: var(--radius-md);
		color: #ef4444;
		font-size: 0.875rem;
		font-weight: 500;
	}

	.offline-warning svg {
		flex-shrink: 0;
	}

	.page-header {
		margin-bottom: 1.5rem;
		height: 64px;
		min-height: 64px;
		max-height: 64px;
		overflow: hidden;
	}

	.page-header h1 {
		margin: 0 0 4px;
		font-size: 1.75rem;
		line-height: 1.2;
	}

	.page-header p {
		margin: 0;
		color: var(--color-text-secondary);
		font-size: 0.9375rem;
		line-height: 1.4;
	}

	.tabs {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 2rem;
		border-bottom: 2px solid var(--color-border);
		overflow-x: auto;
		overflow-y: hidden;
		-webkit-overflow-scrolling: touch;
		scrollbar-width: thin;
		scrollbar-color: var(--color-border) transparent;
		height: 50px;
		min-height: 50px;
		max-height: 50px;
		align-items: flex-end;
	}

	.tabs::-webkit-scrollbar {
		height: 4px;
	}

	.tabs::-webkit-scrollbar-track {
		background: transparent;
	}

	.tabs::-webkit-scrollbar-thumb {
		background: var(--color-border);
		border-radius: var(--radius-sm);
	}

	.tab {
		padding: 0.75rem 1.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		font-family: var(--font-display);
		letter-spacing: -0.01em;
		border: none;
		border-bottom: 2px solid transparent;
		background: none;
		color: var(--color-text-secondary);
		cursor: pointer;
		margin-bottom: -2px;
		transition: all 0.2s ease;
		flex-shrink: 0;
		white-space: nowrap;
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		height: 48px; /* Fixed height for consistent layout */
	}

	.tab:hover {
		color: var(--color-text);
	}

	.tab.active {
		color: var(--color-primary);
		border-bottom-color: var(--color-primary);
		font-weight: 700;
	}

	.tab-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 20px;
		height: 20px;
		padding: 0 6px;
		font-size: 0.6875rem;
		font-weight: 600;
		background: var(--color-danger);
		color: white;
		border-radius: 10px;
		margin-left: 0.375rem;
	}

	.tab-content {
		min-height: 600px;
		/* Prevent layout shift during content changes */
		position: relative;
		/* Ensure content doesn't overflow on mobile */
		overflow-x: hidden;
		width: 100%;
	}

	.tab-panel {
		display: none;
	}

	.tab-panel.active {
		display: block;
	}

	@media (max-width: 768px) {
		.admin-page {
			padding: 1rem 0.75rem;
		}

		.page-header {
			height: 56px;
			min-height: 56px;
			max-height: 56px;
		}

		.page-header h1 {
			font-size: 1.5rem;
			line-height: 1.2;
		}

		.page-header p {
			font-size: 0.875rem;
			line-height: 1.4;
		}

		.tabs {
			gap: 0.25rem;
			margin-bottom: 1.5rem;
			height: 46px;
			min-height: 46px;
			max-height: 46px;
		}

		.tab {
			padding: 0.625rem 1rem;
			font-size: 0.8125rem;
			height: 44px;
		}

		.tab-content {
			min-height: 400px;
		}
	}

	@media (max-width: 480px) {
		.page-header {
			height: 48px;
			min-height: 48px;
			max-height: 48px;
		}

		.page-header h1 {
			font-size: 1.25rem;
			margin-bottom: 2px;
		}

		.page-header p {
			font-size: 0.8125rem;
		}

		.tabs {
			height: 42px;
			min-height: 42px;
			max-height: 42px;
		}

		.tab {
			padding: 0.5rem 0.75rem;
			font-size: 0.75rem;
			height: 40px;
		}

		.tab-badge {
			min-width: 18px;
			height: 18px;
			padding: 0 4px;
			font-size: 0.625rem;
		}

		.tab-content {
			min-height: 300px;
		}
	}
</style>
