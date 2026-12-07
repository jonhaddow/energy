import { beforeEach, describe, expect, it } from 'vitest';
import { testDb } from './test-db.ts';
import { monthHistory, reading, type Fuel } from './db/schema.ts';
import { fuelMonths } from './usage.ts';
import { dayOf, daysInMonth } from '../dates.ts';
import type { DB } from './db/index.ts';

let db: DB;
beforeEach(async () => {
	db = await testDb();
});

/** Insert half-hourly readings for every half hour of a UTC-aligned GMT/BST month. */
async function fillMonth(
	fuel: Fuel,
	month: string,
	whOf: (day: string, indexInDay: number) => number
) {
	const [y, m] = month.split('-').map(Number);
	// Start a couple hours early and end a couple hours late to cover BST shifts, then filter by UK day.
	const from = Date.UTC(y, m - 1, 1) / 1000 - 7200;
	const to = Date.UTC(y, m, 1) / 1000 + 7200;
	const seen = new Map<string, number>();
	const rows = [];
	for (let t = from; t < to; t += 1800) {
		const day = dayOf(t);
		if (!day.startsWith(month)) continue;
		const i = seen.get(day) ?? 0;
		seen.set(day, i + 1);
		rows.push({ fuel, start: t, day, wh: whOf(day, i) });
	}
	for (let i = 0; i < rows.length; i += 25) await db.insert(reading).values(rows.slice(i, i + 25));
	return seen.size;
}

describe('fuelMonths', () => {
	it('marks a finished electricity month partial if any day has a missing half hour', async () => {
		await fillMonth('electricity', '2026-12', (day, i) =>
			day === '2026-12-03' && i >= 21 && i < 47 ? 0 : 200
		);
		const [dec] = await fuelMonths(db, 'electricity', '2027-01');
		expect(dec.month).toBe('2026-12');
		expect(dec.partial).toBe(true);

		// With sheet history present, the partial meter month falls back to history.
		await db
			.insert(monthHistory)
			.values({ fuel: 'electricity', month: '2026-12', kwh: 310, costPence: null });
		const [fallback] = await fuelMonths(db, 'electricity', '2027-01');
		expect(fallback).toMatchObject({ month: '2026-12', kwh: 310, partial: false });
	});

	it('treats a clock-change month with 50 half hours on the fallback Sunday as whole', async () => {
		const count = await fillMonth('electricity', '2026-10', () => 200);
		expect(count).toBe(daysInMonth('2026-10'));
		const [oct] = await fuelMonths(db, 'electricity', '2026-11');
		expect(oct.partial).toBe(false);
	});

	it('counts all-zero gas days as whole when electricity covers the day, and marks partial on gaps', async () => {
		await fillMonth('electricity', '2026-11', () => 200);
		// Gas is 0 all day on 2026-11-15 (away/heating off), positive otherwise.
		await fillMonth('gas', '2026-11', (day, i) => (day === '2026-11-15' ? 0 : i === 12 ? 5000 : 0));
		const [nov] = await fuelMonths(db, 'gas', '2026-12');
		expect(nov).toMatchObject({ month: '2026-11', partial: false });

		// Now add Dec where both meters stop partway through Dec 4 (partial gap).
		await fillMonth('electricity', '2026-12', (day, i) =>
			day === '2026-12-04' && i >= 20 ? 0 : 200
		);
		await fillMonth('gas', '2026-12', (day, i) =>
			day === '2026-12-04' && i >= 20 ? 0 : i === 12 ? 5000 : 0
		);
		const [, dec] = await fuelMonths(db, 'gas', '2027-01');
		expect(dec).toMatchObject({ month: '2026-12', partial: true });
	});
});
