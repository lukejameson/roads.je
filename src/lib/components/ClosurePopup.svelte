<script lang="ts">
	import type { OfficialClosure, UserClosure, User, OfficialDisputeReason } from '$lib/types';
	import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS } from '$lib/types';
	import { formatDateOnly, formatTimeOnly, formatDateTime } from '$lib/utils/formatters';
	import VoteButtons from './VoteButtons.svelte';
	import OfficialVoteButtons from './OfficialVoteButtons.svelte';
	import TrustScoreBadge from './TrustScoreBadge.svelte';
	import CommentsSection from './CommentsSection.svelte';
	import PhotoViewer from './PhotoViewer.svelte';
	import { deletePhoto, isOfflineResult } from '$lib/api';
	import { getTimeStatus } from '$lib/utils/timecheck';
	import { parseBusRoutes, groupBusRoutes, type ParsedBusRoute } from '$lib/utils/busRoutes';

	interface Props {
		closure: OfficialClosure | UserClosure;
		type: 'official' | 'user';
		onClose: () => void;
		onVote?: (voteType: 'confirm' | 'dispute' | 'resolved') => void;
		onOfficialVote?: (voteType: 'confirm' | 'dispute' | 'resolved', disputeReason?: OfficialDisputeReason) => void;
		user?: User | null;
		siblings?: OfficialClosure[];
		onSiblingClick?: (sibling: OfficialClosure) => void;
		carouselIndex?: number;
		carouselTotal?: number;
		onCarouselNav?: (direction: 'prev' | 'next') => void;
	}

	let { closure, type, onClose, onVote, onOfficialVote, user = null, siblings = [], onSiblingClick, carouselIndex, carouselTotal, onCarouselNav }: Props = $props();

	let shareStatus = $state<'idle' | 'copied' | 'error'>('idle');
	let photoViewerOpen = $state(false);
	let photoViewerIndex = $state(0);

	// Drag state (desktop only)
	let dragX = $state(0);
	let dragY = $state(0);
	let isDragging = $state(false);
	let popupEl = $state<HTMLDivElement | null>(null);

	function clampPosition(left: number, top: number, pw: number, ph: number): [number, number] {
		const vw = window.innerWidth;
		const vh = window.innerHeight;

		// Hard boundaries: header at top, viewport edges elsewhere
		const HEADER_H = 53;           // --header-height
		const FILTER_RIGHT = 304;      // filter panel (16px left + 280px wide + 8px gap)
		const FAB_LEFT = vw - 80;      // FAB zone left edge (56px FAB + 16px margin + 8px gap)
		const FAB_TOP = vh - 160;      // FAB zone top edge (120px FABs + 32px bottom + 8px gap)

		// Clamp within viewport + below header
		left = Math.max(0, Math.min(left, vw - pw));
		top = Math.max(HEADER_H, Math.min(top, vh - ph));

		// Exclude filter panel on the left
		left = Math.max(left, FILTER_RIGHT);

		// Exclude FAB zone (bottom-right corner): push out via shortest axis
		if (left + pw > FAB_LEFT && top + ph > FAB_TOP) {
			const overlapX = left + pw - FAB_LEFT;
			const overlapY = top + ph - FAB_TOP;
			if (overlapX <= overlapY) {
				left = FAB_LEFT - pw;
			} else {
				top = FAB_TOP - ph;
			}
		}

		return [left, top];
	}

	function onDragHandlePointerDown(e: PointerEvent) {
		// Only drag on desktop
		if (window.innerWidth < 769) return;
		// Don't drag when clicking buttons inside the header
		if ((e.target as HTMLElement).closest('button')) return;
		if (!popupEl) return;
		e.preventDefault();

		// Layout position = screen position minus current transform
		const rect = popupEl.getBoundingClientRect();
		const layoutLeft = rect.left - dragX;
		const layoutTop = rect.top - dragY;
		const startClientX = e.clientX;
		const startClientY = e.clientY;
		const startDragX = dragX;
		const startDragY = dragY;

		isDragging = true;

		function onMove(ev: PointerEvent) {
			if (!popupEl) return;
			const pw = popupEl.offsetWidth;
			const ph = popupEl.offsetHeight;
			const rawDragX = startDragX + (ev.clientX - startClientX);
			const rawDragY = startDragY + (ev.clientY - startClientY);
			const [clampedLeft, clampedTop] = clampPosition(layoutLeft + rawDragX, layoutTop + rawDragY, pw, ph);
			dragX = clampedLeft - layoutLeft;
			dragY = clampedTop - layoutTop;
		}
		function onUp() {
			isDragging = false;
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
		}
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	}

	// Get time status for the closure
	const timeStatus = $derived(getTimeStatus(closure));

	async function handleShare() {
		const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
		const shareUrl = `${baseUrl}/closure/${type}/${closure.id}`;

		try {
			if (navigator.share) {
				// Use native share on mobile devices
				await navigator.share({
					title: type === 'official'
						? (closure as OfficialClosure).location || 'Road Closure'
						: (closure as UserClosure).locationName,
					text: 'Check out this road closure on roads.je',
					url: shareUrl
				});
				shareStatus = 'copied';
			} else {
				// Fallback to clipboard
				await navigator.clipboard.writeText(shareUrl);
				shareStatus = 'copied';
			}

			// Reset status after 2 seconds
			setTimeout(() => {
				shareStatus = 'idle';
			}, 2000);
		} catch (e) {
			// User cancelled share or clipboard failed
			if ((e as Error).name !== 'AbortError') {
				shareStatus = 'error';
				setTimeout(() => {
					shareStatus = 'idle';
				}, 2000);
			}
		}
	}

	function isUserClosure(c: OfficialClosure | UserClosure): c is UserClosure {
		return 'trustScore' in c;
	}


	function openPhotoViewer(index: number) {
		photoViewerIndex = index;
		photoViewerOpen = true;
	}

	function closePhotoViewer() {
		photoViewerOpen = false;
	}

	async function handlePhotoDelete(photoId: string) {
		const result = await deletePhoto(photoId);

		// Check if this was an offline deletion
		if (isOfflineResult(result)) {
			// Remove photo from UI optimistically - will be deleted when back online
		}

		// Remove photo from closure (if it's a user closure with photos)
		if (isUserClosure(closure) && closure.photos) {
			closure = {
				...closure,
				photos: closure.photos.filter(p => p.id !== photoId)
			};
		}
	}

	let photoViewerPhotos = $derived(() => {
		if (!isUserClosure(closure) || !closure.photos) return [];

		const userClosure = closure;
		return userClosure.photos!.map(photo => ({
			id: photo.id,
			url: photo.url,
			uploadedAt: userClosure.createdAt,
			uploadedBy: userClosure.submittedBy ?? undefined,
			closureId: userClosure.id,
			closureName: userClosure.locationName
		}));
	});

	let canDeletePhotos = $derived(
		isUserClosure(closure) && user && (user.id === closure.userId || user.role === 'admin')
	);

	// Handle keyboard navigation for carousel
	function handleKeydown(e: KeyboardEvent) {
		if (!onCarouselNav || carouselTotal === undefined || carouselTotal <= 1) return;

		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			onCarouselNav('prev');
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			onCarouselNav('next');
		}
	}
