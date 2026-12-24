import { and, eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { testDb } from './test-db.ts';
import { backfill, reading, syncStatus } from './db/schema.ts';
import { saveReadings, sync } from './sync.ts';
import type { Glow } from './glow.ts';
import type { DB } from './db/index.ts';

const DAY = 86_400;
const now = Date.UTC(2026, 9, 17, 12) / 1000;
/** The meter has readings from 20 days ago: 0.5 kWh every half hour. */
const meterStart = now - 20 * DAY;

function fakeGlow(start = meterStart): Glow & { windows: [number, number][] } {
	const g = {
		windows: [] as [number, number][],
		resources: async () => ({ electricity: 'elec' }),
		catchup: async () => {},
		halfHours: async (_id: string, from: number, to: number) => {
			g.windows.push([from, to]);
			const points: [number, number][] = [];
			for (let t = Math.ceil(from / 1800) * 1800; t <= to; t += 1800)
				points.push([t, t >= start && t <= now ? 0.5 : 0]);
			return points;
		}
	};
	return g as unknown as Glow & { windows: [number, number][] };
}

let db: DB;
beforeEach(async () => {
	db = await testDb();
});

describe('sync', () => {
	it('pulls recent readings, then the history, in UK days', async () => {
		const glow = fakeGlow();
		expect((await sync(db, async () => glow, now)).error).toBeNull();
		const rows = await db.select().from(reading);
		const real = rows.filter((r) => r.wh > 0);
		expect(real.length).toBe(20 * 48 + 1);
		expect(real.every((r) => r.wh === 500 && r.fuel === 'electricity')).toBe(true);
		// 23:30 UTC on a BST day is the next day in the UK.
		const lateEvening = rows.find((r) => r.start === Date.UTC(2026, 9, 10, 23, 30) / 1000);
		expect(lateEvening?.day).toBe('2026-10-11');
		// Backfill found the start of the meter's history.
		expect(await db.select().from(backfill)).toHaveLength(1);
	});

	it('stops backfilling once done, and only fetches new readings', async () => {
		await sync(db, async () => fakeGlow(), now);
		const glow = fakeGlow();
		await sync(db, async () => glow, now + 3600);
		expect(glow.windows).toHaveLength(1);
		expect(glow.windows[0][1]).toBe(now + 3600);
	});

	it('refetches up to 7 days back so late-arriving gap fills are picked up', async () => {
		const gap = now - 5 * DAY;
		await saveReadings(
			db,
			'electricity',
			[
				[gap, 0],
				[now, 0.5]
			],
			now
		);
		await db
			.insert(backfill)
			.values({ fuel: 'electricity', doneAt: new Date(now * 1000).toISOString() });
		await sync(db, async () => fakeGlow(), now + 3600);
		const [filled] = await db
			.select()
			.from(reading)
			.where(and(eq(reading.fuel, 'electricity'), eq(reading.start, gap)));
		expect(filled.wh).toBe(500);
	});

	it('does not overwrite an existing non-zero reading with 0', async () => {
		await saveReadings(db, 'electricity', [[now, 0.5]], now);
		await saveReadings(db, 'electricity', [[now, 0]], now);
		const [row] = await db.select().from(reading);
		expect(row.wh).toBe(500);
		// A revised non-zero value still updates.
		await saveReadings(db, 'electricity', [[now, 0.75]], now);
		const [updated] = await db.select().from(reading);
		expect(updated.wh).toBe(750);
	});

	it('skips DB writes when refetched readings and day totals are unchanged', async () => {
		const totalChanges = async () =>
			(await db.all<{ n: number }>(sql`select total_changes() as n`))[0].n;
		const points: [number, number][] = [
			[now - 1800, 0],
			[now, 0.5]
		];
		await saveReadings(db, 'electricity', points, now);

		const before = await totalChanges();
		// Same values (including 0 over 0) and 0 over a real reading should write 0 rows.
		await saveReadings(
			db,
			'electricity',
			[
				[now - 1800, 0],
				[now, 0.5]
			],
			now
		);
		await saveReadings(db, 'electricity', [[now, 0]], now);
		expect(await totalChanges()).toBe(before);

		// Filling the 0 gap writes only that reading + its day_total (2 rows).
		await saveReadings(
			db,
			'electricity',
			[
				[now - 1800, 0.25],
				[now, 0.5]
			],
			now
		);
		expect(await totalChanges()).toBe(before + 2);
	});

	it('keeps day_total in sync when readings are saved, including gaps and revisions', async () => {
		const { dayTotals, readingRange } = await import('./day.ts');
		const first = Date.UTC(2026, 9, 17, 10) / 1000;
		const second = first + 1800;
		const third = first + 3600;
		await saveReadings(
			db,
			'electricity',
			[
				[first, 0],
				[second, 0.25],
				[third, 0.5]
			],
			now
		);
		expect(await dayTotals(db, 'electricity', '2026-10-17', '2026-10-17')).toEqual([
			{ day: '2026-10-17', wh: 750, real: 2, lowWh: 250 }
		]);
		// 0 never overwrites a real reading; a revised value updates the total.
		await saveReadings(
			db,
			'electricity',
			[
				[second, 0],
				[third, 0.75]
			],
			now
		);
		expect(await dayTotals(db, 'electricity', '2026-10-17', '2026-10-17')).toEqual([
			{ day: '2026-10-17', wh: 1000, real: 2, lowWh: 250 }
		]);
		const range = await readingRange(db);
		expect(range.get('electricity')).toEqual({ first: second, last: third });
		expect(range.has('gas')).toBe(false);
	});

	it('keeps syncing gas when electricity fails, and records the error', async () => {
		const glow = {
			resources: async () => ({ electricity: 'elec', gas: 'gas' }),
			catchup: async () => {},
			halfHours: async (id: string, from: number, to: number) => {
				if (id === 'elec') throw new Error('Bright /resource/elec/readings failed (500)');
				return [[Math.min(to, now), from < now ? 1 : 0]] as [number, number][];
			}
		} as unknown as Glow;
		await db.insert(backfill).values({ fuel: 'gas', doneAt: new Date(now * 1000).toISOString() });
		const result = await sync(db, async () => glow, now);
		expect(result.error).toBe('Bright /resource/elec/readings failed (500)');
		expect(result.added.gas).toBeGreaterThan(0);
		const gasRows = await db.select().from(reading).where(eq(reading.fuel, 'gas'));
		expect(gasRows.some((r) => r.wh === 1000)).toBe(true);
	});

	it("doesn't finish the backfill before Bright has any data", async () => {
		await sync(db, async () => fakeGlow(Infinity), now);
		expect(await db.select().from(backfill)).toHaveLength(0);
		await sync(db, async () => fakeGlow(), now + 3600);
		expect((await db.select().from(reading)).filter((r) => r.wh > 0)).toHaveLength(20 * 48 + 1);
		expect(await db.select().from(backfill)).toHaveLength(1);
	});

	it('batches day_total upserts cleanly under the Drizzle D1 driver', async () => {
		const { drizzle } = await import('drizzle-orm/d1');
		const calls: { sql: string; params: unknown[] }[] = [];
		const fakeD1 = {
			prepare: (query: string) => ({
				bind: (...params: unknown[]) => ({ sql: query, params })
			}),
			batch: async (stmts: { sql: string; params: unknown[] }[]) => {
				calls.push(...stmts);
				return stmts.map(() => ({ results: [], success: true, meta: {} }));
			}
		};
		const d1Db = drizzle(fakeD1 as unknown as D1Database) as unknown as DB;
		await saveReadings(d1Db, 'electricity', [[now, 0.5]], now);
		expect(calls.some((c) => c.sql.includes('insert into "energy_day_total"'))).toBe(true);
	});

	it('records a failure', async () => {
		const result = await sync(
			db,
			async () => {
				throw new Error('Bright sign-in failed (401)');
			},
			now
		);
		expect(result.error).toBe('Bright sign-in failed (401)');
		const [status] = await db.select().from(syncStatus);
		expect(status.lastError).toBe('Bright sign-in failed (401)');
	});
});
