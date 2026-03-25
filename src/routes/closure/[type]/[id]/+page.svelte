<script lang="ts">
	import ClosurePopup from '$lib/components/ClosurePopup.svelte';
	import SEO from '$lib/components/SEO.svelte';
	import { navigateOfflineSafe } from '$lib/offline';
	import type { OfficialClosure, UserClosure } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let closure = $state<OfficialClosure | UserClosure>({} as any);
	let closureType = $state<'official' | 'user'>('official');

	// Sync data prop changes to local state
	$effect(() => {
		// Guard against undefined data during navigation
		if (!data.closure) return;

		closure = data.closure as OfficialClosure | UserClosure;
		closureType = data.closureType;
	});

	// Generate SEO metadata (derived from closure state)
	let title = $derived(closureType === 'official'
		? (closure as OfficialClosure).location || 'Road Closure'
		: (closure as UserClosure).locationName);

	let description = $derived(closureType === 'official'
		? (closure as OfficialClosure).description || `Road closure at ${title}`
		: (closure as UserClosure).description || `Road closure reported at ${title}`);

	function handleClose() {
		// Navigate to map, centering on this closure
		// Use full page reload to ensure it works offline (service worker serves cached page)
		let lat: number | undefined;
		let lng: number | undefined;

		if (closureType === 'official') {
			const official = closure as OfficialClosure;
			// Try to extract coordinates from geometry
			if (official.geometry && 'coordinates' in official.geometry) {
				const coords = official.geometry.coordinates;
				if (Array.isArray(coords) && coords.length > 0) {
					// Handle different geometry types
					if (typeof coords[0] === 'number') {
						// Point: [lng, lat]
						lng = coords[0] as number;
						lat = coords[1] as number;
					} else if (Array.isArray(coords[0])) {
						// LineString or Polygon - get first point
						const firstPoint = Array.isArray(coords[0][0]) ? coords[0][0] : coords[0];
						lng = firstPoint[0] as number;
						lat = firstPoint[1] as number;
					}
				}
			}
		} else {
			const user = closure as UserClosure;
			lat = parseFloat(user.latitude);
			lng = parseFloat(user.longitude);
		}

		// Navigate to map with center coordinates using offline-safe navigation
		if (lat && lng) {
			navigateOfflineSafe(`/?lat=${lat}&lng=${lng}&zoom=15`);
		} else {
			navigateOfflineSafe('/');
		}
	}
</script>

<SEO metadata={{
	title: `${title} | roads.je`,
	description: description,
	keywords: ['road closure', 'guernsey', 'traffic', title],
	canonical: `https://roads.je/closure/${closureType}/${closure.id}`,
	ogType: 'article'
}} />

<div class="closure-page">
	<ClosurePopup
		{closure}
		type={closureType}
		onClose={handleClose}
	/>
</div>

<style>
	.closure-page {
		min-height: 100vh;
		min-height: 100dvh;
		background: var(--color-bg-secondary);
	}
</style>
