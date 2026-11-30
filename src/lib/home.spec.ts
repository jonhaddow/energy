import { describe, expect, it } from 'vitest';
import { daysBetween, home, verdict, type HomeInput } from './home.ts';
import type { MonthUse } from './usage.ts';
import { halfHoursIn } from './dates.ts';
import { formatHalfHours } from './format.ts';

// 10p a kWh and 50p a day for electricity, 5p and 30p for gas.
const prices = {
	electricity: [{ from: '2024-01-01', unitPence: 10, standingPence: 50 }],
	gas: [{ from: '2024-01-01', unitPence: 5, standingPence: 30 }]
};
const everyDay = (from: string, to: string, kwh: number) =>
	new Map(daysBetween(from, to).map((d) => [d, kwh]));
const month = (m: string, kwh: number, pence: number, partial = false): MonthUse => ({
	month: m,
	kwh,
	pence,
	partial
});

/** Every half hour read, the lowest 50 Wh (100 W). */
const allHalves = (from: string, to: string, lowWh = 50) =>
	new Map(daysBetween(from, to).map((d) => [d, { real: halfHoursIn(d), lowWh }]));

/** Readings every day from 1 Oct 2025 to 10 Nov 2026: 10 kWh of electricity, 20 of gas. */
const input = (over: Partial<HomeInput> = {}): HomeInput => ({
	lastWhole: '2026-11-10',
	days: {
		electricity: everyDay('2025-10-01', '2026-11-10', 10),
		gas: everyDay('2025-10-01', '2026-11-10', 20)
	},
	halves: allHalves('2025-10-01', '2026-11-10'),
	latest: null,
	gasFrom: '2025-10-01',
	prices,
	months: { electricity: [], gas: [] },
	degreeDays: new Map(),
	...over
});