</script>

<div class="popup-overlay" onclick={onClose} onkeydown={(e) => { if (e.key === 'Escape') onClose(); }} role="button" tabindex="0">
	<div bind:this={popupEl} class="popup-content {isDragging ? 'dragging' : ''}" style="transform: translate({dragX}px, {dragY}px)" onclick={(e) => e.stopPropagation()} onkeydown={handleKeydown} role="dialog" aria-modal="true" tabindex="-1">
		<div class="popup-header" onpointerdown={onDragHandlePointerDown}>
			<button class="close-btn" onclick={onClose} aria-label="Close">
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
					<path d="M15 5L5 15M5 5l10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
				</svg>
			</button>

			{#if type === 'official'}
				{@const official = closure as OfficialClosure}
				{@const typeSlug = official.type?.toLowerCase().replace(/[^\w]+/g, '-') || 'other'}
				{#key closure.id}
					<div class="header-badges">
						<span class="badge badge-official">Official</span>
						<span class="badge badge-time-status badge-time-{timeStatus.status}">{timeStatus.label}</span>
						{#if official.type}
							<span class="badge badge-official-type badge-official-type-{typeSlug}">{official.type}</span>
						{/if}
						{#if official.tia}
							<span class="badge badge-tia badge-tia-{official.tia.toLowerCase()}">{official.tia} Impact</span>
						{/if}
						{#if siblings.length > 1}
							<span class="badge badge-project-count">{siblings.length} roads</span>
						{/if}
					</div>
					<h3>{official.location || 'Road Closure'}</h3>
				{/key}
			{:else if isUserClosure(closure)}
				{#key closure.id}
					<div class="header-badges">
						<span class="badge badge-{closure.type}">{CLOSURE_TYPE_LABELS[closure.type]}</span>
						<span class="badge badge-severity-{closure.severity}">{SEVERITY_LABELS[closure.severity]}</span>
						<span class="badge badge-time-status badge-time-{timeStatus.status}">{timeStatus.label}</span>
						<TrustScoreBadge score={closure.trustScore} />
					</div>
					<h3>{closure.locationName}</h3>
				{/key}
			{/if}

			{#if carouselTotal !== undefined && carouselIndex !== undefined && onCarouselNav}
				<div class="carousel-controls">
					<button class="carousel-btn" onclick={() => onCarouselNav('prev')} aria-label="Previous closure">
						<svg width="14" height="14" viewBox="0 0 16 16" fill="none">
							<path d="M10 12L6 8L10 4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
						</svg>
					</button>
					<div class="carousel-dots">
						{#each Array(carouselTotal) as _, i}
							<button
								class="carousel-dot"
								class:active={i === carouselIndex}
								onclick={() => {
									const diff = i - carouselIndex;
									if (diff > 0) {
										for (let j = 0; j < diff; j++) onCarouselNav('next');
									} else if (diff < 0) {
										for (let j = 0; j < Math.abs(diff); j++) onCarouselNav('prev');
									}
								}}
								aria-label="Go to closure {i + 1}"
								title="Closure {i + 1} of {carouselTotal}"
							></button>
						{/each}
					</div>
					<button class="carousel-btn" onclick={() => onCarouselNav('next')} aria-label="Next closure">
						<svg width="14" height="14" viewBox="0 0 16 16" fill="none">
							<path d="M6 4L10 8L6 12" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
						</svg>
					</button>
				</div>
			{/if}
		</div>

		<div class="popup-scroll">
			<div class="popup-body">
			{#if type === 'official'}
				{@const official = closure as OfficialClosure}
				<dl>
					{#if official.status}
						<dt>Status</dt>
						<dd><strong>{official.status}</strong></dd>
					{/if}
					{#if official.type}
						<dt>Type</dt>
						<dd><strong>{official.type}</strong></dd>
					{/if}
					{#if official.workType}
						<dt>Work Type</dt>
						<dd>{official.workType}</dd>
					{/if}
					{#if official.description && official.description !== 'Works'}
						<dt>Description</dt>
						<dd>{official.description}</dd>
					{/if}
					{#if official.info}
						<dt>Info</dt>
						<dd class="info-text">{official.info}</dd>
					{/if}
					{#if official.promoter && official.promoter.trim()}
						<dt>Contractor</dt>
						<dd>{official.promoter}</dd>
					{/if}
					{#if official.authority}
						<dt>Authority</dt>
						<dd>{official.authority}</dd>
					{/if}
					<dt>Dates</dt>
					<dd>{formatDateOnly(official.startDate)} - {formatDateOnly(official.endDate)}</dd>
					<dt>Times</dt>
					<dd>{formatTimeOnly(official.startDate)} - {formatTimeOnly(official.endDate)}{#if official.timing} ({official.timing}){/if}</dd>
					<dt>Status</dt>
					<dd class="time-status-description">{timeStatus.description}</dd>
					{#if official.tia}
						<dt>Traffic Impact</dt>
						<dd>{official.tia}</dd>
					{/if}
					{#if official.busRoutesAffected}
						{@const parsedRoutes = parseBusRoutes(official.busRoutesAffected)}
						{@const groupedRoutes = groupBusRoutes(parsedRoutes)}
						{@const totalRoutes = parsedRoutes.length}
						<dt class="bus-routes-label">
							Bus Routes
							{#if totalRoutes >= 5}
								<span class="routes-warning" title="{totalRoutes} routes affected">
									<svg width="14" height="14" viewBox="0 0 16 16" fill="none">
										<path d="M8 1L15 14H1L8 1Z" fill="#f59e0b" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round"/>
										<path d="M8 6V9M8 11V11.5" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
									</svg>
									{totalRoutes}
								</span>
							{/if}
						</dt>
						<dd class="bus-routes-container">
							{#each [...groupedRoutes.entries()] as [school, routes]}
								<div class="bus-route-group">
									<span class="bus-school">{school}</span>
									<span class="bus-route-numbers">{routes.join(', ')}</span>
								</div>
							{/each}
						</dd>
					{/if}
				</dl>

				{#if siblings.length > 1}
					<div class="affected-roads">
						<p class="affected-roads-label">All affected roads ({siblings.length})</p>
						<ul class="affected-roads-list">
							{#each siblings as sibling}
								{#if sibling.id === official.id}
									<li class="affected-road-item current-road">
										<span class="road-name">{sibling.location || '—'}</span>
										{#if sibling.type}
											<span class="road-type">{sibling.type}</span>
										{/if}
										{#if sibling.timing}
											<span class="road-timing">{sibling.timing}</span>
										{/if}
									</li>
								{:else}
									<li class="affected-road-item">
										<button class="sibling-btn" onclick={() => onSiblingClick?.(sibling)}>
											<span class="road-name">{sibling.location || '—'}</span>
											{#if sibling.type}
												<span class="road-type">{sibling.type}</span>
											{/if}
											{#if sibling.timing}
												<span class="road-timing">{sibling.timing}</span>
											{/if}
											<svg class="sibling-arrow" width="12" height="12" viewBox="0 0 12 12" fill="none">
												<path d="M4.5 2.5L8 6L4.5 9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
											</svg>
										</button>
									</li>
								{/if}
							{/each}
						</ul>
					</div>
				{/if}

				{#if onOfficialVote}
					<OfficialVoteButtons
						closureId={official.id}
						voteCounts={official.voteCounts}
						userVote={official.userVote}
						onVote={onOfficialVote}
					/>
				{/if}
			{:else if isUserClosure(closure)}
				<dl>
					{#if closure.description}
						<dt>Description</dt>
						<dd>{closure.description}</dd>
					{/if}
					<dt>Reported</dt>
					<dd>{formatDateTime(closure.startTime)}</dd>
					{#if closure.endTime}
						<dt>Expected End</dt>
						<dd>{formatDateTime(closure.endTime)}</dd>
					{/if}
					<dt>Time Status</dt>
					<dd class="time-status-description">{timeStatus.description}</dd>
					<dt>Closure Status</dt>
					<dd class="status-{closure.status}">{closure.status}</dd>
				</dl>

				{#if closure.photos && closure.photos.length > 0}
					<div class="photos">
						{#each closure.photos as photo, i}
							<button class="photo-btn" onclick={() => openPhotoViewer(i)}>
								<img src={photo.url} alt="Evidence {i + 1}" />
							</button>
						{/each}
					</div>
				{/if}

				{#if closure.status === 'active' && onVote}
					<div class="vote-section">
						<p class="vote-label">Is this closure accurate?</p>
						<VoteButtons
							closureId={closure.id}
							voteCounts={closure.voteCounts}
							userVote={closure.userVote}
							{onVote}
						/>
					</div>
				{/if}
			{/if}
		</div>

		<div class="popup-footer">
			<div class="footer-content">
				{#if type === 'official'}
					<p class="attribution">Official data: States of Jersey</p>
				{:else if isUserClosure(closure)}
					{#if closure.submittedBy}
						<p class="attribution">Reported by <span class="username">@{closure.submittedBy}</span></p>
					{:else}
						<p class="attribution">User submitted</p>
					{/if}
				{/if}
			</div>
			<button class="share-btn" onclick={handleShare} aria-label="Share closure">
				{#if shareStatus === 'copied'}
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					<span>Copied!</span>
				{:else if shareStatus === 'error'}
					<span>Failed</span>
				{:else}
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M10 2H14V6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M14 2L8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						<path d="M12 9V13C12 13.5523 11.5523 14 11 14H3C2.44772 14 2 13.5523 2 13V5C2 4.44772 2.44772 4 3 4H7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
					<span>Share</span>
				{/if}
			</button>
		</div>

			<CommentsSection
				closureId={closure.id}
				closureType={type}
				user={user ? { id: user.id, username: user.username ?? null, role: user.role } : null}
			/>
		</div>
	</div>
</div>

{#if photoViewerOpen && photoViewerPhotos().length > 0}
	<PhotoViewer
		photos={photoViewerPhotos()}
		initialIndex={photoViewerIndex}
		onClose={closePhotoViewer}
		onDelete={handlePhotoDelete}
		canDelete={canDeletePhotos ?? undefined}
		{user}
	/>
{/if}

<style>
	.popup-overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
	}

	.popup-content {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		max-width: 480px;
		width: 100%;
		max-height: 80vh;
		position: relative;
		box-shadow:
			0 20px 25px rgba(0, 0, 0, 0.1),
			0 8px 10px rgba(0, 0, 0, 0.04);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.popup-scroll {
		flex: 1;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
	}

	@media (max-width: 768px) {
		.popup-overlay {
			align-items: flex-end;
			padding: 0;
		}

		.popup-content {
			max-height: calc(100vh - var(--header-height, 60px));
			max-height: calc(100dvh - var(--header-height, 60px));
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
			max-width: none;
		}
	}

	@media (min-width: 769px) {
		.popup-overlay {
			background: transparent;
			pointer-events: none;
			align-items: flex-start;
			justify-content: flex-end;
			padding: 5rem 1rem 1rem;
		}

		.popup-content {
			pointer-events: all;
			/* 5rem top offset + popup height + 10rem FAB clearance must fit in viewport */
			max-height: calc(100vh - 16rem);
		}

		.popup-header {
			cursor: grab;
		}
	}

	.popup-content.dragging {
		cursor: grabbing;
		user-select: none;
	}

	.popup-content.dragging .popup-header {
		cursor: grabbing;
	}

	.close-btn {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		background: var(--color-bg);
		border: none;
		padding: 0.625rem;
		color: var(--color-text-secondary);
		cursor: pointer;
		z-index: 10;
		border-radius: 50%;
		min-width: 44px;
		min-height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: all 0.2s ease;
	}

	.close-btn:hover {
		color: var(--color-text);
		background: var(--color-bg-secondary);
		transform: rotate(90deg) scale(1.1);
	}

	.close-btn svg {
		width: 24px;
		height: 24px;
		transition: transform 0.2s ease;
	}

	.popup-header {
		padding: 1.5rem 1.5rem 1rem;
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
		position: relative;
	}

	.popup-header h3 {
		margin: 0.5rem 0 0;
		font-size: 1.25rem;
	}

	.carousel-controls {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		margin-top: 0.625rem;
		justify-content: center;
	}

	.carousel-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		background: var(--color-bg-secondary);
		border: none;
		border-radius: var(--radius-sm);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.15s ease;
		flex-shrink: 0;
	}

	.carousel-btn:hover {
		background: var(--color-primary);
		color: white;
		transform: scale(1.08);
	}

	.carousel-btn:active {
		transform: scale(0.95);
	}

	.carousel-dots {
		display: flex;
		gap: 0.375rem;
		align-items: center;
	}

	.carousel-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--color-border);
		border: none;
		cursor: pointer;
		transition: all 0.15s ease;
		padding: 0;
	}

	.carousel-dot:hover {
		background: var(--color-text-secondary);
		transform: scale(1.3);
	}

	.carousel-dot.active {
		background: var(--color-primary);
		width: 18px;
		border-radius: 3px;
	}

	@media (max-width: 768px) {
		.carousel-controls {
			margin-top: 0.75rem;
			gap: 0.875rem;
		}

		.carousel-btn {
			width: 36px;
			height: 36px;
		}

		.carousel-btn svg {
			width: 16px;
			height: 16px;
		}

		.carousel-dot {
			width: 8px;
			height: 8px;
		}

		.carousel-dot.active {
			width: 24px;
			border-radius: 4px;
		}
	}

	.header-badges {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
		padding-right: 3rem;
	}

	.badge {
		display: inline-block;
		padding: 0.25rem 0.625rem;
		font-size: 0.6875rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		border-radius: var(--radius-full);
		text-transform: none;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
		border: 1px solid rgba(255, 255, 255, 0.2);
	}

	@media (max-width: 768px) {
		.badge {
			font-size: 0.8125rem;
			padding: 0.5rem 0.875rem;
		}
	}

	.badge-official {
		background: #f97316;
		color: white;
	}

	/* Official closure type badges - match map colors */
	.badge-official-type {
		font-weight: 600;
	}

	/* Road Closure variations - Red */
	.badge-official-type-road-closure,
	.badge-official-type-road-closed,
	.badge-official-type-closure {
		background: #dc2626;
		color: white;
	}

	/* Diversion variations - Yellow */
	.badge-official-type-diversion-all-vehicles,
	.badge-official-type-diversion-cars-light-vehicles,
	.badge-official-type-diversion {
		background: #eab308;
		color: black;
	}

	/* One Way variations - Blue */
	.badge-official-type-one-way-all-vehicles,
	.badge-official-type-one-way {
		background: #3b82f6;
		color: white;
	}

	/* Traffic Management - Green */
	.badge-official-type-portable-signals,
	.badge-official-type-give-take,
	.badge-official-type-stop-go-2-men,
	.badge-official-type-stop-go-1-man,
	.badge-official-type-stop-go,
	.badge-official-type-lanes-reduced,
	.badge-official-type-lane-closed {
		background: #22c55e;
		color: white;
	}

	/* Other/Signs Only - Gray */
	.badge-official-type-other,
	.badge-official-type-signs-only {
		background: #6b7280;
		color: white;
	}

	.badge-tia {
		font-weight: 600;
	}

	.badge-tia-low {
		background: #22c55e;
		color: white;
	}

	.badge-tia-medium {
		background: #f59e0b;
		color: black;
	}

	.badge-tia-high {
		background: #ef4444;
		color: white;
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

	/* Time status badges */
	.badge-time-status {
		font-weight: 600;
	}

	.badge-time-active {
		background: #22c55e;
		color: white;
	}

	.badge-time-finished {
		background: #9ca3af;
		color: white;
	}

	.badge-time-upcoming {
		background: #60a5fa;
		color: white;
	}

	.badge-project-count {
		background: #0ea5e9;
		color: white;
	}

	.popup-body {
		padding: 1rem 1.5rem;
	}

	dl {
		margin: 0;
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.5rem 1rem;
	}

	dt {
		font-weight: 500;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
	}

	dd {
		margin: 0;
	}

	.status-active { color: var(--color-success); }
	.status-resolved { color: var(--color-secondary); }
	.status-hidden { color: var(--color-danger); }

	.info-text {
		font-style: italic;
		color: var(--color-text-secondary);
	}

	.bus-routes-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.routes-warning {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		background: rgba(245, 158, 11, 0.15);
		color: #b45309;
		font-size: 0.6875rem;
		font-weight: 600;
		padding: 0.125rem 0.375rem;
		border-radius: var(--radius-sm);
	}

	.routes-warning svg {
		flex-shrink: 0;
	}

	.bus-routes-container {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.bus-route-group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: rgba(59, 130, 246, 0.08);
		padding: 0.25rem 0.5rem;
		border-radius: var(--radius-sm);
		font-size: 0.8125rem;
		border-left: 3px solid #3b82f6;
	}

	.bus-school {
		font-weight: 500;
		color: #3b82f6;
		white-space: nowrap;
	}

	.bus-route-numbers {
		color: var(--color-text);
	}

	.photos {
		display: flex;
		gap: 0.5rem;
		margin-top: 1rem;
		overflow-x: auto;
	}

	.photo-btn {
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		border-radius: var(--radius-md);
		overflow: hidden;
		transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease;
		flex-shrink: 0;
		position: relative;
	}

	.photo-btn::after {
		content: 'View';
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(0, 0, 0, 0.7);
		color: white;
		font-size: 0.875rem;
		font-weight: 600;
		opacity: 0;
		transition: opacity 0.2s ease;
	}

	.photo-btn:hover {
		transform: scale(1.08);
		box-shadow: var(--shadow-lg);
	}

	.photo-btn:hover::after {
		opacity: 1;
	}

	.photo-btn img {
		width: 120px;
		height: 90px;
		object-fit: cover;
		display: block;
		transition: transform 0.3s ease;
	}

	.photo-btn:hover img {
		transform: scale(1.1);
	}

	@media (max-width: 768px) {
		.photo-btn img {
			width: 140px;
			height: 105px;
		}
	}

	.vote-section {
		margin-top: 1.5rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}

	.vote-label {
		margin: 0 0 0.5rem;
		font-size: 0.875rem;
		color: var(--color-text-secondary);
	}

	.popup-footer {
		padding: 0.75rem 1.5rem;
		border-top: 1px solid var(--color-border);
		background: var(--color-bg-secondary);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.footer-content {
		flex: 1;
		min-width: 0;
	}

	.attribution {
		margin: 0;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	@media (max-width: 768px) {
		.attribution {
			font-size: 0.8125rem;
		}
	}

	.attribution .username {
		color: var(--color-primary);
		font-weight: 500;
	}

	.share-btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 1rem;
		background: var(--color-primary);
		background-image: var(--gradient-primary);
		color: white;
		border: none;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-weight: 600;
		font-family: var(--font-display);
		letter-spacing: -0.01em;
		cursor: pointer;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
		flex-shrink: 0;
		min-height: 44px;
		box-shadow:
			0 1px 3px rgba(0, 0, 0, 0.12),
			0 1px 2px rgba(14, 165, 233, 0.24);
	}

	.share-btn:hover {
		box-shadow:
			0 4px 8px rgba(0, 0, 0, 0.15),
			0 2px 4px rgba(14, 165, 233, 0.3);
		transform: translateY(-1px);
	}

	.share-btn:active {
		transform: translateY(0);
	}

	.share-btn svg {
		flex-shrink: 0;
		width: 18px;
		height: 18px;
	}

	@media (max-width: 768px) {
		.share-btn {
			font-size: 0.9375rem;
			padding: 0.625rem 1.25rem;
		}
	}

	.affected-roads {
		margin-top: 1.25rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}

	.affected-roads-label {
		margin: 0 0 0.625rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--color-text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.affected-roads-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.affected-road-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.375rem 0.625rem;
		border-radius: var(--radius-sm);
		background: var(--color-bg-secondary);
		font-size: 0.8125rem;
		flex-wrap: wrap;
	}

	.affected-road-item.current-road {
		background: rgba(249, 115, 22, 0.1);
		border-left: 3px solid #f97316;
	}

	.road-name {
		font-weight: 500;
		flex: 1;
		min-width: 0;
	}

	.road-type {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		white-space: nowrap;
	}

	.road-timing {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		white-space: nowrap;
	}

	.road-type::before {
		content: '·';
		margin-right: 0.375rem;
		color: var(--color-border);
	}

	.road-timing::before {
		content: '·';
		margin-right: 0.375rem;
		color: var(--color-border);
	}

	.sibling-btn {
		display: flex;
		align-items: center;
		width: 100%;
		gap: 0.5rem;
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
		color: inherit;
		font: inherit;
		text-align: left;
		flex-wrap: wrap;
	}

	.sibling-btn:hover .road-name {
		color: var(--color-primary);
		text-decoration: underline;
	}

	.sibling-arrow {
		margin-left: auto;
		flex-shrink: 0;
		color: var(--color-text-muted);
	}

	.sibling-btn:hover .sibling-arrow {
		color: var(--color-primary);
	}

	@media (max-width: 768px) {
		.affected-road-item {
			font-size: 0.875rem;
			padding: 0.5rem 0.75rem;
		}
	}
</style>
