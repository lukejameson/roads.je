import { Page, Locator, expect } from '@playwright/test';

export class AuthPage {
	readonly page: Page;
	readonly emailInput: Locator;
	readonly passwordInput: Locator;
	readonly loginButton: Locator;
	readonly registerButton: Locator;
	readonly errorMessage: Locator;
	readonly forgotPasswordLink: Locator;
	readonly registerLink: Locator;
	readonly loginLink: Locator;

	constructor(page: Page) {
		this.page = page;
		this.emailInput = page.getByLabel(/email/i);
		this.passwordInput = page.getByLabel(/^password$/i);
		this.loginButton = page.getByRole('button', { name: /log in|login|sign in/i });
		this.registerButton = page.getByRole('button', { name: /create account|register|sign up/i });
		this.errorMessage = page.locator('.error, [role="alert"], .text-red-500, .text-destructive');
		this.forgotPasswordLink = page.getByRole('link', { name: /forgot/i });
		this.registerLink = page.getByRole('link', { name: /register|sign up|create account/i });
		this.loginLink = page.getByRole('link', { name: /login/i });
	}

	async gotoLogin() {
		await this.page.goto('/login');
		await this.page.waitForLoadState('domcontentloaded');
	}

	async gotoRegister() {
		await this.page.goto('/register');
		await this.page.waitForLoadState('domcontentloaded');
	}

	async gotoForgotPassword() {
		await this.page.goto('/forgot-password');
		await this.page.waitForLoadState('domcontentloaded');
	}

	async fillLoginForm(email: string, password: string) {
		await this.emailInput.fill(email);
		await this.passwordInput.fill(password);
	}

	async submitLogin() {
		await this.loginButton.click();
	}

	async login(email: string, password: string) {
		await this.fillLoginForm(email, password);
		await this.submitLogin();
	}

	async expectLoginError() {
		await expect(this.errorMessage).toBeVisible();
	}
}
