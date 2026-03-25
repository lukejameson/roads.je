import { test, expect } from '@playwright/test';

test.describe('Closure Details', () => {
	test('home page should have main content', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('main')).toBeVisible();
	});

	test('should have filter and legend buttons', async ({ page }) => {
		await page.goto('/');

		await expect(page.getByRole('button', { name: /filter/i })).toBeVisible();
		await expect(page.getByRole('button', { name: /legend/i })).toBeVisible();
	});

	test('should have quick report link', async ({ page }) => {
		await page.goto('/');

		await expect(page.getByRole('link', { name: /quick report/i })).toBeVisible();
	});

	test('should have detailed report link', async ({ page }) => {
		await page.goto('/');

		await expect(page.getByRole('link', { name: /detailed report/i })).toBeVisible();
	});
});
