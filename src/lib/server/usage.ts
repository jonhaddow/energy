import { asc, count, eq, max, sql, sum } from 'drizzle-orm';
import { halfHoursIn } from '../dates.ts';
import { byFuel } from '../fuels.ts';
import { monthHistory, reading, syncStatus, tariff, type Fuel } from './db/schema.ts';
import { monthlyUse, type MeterMonth } from '../usage.ts';
import type { DB } from './db/index.ts';

/** Both fuels' use and cost month by month, grouped by day in SQL (a year of readings is ~17k rows). */
export async function fuelMonths(db: DB, thisMonth: string) {
	const [rows, history, prices] = await Promise.all([
		db
			.select({
				fuel: reading.fuel,
				day: reading.day,
				wh: sum(reading.wh).mapWith(Number),
				real: sql<number>`sum(${reading.wh} > 0)`.mapWith(Number),
				total: count()
			})
			.from(reading)
			.groupBy(reading.fuel, reading.day),
		db
			.select({ fuel: monthHistory.fuel, month: monthHistory.month, kwh: monthHistory.kwh })
			.from(monthHistory),
		db.select().from(tariff).orderBy(asc(tariff.from))
	]);

	// Bright stores missing readings as 0. Electricity is never really 0, so a day
	// is whole only when every half hour is above 0. Gas can really be 0 all day
	// (away in summer), so from its first reading on, electricity tells us which
	// days Bright covered without gaps (provided gas has all half hours stored).
	const elecReal = new Map<string, number>();
	let gasFrom: string | null = null;
	for (const r of rows) {
		if (r.fuel === 'electricity') elecReal.set(r.day, r.real);
		else if (r.real > 0 && (!gasFrom || r.day < gasFrom)) gasFrom = r.day;
	}

	const months = byFuel(() => new Map<string, MeterMonth>());
	for (const r of rows) {
		const month = r.day.slice(0, 7);
		const map = months[r.fuel];
		let m = map.get(month);
		if (!m) {
			m = { month, wh: 0, days: 0, wholeDays: 0 };
			map.set(month, m);
		}
		m.wh += r.wh;
		const expected = halfHoursIn(r.day);
		if (r.fuel === 'electricity') {
			if (r.real > 0) m.days++;
			if (r.real === expected) m.wholeDays++;
		} else if (gasFrom && r.day >= gasFrom) {
			const e = elecReal.get(r.day);
			if (r.real > 0 || (e ?? 0) > 0) m.days++;
			if (r.total === expected && (e !== undefined ? e === expected : r.real > 0)) m.wholeDays++;
		}
	}

	return byFuel((f) =>
		monthlyUse(
			[...months[f].values()],
			history.filter((h) => h.fuel === f),
			thisMonth,
			prices.filter((p) => p.fuel === f)
		)
	);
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
