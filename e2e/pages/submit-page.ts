import { Page, Locator, expect } from '@playwright/test';

export class SubmitPage {
	readonly page: Page;
	readonly locationInput: Locator;
	readonly typeSelect: Locator;
	readonly severitySelect: Locator;
	readonly descriptionInput: Locator;
	readonly submitButton: Locator;
	readonly errorMessage: Locator;
	readonly successMessage: Locator;

	constructor(page: Page) {
		this.page = page;
		this.locationInput = page.getByLabel(/location name/i);
		this.typeSelect = page.getByLabel(/type/i);
		this.severitySelect = page.getByLabel(/severity/i);
		this.descriptionInput = page.getByLabel(/description/i);
		this.submitButton = page.getByRole('button', { name: /submit/i });
		this.errorMessage = page.locator('.error-text, .error');
		this.successMessage = page.locator('.success');
	}

	async gotoFull() {
		await this.page.goto('/submit');
	}

	async gotoQuick() {
		await this.page.goto('/submit/quick');
	}

	async fillReport(data: {
		locationName?: string;
		type?: string;
		severity?: string;
		description?: string;
	}) {
		if (data.locationName) {
			await this.locationInput.fill(data.locationName);
		}
		if (data.type) {
			await this.typeSelect.selectOption(data.type);
		}
		if (data.severity) {
			await this.severitySelect.selectOption(data.severity);
		}
		if (data.description) {
			await this.descriptionInput.fill(data.description);
		}
	}

	async submit() {
		await this.submitButton.click();
	}

	async expectValidationError() {
		await expect(this.errorMessage).toBeVisible();
	}
}
