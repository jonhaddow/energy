/** Clean Y-axis ceiling for a positive maximum value (e.g. 8.9 -> 10, 500 -> 500). */
const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

export function niceMax(value: number, floor = 1): number {
	const v = Math.max(floor, value);
	const exp = Math.floor(Math.log10(v));
	const mag = 10 ** exp;
	const norm = v / mag;
	const step = NICE.find((n) => n >= norm - 1e-9) ?? 10;
	return Number((step * mag).toPrecision(12));
}

/** SVG path for a bar with only its top corners rounded. */
export function topRoundedBar(x: number, y: number, w: number, h: number, radius = 2.5): string {
	if (w <= 0 || h <= 0) return '';
	const r = Math.min(radius, w / 2, h);
	return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}
