import { test, expect } from '@playwright/test';

test.describe('Static Pages', () => {
	test('about page should load', async ({ page }) => {
		await page.goto('/about');

		await expect(page.locator('main')).toBeVisible();
		await expect(page.locator('h1')).toBeVisible();
	});

	test('about page should have content', async ({ page }) => {
		await page.goto('/about');

		const main = page.locator('main');
		const text = await main.textContent();

		expect(text).toBeTruthy();
		expect(text!.length).toBeGreaterThan(200);
	});

	test('contact page should show form', async ({ page }) => {
		await page.goto('/contact');

		await expect(page.locator('main')).toBeVisible();
		// Check for form elements - may have different labels
		const hasNameOrEmail = await page.getByLabel(/name|email/i).first().isVisible().catch(() => false);
		expect(hasNameOrEmail).toBe(true);
	});

	test('terms page should load', async ({ page }) => {
		await page.goto('/terms');

		await expect(page.locator('main')).toBeVisible();
		// Check for Terms heading specifically (page has multiple h1s)
		await expect(page.getByRole('heading', { name: /terms of service/i })).toBeVisible();
	});

	test('terms page should have content', async ({ page }) => {
		await page.goto('/terms');

		const main = page.locator('main');
		const text = await main.textContent();

		expect(text).toBeTruthy();
		expect(text!.toLowerCase()).toContain('terms');
	});

	test('how-to guide should load', async ({ page }) => {
		await page.goto('/how-to');

		await expect(page.locator('main')).toBeVisible();
	});

	test('footer links should be present', async ({ page }) => {
		await page.goto('/');

		const footer = page.locator('footer');
		await expect(footer).toBeVisible();
	});

	test('should have working footer links', async ({ page }) => {
		await page.goto('/about');

		// Verify footer has expected links
		const footer = page.locator('footer, [role="contentinfo"]');
		await expect(footer.getByRole('link', { name: 'Contact' })).toBeVisible();
		await expect(footer.getByRole('link', { name: 'Terms' })).toBeVisible();
	});
});