describe('home', () => {
	it('compares this month so far with the same days a year before', () => {
		const days = everyDay('2025-10-01', '2026-11-10', 10);
		for (const d of daysBetween('2025-11-01', '2025-11-10')) days.set(d, 12);
		const h = home(input({ days: { electricity: days, gas: input().days.gas } }));
		expect(h.month).toBe('2026-11');
		// 10 days of 10 kWh at 10p plus 50p, against 12 kWh.
		expect(h.fuels.electricity).toEqual({
			now: { kwh: 100, pence: 1500 },
			before: { kwh: 120, pence: 1700 }
		});
		expect(h.fuels.gas.now).toEqual({ kwh: 200, pence: 1300 });
	});

	it("uses the month's history a year before when readings don't cover it", () => {
		const h = home(
			input({
				days: {
					electricity: everyDay('2026-10-01', '2026-11-10', 10),
					gas: everyDay('2026-10-01', '2026-11-10', 20)
				},
				gasFrom: '2026-10-01',
				months: { electricity: [month('2025-11', 300, 4500)], gas: [] }
			})
		);
		// A third of November.
		expect(h.fuels.electricity.before).toEqual({ kwh: 100, pence: 1500 });
		expect(h.fuels.gas.before).toBeNull();
	});

	it('leaves out a day Bright missed, a year before too', () => {
		const days = everyDay('2025-10-01', '2026-11-10', 10);
		days.set('2026-11-03', 0);
		const h = home(input({ days: { electricity: days, gas: input().days.gas } }));
		expect(h.fuels.electricity.now).toEqual({ kwh: 90, pence: 1350 });
		expect(h.fuels.electricity.before).toEqual({ kwh: 90, pence: 1350 });
	});

	it('has no gas before its first reading', () => {
		const h = home(input({ gasFrom: null }));
		expect(h.fuels.gas.now).toBeNull();
		expect(h.bars[0].gas).toBeNull();
		expect(h.yesterday.pence).toBe(150);
	});

	it('allows for the weather in gas', () => {
		const degreeDays = new Map([
			...daysBetween('2025-11-01', '2025-11-10').map((d) => [d, 10] as const),
			...daysBetween('2026-11-01', '2026-11-10').map((d) => [d, 12.5] as const)
		]);
		const h = home(input({ degreeDays }));
		// The same gas on 25% colder days: 20% less a degree day.
		expect(h.weather!.colder).toBeCloseTo(0.25);
		expect(h.weather!.change).toBeCloseTo(-0.2);
		// Without every day's temperature, nothing.
		degreeDays.delete('2025-11-05');
		expect(home(input({ degreeDays })).weather).toBeNull();
	});

	it('sets yesterday against the median of the 28 days before', () => {
		const days = everyDay('2025-10-01', '2026-11-10', 10);
		days.set('2026-11-10', 30);
		days.set('2026-11-01', 0); // no readings: left out
		const h = home(input({ days: { electricity: days, gas: input().days.gas } }));
		expect(h.yesterday.pence).toBe(350 + 130);
		expect(h.yesterday.usualPence).toBe(150 + 130);
		expect(h.yesterday.fuels.electricity).toEqual({ kwh: 30, pence: 350 });
	});

	it('has 30 bars to the newest whole day', () => {
		const h = home(input());
		expect(h.bars).toHaveLength(30);
		expect(h.bars.at(-1)).toEqual({
			day: '2026-11-10',
			electricity: 150,
			gas: 130,
			missing: false
		});
	});

	it('marks days with half hours Bright is missing', () => {
		const halves = allHalves('2025-10-01', '2026-11-10');
		halves.set('2026-11-09', { real: 1, lowWh: 5 });
		halves.set('2026-11-10', { real: 45, lowWh: 50 });
		const h = home(input({ halves }));
		expect(h.bars.at(-2)!.missing).toBe(true);
		expect(h.bars.at(-3)!.missing).toBe(false);
		expect(h.yesterday.missing).toBe(3);
		// Its lowest half hour isn't counted for always-on.
		expect(h.alwaysOn.at(-1)!.watts).toBe(100);
	});

	it('has the newest day so far, with the standing charge for its hours', () => {
		const days = input().days;
		days.electricity.set('2026-11-11', 2);
		days.gas.set('2026-11-11', 4);
		const h = home(input({ days, latest: { day: '2026-11-11', upTo: 6 } }));
		// 2 kWh at 10p + a quarter of 50p; 4 kWh at 5p + a quarter of 30p.
		expect(h.latest).toEqual({
			day: '2026-11-11',
			upTo: 6,
			fuels: { electricity: 32.5, gas: 27.5 },
			pence: 60
		});
		expect(home(input()).latest).toBeNull();
	});

	it("has each month's always-on power and its cost a year", () => {
		const halves = allHalves('2025-10-01', '2026-11-10');
		for (const [i, d] of daysBetween('2026-10-01', '2026-10-31').entries())
			halves.set(d, { real: halfHoursIn(d), lowWh: i < 15 ? 40 : 60 });
		const h = home(input({ halves }));
		expect(h.alwaysOn).toHaveLength(12);
		// The median day's lowest half hour: 60 Wh, so 120 W; 1,052 kWh a year at 10p.
		expect(h.alwaysOn.at(-2)).toEqual({
			month: '2026-10',
			watts: 120,
			partial: false,
			yearPence: expect.closeTo(10519.2)
		});
		expect(h.alwaysOn.at(-1)).toMatchObject({ month: '2026-11', watts: 100, partial: true });
		// Before the readings start, nothing.
		expect(h.alwaysOn[0]).toMatchObject({ month: '2025-12', watts: 100 });
		expect(home(input({ halves: new Map() })).alwaysOn[0].watts).toBeNull();
	});

	it('has the 12 months to this one, each against a whole month a year before', () => {
		const h = home(
			input({
				months: {
					electricity: [
						month('2025-10', 300, 4000),
						month('2025-11', 300, 4000),
						month('2026-10', 300, 4500),
						month('2026-11', 100, 1500, true)
					],
					gas: [month('2025-10', 600, 3000), month('2026-10', 600, 3500)]
				}
			})
		);
		expect(h.year).toHaveLength(12);
		expect(h.year[0].month).toBe('2025-12');
		expect(h.year.at(-2)).toEqual({
			month: '2026-10',
			electricity: 4500,
			gas: 3500,
			partial: false,
			lastYear: 7000
		});
		expect(h.year.at(-1)).toMatchObject({
			electricity: 1500,
			gas: null,
			partial: true,
			lastYear: 4000
		});
	});
});

describe('halfHoursIn', () => {
	it('has 46 when the clocks go forward and 50 when they go back', () => {
		expect(halfHoursIn('2026-03-29')).toBe(46);
		expect(halfHoursIn('2026-03-28')).toBe(48);
		expect(halfHoursIn('2026-10-25')).toBe(50);
		expect(halfHoursIn('2026-10-26')).toBe(48);
	});
});

describe('formatHalfHours', () => {
	it('says hours', () => {
		expect(formatHalfHours(1)).toBe('half an hour');
		expect(formatHalfHours(2)).toBe('1 hour');
		expect(formatHalfHours(3)).toBe('1.5 hours');
		expect(formatHalfHours(48)).toBe('24 hours');
	});
});

describe('verdict', () => {
	it('is about usual within 15%', () => {
		expect(verdict(110, 100)).toBe('about usual');
		expect(verdict(120, 100)).toBe('more than usual');
		expect(verdict(80, 100)).toBe('less than usual');
	});
});
