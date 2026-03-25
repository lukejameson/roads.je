import { test, expect } from '@playwright/test';
import { MapPage } from './pages/map-page';

test.describe('Home Page', () => {
	test('should display main content', async ({ page }) => {
		const mapPage = new MapPage(page);
		await mapPage.goto();

		await expect(mapPage.main).toBeVisible();
	});

	test('should have legend button', async ({ page }) => {
		const mapPage = new MapPage(page);
		await mapPage.goto();

		await expect(mapPage.legendButton).toBeVisible();
	});

	test('should have filter button', async ({ page }) => {
		const mapPage = new MapPage(page);
		await mapPage.goto();

		await expect(mapPage.filterButton).toBeVisible();
	});

	test('should navigate to report page from home', async ({ page }) => {
		const mapPage = new MapPage(page);
		await mapPage.goto();

		await mapPage.navigateToReport();
	});

	test('should display page title', async ({ page }) => {
		await page.goto('/');
		await expect(page).toHaveTitle(/roads\.gg/i);
	});

	test('should have navigation links', async ({ page }) => {
		await page.goto('/');

		// Check for header/banner with navigation
		const header = page.locator('header, [role="banner"]');
		await expect(header).toBeVisible();
	});
});
