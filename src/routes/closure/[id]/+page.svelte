<script lang="ts">
	import { goto } from '$app/navigation';
	import MapView from '$lib/components/MapView.svelte';
	import VoteButtons from '$lib/components/VoteButtons.svelte';
	import TrustScoreBadge from '$lib/components/TrustScoreBadge.svelte';
	import PhotoViewer from '$lib/components/PhotoViewer.svelte';
	import PhotoUploader from '$lib/components/PhotoUploader.svelte';
	import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS, CLOSURE_TYPE_COLORS, type ClosureType, type Severity } from '$lib/types';
	import { vote, deleteClosure, updateClosure, attachPhotos, isOfflineResult } from '$lib/api';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let closure = $state<typeof data.closure>({} as any);
	let deleting = $state(false);
	let editing = $state(false);
	let saving = $state(false);
	let photoViewerOpen = $state(false);
	let photoViewerIndex = $state(0);
	let newPhotos = $state<{ id: string; url: string }[]>([]);
	let photosToDelete = $state<Set<string>>(new Set());

	// Edit form state (initialized by effect)
	let editForm = $state({
		location_name: '',
		type: 'accident' as ClosureType,
		severity: 'medium' as Severity,
		description: '',
		start_time: '',
		end_time: ''
	});

	// Update closure when data changes
	$effect(() => {
		// Guard against undefined data during navigation
		if (!data.closure || !data.closure.locationName) return;

		// Read all values from data.closure to avoid creating a dependency on the local closure state
		const c = data.closure;
		closure = c;
		// Also update editForm to stay in sync with loaded closure
		editForm = {
			location_name: c.locationName,
			type: c.type,
			severity: c.severity,
			description: c.description || '',
			start_time: c.startTime ? new Date(c.startTime).toISOString().slice(0, 16) : '',
			end_time: c.endTime ? new Date(c.endTime).toISOString().slice(0, 16) : ''
		};
	});

	function formatDate(date: Date | string | null): string {
		if (!date) return 'N/A';
		const d = typeof date === 'string' ? new Date(date) : date;
		return d.toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	async function handleVote(voteType: 'confirm' | 'dispute' | 'resolved') {
		try {
			const result = await vote(closure.id, voteType);

			// Check if this was an offline submission
			if (isOfflineResult(result)) {
				// Vote is queued - don't update UI immediately
				console.log('Vote queued for later:', result.message);
				return;
			}

			closure = {
				...closure,
				trustScore: result.trustScore,
				status: result.status as any,
				voteCounts: result.voteCounts,
				userVote: result.userVote
			};
		} catch (e) {
			console.error('Vote failed:', e);
		}
	}

	async function handleDelete() {
		if (!confirm('Are you sure you want to delete this closure?')) return;

		deleting = true;
		try {
			await deleteClosure(closure.id);
			goto('/');
		} catch (e) {
			console.error('Delete failed:', e);
			alert('Failed to delete closure');
		} finally {
			deleting = false;
		}
	}

	function handleEdit() {
		// Reset form state
		editForm = {
			location_name: closure.locationName,
			type: closure.type,
			severity: closure.severity,
			description: closure.description || '',
			start_time: new Date(closure.startTime).toISOString().slice(0, 16),
			end_time: closure.endTime ? new Date(closure.endTime).toISOString().slice(0, 16) : ''
		};
		newPhotos = [];
		photosToDelete = new Set();
		editing = true;
	}

	function handleCancelEdit() {
		editing = false;
		newPhotos = [];
		photosToDelete = new Set();
	}

	function handleNewPhotos(photos: { id: string; url: string }[]) {
		newPhotos = photos;
	}

	function toggleDeletePhoto(photoId: string) {
		if (photosToDelete.has(photoId)) {
			photosToDelete.delete(photoId);
		} else {
			photosToDelete.add(photoId);
		}
		photosToDelete = new Set(photosToDelete);
	}

	async function handleSave() {
		saving = true;
		try {
			// Delete photos marked for deletion
			for (const photoId of photosToDelete) {
				await fetch(`/api/photos/${photoId}`, { method: 'DELETE' });
			}

			// Update closure details
			const result = await updateClosure(closure.id, {
				location_name: editForm.location_name,
				type: editForm.type,
				severity: editForm.severity,
				description: editForm.description || undefined,
				start_time: new Date(editForm.start_time).toISOString(),
				end_time: editForm.end_time ? new Date(editForm.end_time).toISOString() : null
			});

			// Attach new photos if any
			if (newPhotos.length > 0) {
				await attachPhotos(closure.id, newPhotos.map(p => p.id));
			}

			// Refetch closure to get updated photos
			const response = await fetch(`/api/closures/user/${closure.id}`);
			const data = await response.json();
			closure = data.closure;

			editing = false;
			newPhotos = [];
			photosToDelete = new Set();
		} catch (e) {
			console.error('Save failed:', e);
			alert('Failed to save changes');
		} finally {
			saving = false;
		}
	}

	let canEdit = $derived(
		data.user && (data.user.id === closure.userId || data.user.role === 'admin')
	);

	function openPhotoViewer(index: number) {
		photoViewerIndex = index;
		photoViewerOpen = true;
	}

	function closePhotoViewer() {
		photoViewerOpen = false;
	}

	async function handlePhotoDelete(photoId: string) {
		const response = await fetch(`/api/photos/${photoId}`, {
			method: 'DELETE'
		});

		if (!response.ok) {
			throw new Error('Failed to delete photo');
		}

		// Remove photo from closure
		closure = {
			...closure,
			photos: closure.photos?.filter(p => p.id !== photoId)
		};
	}

	let photoViewerPhotos = $derived(
		closure.photos?.map(photo => ({
			id: photo.id,
			url: photo.url,
			uploadedAt: closure.createdAt,
			uploadedBy: closure.submittedBy ?? undefined,
			closureId: closure.id,
			closureName: closure.locationName
		})) || []
	);

	// Map center derived from data.closure (available immediately from SSR)
	let mapCenter = $derived<[number, number] | undefined>(
		data.closure?.latitude && data.closure?.longitude
			? [parseFloat(data.closure.longitude), parseFloat(data.closure.latitude)]
			: undefined
	);
</script>

<svelte:head>
	<title>{closure.locationName} - roads.je</title>
</svelte:head>

<div class="closure-page">
	<div class="content-grid">
		<div class="map-section">
			<MapView
				userClosures={[closure]}
				initialCenter={mapCenter}
				initialZoom={16}
				filters={{
					showOfficial: false,
					showUser: true,
					types: [closure.type],
					severities: [closure.severity],
					tiaLevels: ['Low', 'Medium', 'High'],
					dateFrom: null,
					dateTo: null,
					minTrustScore: -100,
					searchQuery: '',
					showTimeInactive: true
				}}
			/>
		</div>

		<div class="details-section">
			<div class="card">
				<div class="card-header">
					<div class="header-badges">
						<span class="badge badge-{closure.type}">{CLOSURE_TYPE_LABELS[closure.type]}</span>
						<span class="badge badge-severity-{closure.severity}">{SEVERITY_LABELS[closure.severity]}</span>
						<span class="badge badge-status-{closure.status}">{closure.status}</span>
						<TrustScoreBadge score={closure.trustScore} />
					</div>
					<h1>{closure.locationName}</h1>
				</div>

				<div class="card-body">
					{#if editing}
						<!-- Edit Form -->
						<div class="edit-form">
							<div class="form-group">
								<label for="location">Location Name</label>
								<input
									id="location"
									type="text"
									bind:value={editForm.location_name}
									placeholder="Location name"
									class="form-input"
								/>
							</div>

							<div class="form-row">
								<div class="form-group">
									<label for="type">Type</label>
									<select id="type" bind:value={editForm.type} class="form-input">
										{#each Object.entries(CLOSURE_TYPE_LABELS) as [value, label]}
											<option value={value}>{label}</option>
										{/each}
									</select>
								</div>

								<div class="form-group">
									<label for="severity">Severity</label>
									<select id="severity" bind:value={editForm.severity} class="form-input">
										{#each Object.entries(SEVERITY_LABELS) as [value, label]}
											<option value={value}>{label}</option>
										{/each}
									</select>
								</div>
							</div>

							<div class="form-group">
								<label for="description">Description</label>
								<textarea
									id="description"
									bind:value={editForm.description}
									placeholder="Description (optional)"
									rows="3"
									class="form-input"
								></textarea>
							</div>

							<div class="form-row">
								<div class="form-group">
									<label for="start-time">Start Time</label>
									<input
										id="start-time"
										type="datetime-local"
										bind:value={editForm.start_time}
										class="form-input"
									/>
								</div>

								<div class="form-group">
									<label for="end-time">End Time (optional)</label>
									<input
										id="end-time"
										type="datetime-local"
										bind:value={editForm.end_time}
										class="form-input"
									/>
								</div>
							</div>

							<div class="form-group">
								<span>Photos</span>

								{#if closure.photos && closure.photos.length > 0}
									<div class="existing-photos">
										{#each closure.photos as photo}
											<div class="existing-photo" class:marked-delete={photosToDelete.has(photo.id)}>
												<img src={photo.url} alt="Road closure" />
												<button
													type="button"
													class="delete-toggle-btn"
													onclick={() => toggleDeletePhoto(photo.id)}
													aria-label={photosToDelete.has(photo.id) ? 'Keep photo' : 'Delete photo'}
												>
													{#if photosToDelete.has(photo.id)}
														<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
															<path d="M2 2L14 14M2 14L14 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
														</svg>
													{:else}
														<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
															<path d="M2 4h12M6 4V3h4v1m-1 0v7m-2-7v7m4-7v8a1 1 0 01-1 1H4a1 1 0 01-1-1V4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
														</svg>
													{/if}
												</button>
											</div>
										{/each}
									</div>
								{/if}

								<PhotoUploader maxFiles={3} onUpload={handleNewPhotos} />
							</div>

							<div class="edit-actions">
								<button
									type="button"
									class="btn btn-primary"
									onclick={handleSave}
									disabled={saving}
								>
									{saving ? 'Saving...' : 'Save Changes'}
								</button>
								<button
									type="button"
									class="btn btn-secondary"
									onclick={handleCancelEdit}
									disabled={saving}
								>
									Cancel
								</button>
							</div>
						</div>
					{:else}
						<!-- Read-only Details -->
						{#if closure.description}
							<div class="detail-section">
								<h3>Description</h3>
								<p>{closure.description}</p>
							</div>
						{/if}

					<div class="detail-section">
						<h3>Timing</h3>
						<dl>
							<dt>Started</dt>
							<dd>{formatDate(closure.startTime)}</dd>
							{#if closure.endTime}
								<dt>Expected End</dt>
								<dd>{formatDate(closure.endTime)}</dd>
							{/if}
							<dt>Reported</dt>
							<dd>{formatDate(closure.createdAt)}</dd>
							{#if closure.submittedBy}
								<dt>Reported by</dt>
								<dd class="username">@{closure.submittedBy}</dd>
							{/if}
							{#if closure.resolvedAt}
								<dt>Resolved</dt>
								<dd>{formatDate(closure.resolvedAt)}</dd>
							{/if}
						</dl>
					</div>

					<div class="detail-section">
						<h3>Location</h3>
						<p class="coords">
							{parseFloat(closure.latitude).toFixed(6)}, {parseFloat(closure.longitude).toFixed(6)}
						</p>
					</div>

					{#if closure.photos && closure.photos.length > 0}
						<div class="detail-section">
							<h3>Photos</h3>
							<div class="photos-grid">
								{#each closure.photos as photo, i}
									<button class="photo-thumbnail" onclick={() => openPhotoViewer(i)}>
										<img src={photo.url} alt="Road closure evidence {i + 1}" />
									</button>
								{/each}
							</div>
						</div>
					{/if}

					{#if closure.status === 'active'}
						<div class="detail-section">
							<h3>Is this closure accurate?</h3>
							<VoteButtons
								closureId={closure.id}
								voteCounts={closure.voteCounts}
								userVote={closure.userVote}
								onVote={handleVote}
							/>
						</div>
					{/if}
				{/if}

					{#if canEdit && !editing}
						<div class="actions">
							<button
								class="btn btn-primary"
								onclick={handleEdit}
							>
								Edit Report
							</button>
							<button
								class="btn btn-danger"
								onclick={handleDelete}
								disabled={deleting}
							>
								{deleting ? 'Deleting...' : 'Delete Report'}
							</button>
						</div>
					{/if}
				</div>
			</div>

			<a href="/" class="back-link">
				<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
					<path d="M10 12L6 8l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
				Back to map
			</a>
		</div>
	</div>
</div>

{#if photoViewerOpen && photoViewerPhotos.length > 0}
	<PhotoViewer
		photos={photoViewerPhotos}
		initialIndex={photoViewerIndex}
		onClose={closePhotoViewer}
		onDelete={handlePhotoDelete}
		canDelete={canEdit ?? undefined}
		user={data.user}
	/>
{/if}

<style>
	.closure-page {
		flex: 1;
		max-width: 1400px;
		margin: 0 auto;
		padding: 1.5rem 1rem;
		width: 100%;
	}

	.content-grid {
		display: grid;
		grid-template-columns: 1fr 450px;
		gap: 1.5rem;
	}

	.map-section {
		min-height: 400px;
		border-radius: var(--radius-lg);
		overflow: hidden;
		box-shadow: var(--shadow-md);
	}

	.details-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.card-header {
		padding: 1.5rem;
		border-bottom: 1px solid var(--color-border);
	}

	.header-badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}

	.badge {
		display: inline-block;
		padding: 0.25rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 500;
		border-radius: var(--radius-sm);
		text-transform: uppercase;
	}

	.badge-accident { background: var(--type-accident); color: white; }
	.badge-tree_down { background: var(--type-tree-down); color: white; }
	.badge-flooding { background: var(--type-flooding); color: white; }
	.badge-event { background: var(--type-event); color: white; }
	.badge-roadworks { background: var(--type-roadworks); color: white; }
	.badge-other { background: var(--type-other); color: white; }

	.badge-severity-low { background: var(--severity-low); color: white; }
	.badge-severity-medium { background: var(--severity-medium); color: black; }
	.badge-severity-high { background: var(--severity-high); color: white; }

	.badge-status-active { background: var(--color-success); color: white; }
	.badge-status-resolved { background: var(--color-secondary); color: white; }
	.badge-status-hidden { background: var(--color-danger); color: white; }

	.card-header h1 {
		margin: 0;
		font-size: 1.25rem;
	}

	.detail-section {
		margin-bottom: 1.5rem;
	}

	.detail-section:last-child {
		margin-bottom: 0;
	}

	.detail-section h3 {
		margin: 0 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.detail-section p {
		margin: 0;
	}

	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.25rem 1rem;
		margin: 0;
	}

	dt {
		color: var(--color-text-secondary);
		font-size: 0.875rem;
	}

	dd {
		margin: 0;
		font-size: 0.875rem;
	}

	dd.username {
		color: var(--color-primary);
		font-weight: 500;
	}

	.coords {
		font-family: monospace;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.photos-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
	}

	.photo-thumbnail {
		width: 100%;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		border-radius: var(--radius-md);
		overflow: hidden;
		transition: transform 0.2s ease, box-shadow 0.2s ease;
	}

	.photo-thumbnail:hover {
		transform: scale(1.05);
		box-shadow: var(--shadow-lg);
	}

	.photo-thumbnail img {
		width: 100%;
		aspect-ratio: 4/3;
		object-fit: cover;
		display: block;
	}

	/* Existing photos in edit mode */
	.existing-photos {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.existing-photo {
		position: relative;
		border-radius: var(--radius-md);
		overflow: hidden;
		transition: opacity 0.2s ease;
	}

	.existing-photo.marked-delete {
		opacity: 0.3;
	}

	.existing-photo img {
		width: 100%;
		aspect-ratio: 4/3;
		object-fit: cover;
		display: block;
	}

	.delete-toggle-btn {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		background: rgba(0, 0, 0, 0.7);
		border: none;
		border-radius: 50%;
		width: 2rem;
		height: 2rem;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		color: white;
		transition: all 0.2s ease;
	}

	.delete-toggle-btn:hover {
		background: rgba(220, 38, 38, 0.9);
		transform: scale(1.1);
	}

	.existing-photo.marked-delete .delete-toggle-btn {
		background: rgba(220, 38, 38, 0.9);
	}

	/* Edit Form Styles */
	.edit-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.form-group {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.form-group label {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.form-input {
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-family: inherit;
		background: var(--color-bg);
		color: var(--color-text);
	}

	.form-input:focus {
		outline: none;
		border-color: var(--color-primary);
	}

	textarea.form-input {
		resize: vertical;
		min-height: 80px;
	}

	.form-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	.edit-actions {
		display: flex;
		gap: 0.75rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}

	.btn {
		padding: 0.625rem 1.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		border-radius: var(--radius-md);
		border: none;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-primary {
		background: var(--color-primary);
		color: white;
	}

	.btn-primary:hover:not(:disabled) {
		background: var(--color-primary-hover);
	}

	.btn-secondary {
		background: transparent;
		color: var(--color-text);
		border: 1px solid var(--color-border);
	}

	.btn-secondary:hover:not(:disabled) {
		background: var(--color-bg-secondary);
	}

	.btn-danger {
		background: var(--color-error, #ef4444);
		color: white;
	}

	.btn-danger:hover:not(:disabled) {
		background: #dc2626;
	}

	.actions {
		display: flex;
		gap: 0.75rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
	}

	.back-link:hover {
		color: var(--color-text);
	}

	@media (max-width: 900px) {
		.content-grid {
			grid-template-columns: 1fr;
		}

		.map-section {
			min-height: 250px;
			order: 2;
		}

		.details-section {
			order: 1;
		}
	}
</style>
