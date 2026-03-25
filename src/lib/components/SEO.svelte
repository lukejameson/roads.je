<script lang="ts">
	import { page } from '$app/stores';
	import type { SEOMetadata } from '$lib/utils/seo';

	interface Props {
		metadata: SEOMetadata;
	}

	let { metadata }: Props = $props();

	const url = $derived($page.url.toString());
	const canonicalUrl = $derived(metadata.canonical || url);
	const ogImageUrl = $derived(metadata.ogImage?.startsWith('http') ? metadata.ogImage : `${$page.url.origin}${metadata.ogImage || '/og-image.png'}`);
</script>

<svelte:head>
	<title>{metadata.title}</title>
	<meta name="description" content={metadata.description} />

	{#if metadata.keywords && metadata.keywords.length > 0}
		<meta name="keywords" content={metadata.keywords.join(', ')} />
	{/if}

	{#if metadata.noindex}
		<meta name="robots" content="noindex,nofollow" />
	{:else}
		<meta name="robots" content="index,follow" />
	{/if}

	<link rel="canonical" href={canonicalUrl} />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content={metadata.ogType || 'website'} />
	<meta property="og:url" content={url} />
	<meta property="og:title" content={metadata.title} />
	<meta property="og:description" content={metadata.description} />
	<meta property="og:image" content={ogImageUrl} />
	<meta property="og:site_name" content="roads.je" />

	<!-- Twitter -->
	<meta property="twitter:card" content={metadata.twitterCard || 'summary_large_image'} />
	<meta property="twitter:url" content={url} />
	<meta property="twitter:title" content={metadata.title} />
	<meta property="twitter:description" content={metadata.description} />
	<meta property="twitter:image" content={ogImageUrl} />
</svelte:head>
