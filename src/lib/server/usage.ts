import { asc, eq, max, sql, sum } from 'drizzle-orm';
import { halfHoursIn } from '../dates.ts';
import { monthHistory, reading, syncStatus, tariff, type Fuel } from './db/schema.ts';
import { monthlyUse, type MeterMonth } from '../usage.ts';
import type { DB } from './db/index.ts';

/** A fuel's use and cost month by month, grouped by day in SQL (a year of readings is ~17k rows). */
export async function fuelMonths(db: DB, fuel: Fuel, thisMonth: string) {
	const [rows, history, prices] = await Promise.all([
		db
			.select({
				fuel: reading.fuel,
				day: reading.day,
				wh: sum(reading.wh).mapWith(Number),
				real: sql<number>`sum(${reading.wh} > 0)`.mapWith(Number)
			})
			.from(reading)
			.where(fuel === 'electricity' ? eq(reading.fuel, 'electricity') : undefined)
			.groupBy(reading.fuel, reading.day),
		db
			.select({ month: monthHistory.month, kwh: monthHistory.kwh })
			.from(monthHistory)
			.where(eq(monthHistory.fuel, fuel)),
		db.select().from(tariff).where(eq(tariff.fuel, fuel)).orderBy(asc(tariff.from))
	]);

	// Bright stores missing readings as 0. Electricity is never really 0, so a day
	// is whole only when every half hour is above 0. Gas can really be 0 all day
	// (away in summer), so from its first reading on, electricity tells us which
	// days Bright covered without gaps.
	const elecReal = new Map<string, number>();
	let gasFrom: string | null = null;
	for (const r of rows) {
		if (r.fuel === 'electricity') elecReal.set(r.day, r.real);
		else if (r.real > 0 && (!gasFrom || r.day < gasFrom)) gasFrom = r.day;
	}

	const byMonth = new Map<string, MeterMonth>();
	for (const r of rows) {
		if (r.fuel !== fuel) continue;
		const month = r.day.slice(0, 7);
		let m = byMonth.get(month);
		if (!m) {
			m = { month, wh: 0, days: 0, wholeDays: 0 };
			byMonth.set(month, m);
		}
		m.wh += r.wh;
		if (fuel === 'electricity') {
			if (r.real > 0) m.days++;
			if (r.real === halfHoursIn(r.day)) m.wholeDays++;
		} else if (gasFrom && r.day >= gasFrom) {
			const e = elecReal.get(r.day);
			if (r.real > 0 || (e ?? 0) > 0) m.days++;
			if (e !== undefined ? e === halfHoursIn(r.day) : r.real > 0) m.wholeDays++;
		}
	}
	return monthlyUse([...byMonth.values()], history, thisMonth, prices);
}

/** The newest day with readings, and how the last sync went. */
export async function syncInfo(db: DB, fuel: Fuel) {
	const [[latest], [status]] = await Promise.all([
		db
			.select({ day: max(reading.day) })
			.from(reading)
			.where(eq(reading.fuel, fuel)),
		db.select().from(syncStatus)
	]);
	return { latestDay: latest?.day ?? null, status: status ?? null };
}
