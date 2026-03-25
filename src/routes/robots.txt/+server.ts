export async function GET() {
	const body = `# robots.txt for roads.je
User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /account

# Sitemap
Sitemap: https://roads.je/sitemap.xml
`;

	return new Response(body, {
		headers: {
			'Content-Type': 'text/plain',
			'Cache-Control': 'public, max-age=86400' // Cache for 1 day
		}
	});
}
