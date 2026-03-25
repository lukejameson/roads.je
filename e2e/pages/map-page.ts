import { Page, Locator, expect } from '@playwright/test';

export class MapPage {
	readonly page: Page;
	readonly main: Locator;
	readonly filterButton: Locator;
	readonly legendButton: Locator;
	readonly reportLink: Locator;
	readonly quickReportLink: Locator;

	constructor(page: Page) {
		this.page = page;
		this.main = page.locator('main');
		this.filterButton = page.getByRole('button', { name: /filter/i });
		this.legendButton = page.getByRole('button', { name: /legend/i });
		this.reportLink = page.getByRole('link', { name: /report/i }).first();
		this.quickReportLink = page.getByRole('link', { name: /quick report/i });
	}

	async goto() {
		await this.page.goto('/');
		await this.main.waitFor({ state: 'visible', timeout: 10000 });
	}

	async openFilters() {
		await this.filterButton.click();
	}

	async openLegend() {
		await this.legendButton.click();
	}

	async navigateToReport() {
		await this.reportLink.click();
		await expect(this.page).toHaveURL(/\/submit/);
	}
}
