import { describe, it, expect } from 'vitest';
import { generateMetaTags, DEFAULT_SEO } from '../seo';

describe('seo', () => {
	describe('generateMetaTags', () => {
		it('should generate basic meta tags with title', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test description'
			});

			expect(result.title).toBe('Test Page | roads.je');
			expect(result.description).toBeTruthy();
			expect(result.ogType).toBe('website');
			expect(result.twitterCard).toBe('summary_large_image');
		});

		it('should not add site name if title is the site name', () => {
			const result = generateMetaTags({
				title: 'roads.je',
				description: 'Test description'
			});

			expect(result.title).toBe('roads.je');
		});

		it('should append site name to custom title', () => {
			const result = generateMetaTags({
				title: 'Custom Page',
				description: 'Test description'
			});

			expect(result.title).toBe('Custom Page | roads.je');
		});

		it('should use provided description', () => {
			const description = 'Custom page description';
			const result = generateMetaTags({
				title: 'Test Page',
				description
			});

			expect(result.description).toBe(description);
		});

		it('should use provided description', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Custom description about road closures in Jersey'
			});

			expect(result.description).toContain('road closures');
			expect(result.description).toContain('Jersey');
		});

		it('should include canonical URL when provided', () => {
			const canonical = 'https://roads.je/about';
			const result = generateMetaTags({
				title: 'About',
				description: 'About page',
				canonical
			});

			expect(result.canonical).toBe(canonical);
		});

		it('should not include canonical URL when not provided', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test'
			});

			expect(result.canonical).toBeUndefined();
		});

		it('should set ogType to article when specified', () => {
			const result = generateMetaTags({
				title: 'Blog Post',
				description: 'Test post',
				ogType: 'article'
			});

			expect(result.ogType).toBe('article');
		});

		it('should default ogType to website', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test'
			});

			expect(result.ogType).toBe('website');
		});

		it('should use custom OG image when provided', () => {
			const ogImage = '/custom-image.png';
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test',
				ogImage
			});

			expect(result.ogImage).toBe(ogImage);
		});

		it('should use default OG image when not provided', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test'
			});

			expect(result.ogImage).toBe('/og-image.png');
		});

		it('should set twitter card type to summary when specified', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test',
				twitterCard: 'summary'
			});

			expect(result.twitterCard).toBe('summary');
		});

		it('should default twitter card to summary_large_image', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test'
			});

			expect(result.twitterCard).toBe('summary_large_image');
		});

		it('should include keywords when provided', () => {
			const keywords = ['test', 'keywords', 'seo'];
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test',
				keywords
			});

			expect(result.keywords).toEqual(keywords);
		});

		it('should default to empty keywords array', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test'
			});

			expect(result.keywords).toEqual([]);
		});

		it('should set noindex when specified', () => {
			const result = generateMetaTags({
				title: 'Private Page',
				description: 'Test',
				noindex: true
			});

			expect(result.noindex).toBe(true);
		});

		it('should default noindex to false', () => {
			const result = generateMetaTags({
				title: 'Test Page',
				description: 'Test'
			});

			expect(result.noindex).toBe(false);
		});

		it('should handle all options together', () => {
			const result = generateMetaTags({
				title: 'Complete Page',
				description: 'A complete example',
				canonical: 'https://roads.je/complete',
				ogType: 'article',
				ogImage: '/custom-og.png',
				twitterCard: 'summary',
				keywords: ['complete', 'example', 'test'],
				noindex: true
			});

			expect(result.title).toBe('Complete Page | roads.je');
			expect(result.description).toBe('A complete example');
			expect(result.canonical).toBe('https://roads.je/complete');
			expect(result.ogType).toBe('article');
			expect(result.ogImage).toBe('/custom-og.png');
			expect(result.twitterCard).toBe('summary');
			expect(result.keywords).toEqual(['complete', 'example', 'test']);
			expect(result.noindex).toBe(true);
		});

		it('should handle empty strings gracefully', () => {
			const result = generateMetaTags({
				title: '',
				description: ''
			});

			expect(result.title).toBe(' | roads.je');
			expect(result.description).toBe('');
		});
	});

	describe('DEFAULT_SEO', () => {
		it('should have correct default site name', () => {
			expect(DEFAULT_SEO.title).toBe('roads.je');
		});

		it('should have default description', () => {
			expect(DEFAULT_SEO.description).toBeTruthy();
			expect(DEFAULT_SEO.description).toContain('road closures');
			expect(DEFAULT_SEO.description).toContain('Jersey');
		});

		it('should default to website type', () => {
			expect(DEFAULT_SEO.ogType).toBe('website');
		});

		it('should have default keywords', () => {
			expect(DEFAULT_SEO.keywords).toBeTruthy();
			expect(DEFAULT_SEO.keywords!.length).toBeGreaterThan(0);
		});

		it('should include relevant keywords', () => {
			const keywords = DEFAULT_SEO.keywords!;

			expect(keywords).toContain('Jersey road closures');
			expect(keywords).toContain('Jersey traffic');
			expect(keywords).toContain('States of Jersey');
			expect(keywords).toContain('road works Jersey');
			expect(keywords).toContain('traffic updates');
			expect(keywords).toContain('diversions');
			expect(keywords).toContain('road conditions');
		});

		it('should have all required properties', () => {
			expect(DEFAULT_SEO).toHaveProperty('title');
			expect(DEFAULT_SEO).toHaveProperty('description');
			expect(DEFAULT_SEO).toHaveProperty('ogType');
			expect(DEFAULT_SEO).toHaveProperty('keywords');
		});
	});

	describe('edge cases', () => {
		it('should handle very long titles', () => {
			const longTitle = 'A'.repeat(200);
			const result = generateMetaTags({
				title: longTitle,
				description: 'Test'
			});

			expect(result.title).toBe(`${longTitle} | roads.je`);
		});

		it('should handle special characters in title', () => {
			const result = generateMetaTags({
				title: 'Test & Page <script>',
				description: 'Test'
			});

			expect(result.title).toContain('Test & Page <script>');
		});

		it('should handle unicode characters in title', () => {
			const result = generateMetaTags({
				title: 'Test 🚧 Page',
				description: 'Test'
			});

			expect(result.title).toContain('Test 🚧 Page');
		});

		it('should handle newlines in description', () => {
			const result = generateMetaTags({
				title: 'Test',
				description: 'Line 1\nLine 2\nLine 3'
			});

			expect(result.description).toBe('Line 1\nLine 2\nLine 3');
		});

		it('should handle empty keywords array', () => {
			const result = generateMetaTags({
				title: 'Test',
				description: 'Test',
				keywords: []
			});

			expect(result.keywords).toEqual([]);
		});

		it('should handle very long keyword list', () => {
			const keywords = Array(100).fill('keyword');
			const result = generateMetaTags({
				title: 'Test',
				description: 'Test',
				keywords
			});

			expect(result.keywords).toHaveLength(100);
		});
	});

	describe('integration with DEFAULT_SEO', () => {
		it('should override DEFAULT_SEO properties', () => {
			const result = generateMetaTags({
				title: 'Custom Title',
				description: 'Custom description',
				keywords: ['custom']
			});

			expect(result.title).not.toBe(DEFAULT_SEO.title);
			expect(result.description).not.toBe(DEFAULT_SEO.description);
			expect(result.keywords).not.toEqual(DEFAULT_SEO.keywords);
		});

		it('should use default values from DEFAULT_SEO when not provided', () => {
			const result = generateMetaTags({
				title: 'Test',
				description: DEFAULT_SEO.description
			});

			// Should use default description
			expect(result.description).toBe(DEFAULT_SEO.description);
		});
	});
});
