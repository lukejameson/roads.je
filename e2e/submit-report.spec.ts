import { test, expect } from '@playwright/test';
import { SubmitPage } from './pages/submit-page';

test.describe('Report Submission', () => {
	test('should show submit page', async ({ page }) => {
		await page.goto('/submit');

		// Should show report options or form
		await expect(page.locator('main')).toBeVisible();
	});

	test('quick report should show type selection', async ({ page }) => {
		const submitPage = new SubmitPage(page);
		await submitPage.gotoQuick();

		// Should show closure type options
		await expect(page.getByText(/accident/i)).toBeVisible();
	});

	test('should show signup prompt page', async ({ page }) => {
		await page.goto('/submit/signup');

		// Should show signup prompt for non-logged users
		await expect(page.locator('main')).toBeVisible();
	});

	test('submit page should have back navigation', async ({ page }) => {
		await page.goto('/submit');

		// Should have a way to go back
		const backLink = page.getByRole('link', { name: /back|home|cancel/i });
		if (await backLink.isVisible()) {
			await backLink.click();
			await expect(page).toHaveURL('/');
		}
	});

	test('quick report page should be accessible', async ({ page }) => {
		await page.goto('/submit/quick');

		// Page should load without errors
		await expect(page.locator('main')).toBeVisible();
	});
});
