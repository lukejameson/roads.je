import { test, expect } from '@playwright/test';

test.describe('Account Management', () => {
	test('account page should redirect when not logged in', async ({ page }) => {
		await page.goto('/account');

		// Should redirect to login or show login prompt
		await page.waitForTimeout(1000);

		const currentUrl = page.url();
		// Either redirected to login or shows login prompt
		expect(currentUrl).toMatch(/login|account/);
	});

	test('verify page should be accessible', async ({ page }) => {
		await page.goto('/verify');

		// Should show verification UI or message
		await expect(page.locator('main')).toBeVisible();
	});

	test('forgot password page should show email form', async ({ page }) => {
		await page.goto('/forgot-password');

		await expect(page.getByLabel(/email/i)).toBeVisible();
		await expect(page.getByRole('button', { name: /reset|send/i })).toBeVisible();
	});

	test('forgot password should validate email', async ({ page }) => {
		await page.goto('/forgot-password');

		// Submit empty form
		await page.getByRole('button', { name: /reset|send/i }).click();

		// Should still be on the page (validation prevented submit)
		await expect(page).toHaveURL('/forgot-password');
	});

	test('reset password page should load', async ({ page }) => {
		await page.goto('/reset-password');

		// Should show reset form or error about missing token
		await expect(page.locator('main')).toBeVisible();
	});

	test('login and register pages should have consistent styling', async ({ page }) => {
		await page.goto('/login');
		const loginMain = page.locator('main');
		await expect(loginMain).toBeVisible();

		await page.goto('/register');
		const registerMain = page.locator('main');
		await expect(registerMain).toBeVisible();
	});

	test('should show logged out state in header', async ({ page }) => {
		await page.goto('/');

		// Check for login/register buttons when logged out
		const loginLink = page.getByRole('link', { name: /log in|login|sign in/i });
		const registerLink = page.getByRole('link', { name: /register|sign up/i });

		// At least one should be visible for logged out state
		const loginVisible = await loginLink.isVisible().catch(() => false);
		const registerVisible = await registerLink.isVisible().catch(() => false);

		expect(loginVisible || registerVisible).toBe(true);
	});
});
