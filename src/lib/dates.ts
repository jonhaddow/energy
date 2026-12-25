// UK time: meter readings are UTC half hours; days and months are UK ones.

// Built once: making a formatter costs ~0.1 ms, and Workers' free plan allows
// about 10 ms of CPU per request.
const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }); // YYYY-MM-DD
const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
const longMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const dayLabel = new Intl.DateTimeFormat('en-GB', {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});
const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

/** The UK date (YYYY-MM-DD) of a unix time in seconds. */
export const dayOf = (unix: number) => ukDay.format(unix * 1000);

/** "Jan" … "Dec" for 1 … 12. */
export const MONTHS = Array.from({ length: 12 }, (_, i) =>
	shortMonth.format(Date.UTC(2000, i, 15))
);

/** "Fri 16 Oct" for 2026-10-16. */
export const formatDay = (day: string) =>
	dayLabel.format(new Date(`${day}T12:00:00Z`)).replace(',', '');

/** "October" for 2026-10. */
export const formatMonth = (month: string) => longMonth.format(new Date(`${month}-15T12:00:00Z`));

/** "Sep 2026", "Jan–Sep 2026" or "Oct 2025 – Sep 2026" for two YYYY-MMs. */
export function formatMonths(from: string, to: string) {
	const label = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1];
	if (from === to) return `${label(to)} ${to.slice(0, 4)}`;
	if (from.slice(0, 4) === to.slice(0, 4)) return `${label(from)}–${label(to)} ${to.slice(0, 4)}`;
	return `${label(from)} ${from.slice(0, 4)} – ${label(to)} ${to.slice(0, 4)}`;
}

export const daysInMonth = (month: string) =>
	new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

/** "16 Oct 2026" for 2026-10-16. */
export const formatDate = (day: string) => dateLabel.format(new Date(`${day}T12:00:00Z`));

/** YYYY-MM-DD, a number of days on (or back). */
export const addDays = (day: string, by: number) =>
	new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);

/** 01:00 UTC on the last Sunday of a month (0–11): when the clocks change. */
function clockChange(year: number, month: number) {
	const last = new Date(Date.UTC(year, month + 1, 0));
	return Date.UTC(year, month, last.getUTCDate() - last.getUTCDay(), 1) / 1000;
}

/**
 * The UK hour (0–23) of a unix time in seconds. Arithmetic rather than Intl,
 * which takes ~4 ms for a month of half hours: Workers allow ~10 ms of CPU.
 */
export function ukHour(unix: number) {
	const year = new Date(unix * 1000).getUTCFullYear();
	const bst = unix >= clockChange(year, 2) && unix < clockChange(year, 9);
	const local = unix + (bst ? 3600 : 0);
	return Math.floor((local % 86_400) / 3600);
}

/** Half hours in a UK day: 46 when the clocks go forward, 50 when they go back. */
export function halfHoursIn(day: string) {
	const year = Number(day.slice(0, 4));
	const noon = Date.parse(`${day}T12:00:00Z`) / 1000;
	// The change is at 01:00 UTC, 11 hours before that day's noon.
	const on = (change: number) => Math.abs(noon - change) < 43_200;
	return on(clockChange(year, 2)) ? 46 : on(clockChange(year, 9)) ? 50 : 48;
}
