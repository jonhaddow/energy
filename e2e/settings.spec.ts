import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

test('adds and removes prices', async ({ page }) => {
	await open(page, '/settings');
	await page.getByRole('radiogroup', { name: 'Fuel' }).getByText('Gas').click();
	await page.getByLabel('From', { exact: true }).fill('2026-10-01');
	await page.getByLabel('Unit rate').fill('6.12');
	await page.getByLabel('Standing charge').fill('31.4');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('6.12p/kWh · 31.4p/day')).toBeVisible();
	await page.getByRole('button', { name: 'Remove Gas from 1 Oct 2026' }).click();
	await expect(page.getByText('6.12p/kWh')).toBeHidden();
});

test('Remove takes a price off at once, and puts it back if the server says no', async ({
	page
}) => {
	await open(page, '/settings');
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
	// Before the server answers.
	await expect(page.getByText('7.77p/kWh')).toBeHidden();
	answer();
	await expect(page.getByText('7.77p/kWh')).toBeVisible();
	await page.unroute(removal);
	await page.getByRole('button', { name: 'Remove Gas from 1 Nov 2026' }).click();
	await expect(page.getByText('7.77p/kWh')).toBeHidden();
});

test('shows the location', async ({ page }) => {
	await open(page, '/settings');
	await expect(page.getByText('Now: Swansea, Wales.')).toBeVisible();
	await expect(page.getByLabel('Town')).toHaveValue('Swansea');
});
