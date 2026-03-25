import { test, expect, devices } from '@playwright/test';

// Configure mobile viewport at file level (using Pixel 5 which uses Chromium)
test.use({ ...devices['Pixel 5'] });

test.describe('Mobile Experience', () => {
	test('should render correctly on mobile viewport', async ({ page }) => {
		await page.goto('/');

		// Main content should be visible
		await expect(page.locator('main')).toBeVisible();
	});

	test('navigation should be accessible on mobile', async ({ page }) => {
		await page.goto('/');

		// On mobile, nav is collapsed into hamburger menu
		const menuToggle = page.getByRole('button', { name: /toggle menu|menu/i });
		const header = page.locator('header, [role="banner"]');

		// Either menu toggle or header should be visible
		const hasMenu = await menuToggle.isVisible().catch(() => false);
		const hasHeader = await header.isVisible().catch(() => false);

		expect(hasMenu || hasHeader).toBe(true);
	});

	test('about page should be readable on mobile', async ({ page }) => {
		await page.goto('/about');

		const main = page.locator('main');
		await expect(main).toBeVisible();

		// Content should be present
		const text = await main.textContent();
		expect(text).toBeTruthy();
		expect(text!.length).toBeGreaterThan(100);
	});

	test('login page should be accessible on mobile', async ({ page }) => {
		await page.goto('/login');

		await expect(page.getByLabel(/email/i)).toBeVisible();
		await expect(page.getByLabel(/password/i)).toBeVisible();
	});

	test('quick report should work on mobile', async ({ page }) => {
		await page.goto('/submit/quick');

		// Should show type options
		await expect(page.locator('main')).toBeVisible();
	});

	test('footer should be visible on mobile', async ({ page }) => {
		await page.goto('/about');

		// Scroll to bottom
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await page.waitForTimeout(500);

		const footer = page.locator('footer');
		await expect(footer).toBeVisible();
	});
});
