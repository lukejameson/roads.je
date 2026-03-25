import { db, userClosures } from '$lib/server/db';
import { eq } from 'drizzle-orm';

const SITE_URL = 'https://roads.je';

interface SitemapEntry {
	url: string;
	lastmod?: string;
	changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
	priority?: number;
}

export async function GET() {
	const entries: SitemapEntry[] = [
		{
			url: SITE_URL,
			changefreq: 'hourly',
			priority: 1.0
		},
		{
			url: `${SITE_URL}/about`,
			changefreq: 'monthly',
			priority: 0.7
		},
		{
			url: `${SITE_URL}/contact`,
			changefreq: 'monthly',
			priority: 0.7
		},
		{
			url: `${SITE_URL}/terms`,
			changefreq: 'monthly',
			priority: 0.5
		},
		{
			url: `${SITE_URL}/submit`,
			changefreq: 'weekly',
			priority: 0.8
		},
		{
			url: `${SITE_URL}/login`,
			changefreq: 'monthly',
			priority: 0.4
		},
		{
			url: `${SITE_URL}/register`,
			changefreq: 'monthly',
			priority: 0.4
		}
	];

	// Add active user closures to sitemap (status: active)
	try {
		const activeClosures = await db
			.select({
				id: userClosures.id,
				updatedAt: userClosures.updatedAt
			})
			.from(userClosures)
			.where(eq(userClosures.status, 'active'))
			.limit(1000); // Limit to avoid huge sitemaps

		for (const closure of activeClosures) {
			entries.push({
				url: `${SITE_URL}/closure/${closure.id}`,
				lastmod: new Date(closure.updatedAt).toISOString().split('T')[0],
				changefreq: 'daily',
				priority: 0.6
			});
		}
	} catch (error) {
		console.error('Error fetching closures for sitemap:', error);
	}

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
	.map(
		(entry) => `  <url>
    <loc>${entry.url}</loc>${entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : ''}${entry.changefreq ? `\n    <changefreq>${entry.changefreq}</changefreq>` : ''}${entry.priority ? `\n    <priority>${entry.priority}</priority>` : ''}
  </url>`
	)
	.join('\n')}
</urlset>`;

	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml',
			'Cache-Control': 'public, max-age=3600' // Cache for 1 hour
		}
	});
}
