import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

test('adds a price; Remove takes it off at once, and puts it back if the server says no', async ({
	page
}) => {
	await open(page, '/settings');
	await page.getByRole('button', { name: '+ Add prices' }).click();
	await page.getByRole('radiogroup', { name: 'Fuel' }).getByText('Gas').click();
	await page.getByLabel('From', { exact: true }).fill('2026-11-01');
	await page.getByLabel('Unit rate').fill('7.77');
	await page.getByLabel('Standing charge').fill('32');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('7.77p/kWh · 32p/day')).toBeVisible();
	let answer = () => {};
	const removal = (url: URL) => url.search === '?/remove';
	await page.route(removal, async (route) => {
		await new Promise<void>((r) => (answer = r));
		await route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ type: 'failure', status: 400, data: '[{"error":1},"Try again"]' })
		});
	});
	await page.getByRole('button', { name: 'Remove Gas from 1 Nov 2026' }).click();
	await page.getByRole('button', { name: 'Confirm remove Gas from 1 Nov 2026' }).click();
	// Before the server answers.
	await expect(page.getByText('7.77p/kWh')).toBeHidden();
	answer();
	await expect(page.getByText('7.77p/kWh')).toBeVisible();
	await page.unroute(removal);
	await page.getByRole('button', { name: 'Remove Gas from 1 Nov 2026' }).click();
	await page.getByRole('button', { name: 'Confirm remove Gas from 1 Nov 2026' }).click();
	await expect(page.getByText('7.77p/kWh')).toBeHidden();
});

test('switches appearance theme', async ({ page }) => {
	await open(page, '/settings');
	const postTheme = () => page.waitForResponse((r) => r.url().includes('?/theme') && r.ok());
	await Promise.all([postTheme(), page.getByRole('button', { name: 'Dark', exact: true }).click()]);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await Promise.all([
		postTheme(),
		page.getByRole('button', { name: 'System', exact: true }).click()
	]);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
});

test('shows the location', async ({ page }) => {
	await open(page, '/settings');
	await expect(page.getByText('Now: Swansea, Wales.')).toBeVisible();
	await expect(page.getByLabel('Town')).toHaveValue('Swansea');
});
