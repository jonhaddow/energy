import { describe, expect, it } from 'vitest';
import { niceMax, topRoundedBar } from './charts.ts';

describe('niceMax', () => {
	it('picks clean round ceilings across scales with exact halves', () => {
		expect(niceMax(0.4)).toBe(1);
		expect(niceMax(0, 0.2)).toBe(0.2);
		expect(niceMax(1.5, 0.2)).toBe(2);
		expect(niceMax(8.88)).toBe(10);
		expect(niceMax(220)).toBe(400);
		expect(niceMax(500)).toBe(600);
		expect(niceMax(1050)).toBe(2000);
	});
});

describe('topRoundedBar', () => {
	it('clamps radius to bar dimensions and returns empty for zero height', () => {
		expect(topRoundedBar(0, 10, 8, 0)).toBe('');
		expect(topRoundedBar(10, 20, 4, 1, 2.5)).toContain('Q10 20 11 20');
	});
});
