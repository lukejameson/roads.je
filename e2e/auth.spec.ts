import { test, expect } from '@playwright/test';
import { AuthPage } from './pages/auth-page';

test.describe('Authentication', () => {
	test('should show login form', async ({ page }) => {
		const authPage = new AuthPage(page);
		await authPage.gotoLogin();

		await expect(authPage.emailInput).toBeVisible();
		await expect(authPage.passwordInput).toBeVisible();
		await expect(authPage.loginButton).toBeVisible();
	});

	test('should show validation errors for invalid login', async ({ page }) => {
		const authPage = new AuthPage(page);
		await authPage.gotoLogin();

		await authPage.login('invalid@test.com', 'wrongpassword');

		// Wait for response - either error message or page stays on login
		await page.waitForTimeout(2000);

		// Should still be on login page (login failed)
		await expect(page).toHaveURL(/login/);
	});

	test('should show registration form', async ({ page }) => {
		const authPage = new AuthPage(page);
		await authPage.gotoRegister();

		await expect(authPage.emailInput).toBeVisible();
		await expect(authPage.passwordInput).toBeVisible();
		await expect(authPage.registerButton).toBeVisible();
	});

	test('should navigate to forgot password', async ({ page }) => {
		const authPage = new AuthPage(page);
		await authPage.gotoLogin();

		await authPage.forgotPasswordLink.click();

		await expect(page).toHaveURL('/forgot-password');
	});

	test('should navigate to register from login', async ({ page }) => {
		await page.goto('/login');

		// Click the Register link in the main content (not nav)
		await page.locator('main').getByRole('link', { name: /register/i }).click();

		await expect(page).toHaveURL('/register');
	});

	test('should navigate to login from register', async ({ page }) => {
		await page.goto('/register');

		// Click the Login link in the main content (not nav)
		await page.locator('main').getByRole('link', { name: /login/i }).click();

		await expect(page).toHaveURL('/login');
	});

	test('forgot password page should show email form', async ({ page }) => {
		await page.goto('/forgot-password');

		await expect(page.getByLabel(/email/i)).toBeVisible();
		await expect(page.getByRole('button', { name: /reset|send/i })).toBeVisible();
	});
});
