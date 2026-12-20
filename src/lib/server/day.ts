import { and, asc, between, desc, eq, gt } from 'drizzle-orm';
import { dayTotal, reading } from './db/schema.ts';
import { FUELS, type Fuel } from '../fuels.ts';
import type { DB } from './db/index.ts';
import { addDays, dayOf, ukHour } from '../dates.ts';

/**
 * A fuel's newest day with readings, and its newest whole day (YYYY-MM-DD).
 * Bright's readings come a day or so late, so the newest day is often only
 * partly in: it's whole once it reaches its last half hour. Gas is often really 0
 * late in the evening, so for gas electricity past the end of the day also
 * counts (Bright usually gets both fuels together).
 */
export function lastWholeDay(ranges: Map<Fuel, { first: number; last: number }>, fuel: Fuel) {
	const range = ranges.get(fuel);
	if (!range) return null;
	const last = dayOf(range.last);
	const elec = ranges.get('electricity')?.last;
	// 23:30 (UK offsets are whole hours, so :30 in UTC too).
	const isLast = (t: number) => ukHour(t) === 23 && t % 3600 === 1800;
	const whole =
		isLast(range.last) ||
		(fuel === 'gas' &&
			elec !== undefined &&
			(dayOf(elec) > last || (dayOf(elec) === last && isLast(elec))));
	return { last, lastWhole: whole ? last : addDays(last, -1), whole };
}

/** A fuel's first or last half hour with a real reading (unix seconds), walking the PK index. */
export async function readingBound(db: DB, fuel: Fuel, edge: 'first' | 'last') {
	const [row] = await db
		.select({ start: reading.start })
		.from(reading)
		.where(and(eq(reading.fuel, fuel), gt(reading.wh, 0)))
		.orderBy(edge === 'first' ? asc(reading.start) : desc(reading.start))
		.limit(1);
	return row?.start ?? null;
}

/** Each fuel's first and last half hours with a real reading (unix seconds). */
export async function readingRange(db: DB) {
	const entries = await Promise.all(
		FUELS.map(async (fuel) => {
			const [first, last] = await Promise.all([
				readingBound(db, fuel, 'first'),
				readingBound(db, fuel, 'last')
			]);
			return first !== null && last !== null ? ([fuel, { first, last }] as const) : null;
		})
	);
	return new Map(entries.filter((e) => e !== null));
}

/**
 * A fuel's use day by day from `from` to `to` (YYYY-MM-DD), in watt hours, with
 * how many half hours have a real reading (Bright stores a missing one as 0)
 * and the smallest of those. Reads the pre-aggregated `day_total` table.
 */
export const dayTotals = (db: DB, fuel: Fuel, from: string, to: string) =>
	db
		.select({
			day: dayTotal.day,
			wh: dayTotal.wh,
			real: dayTotal.real,
			lowWh: dayTotal.lowWh
		})
		.from(dayTotal)
		.where(and(eq(dayTotal.fuel, fuel), between(dayTotal.day, from, to)));

/** A fuel's half hours from `from` to `to` (YYYY-MM-DD, UK days). */
export const halfHours = (db: DB, fuel: Fuel, from: string, to: string) =>
	db
		.select({ start: reading.start, day: reading.day, wh: reading.wh })
		.from(reading)
		.where(and(eq(reading.fuel, fuel), between(reading.day, from, to)));
