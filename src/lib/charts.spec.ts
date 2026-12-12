import { describe, expect, it } from 'vitest';
import { niceMax, topRoundedBar } from './charts.ts';

describe('niceMax', () => {
	it('picks clean round ceilings across scales', () => {
		expect(niceMax(0.4)).toBe(1);
		expect(niceMax(0.4, 0.1)).toBe(0.4);
		expect(niceMax(1.5, 0.1)).toBe(1.5);
		expect(niceMax(8.88)).toBe(10);
		expect(niceMax(220)).toBe(250);
		expect(niceMax(500)).toBe(500);
		expect(niceMax(1050)).toBe(1200);
	});
});

describe('topRoundedBar', () => {
	it('clamps radius to bar dimensions and returns empty for zero height', () => {
		expect(topRoundedBar(0, 10, 8, 0)).toBe('');
		expect(topRoundedBar(10, 20, 4, 1, 2.5)).toContain('Q10 20 11 20');
	});
});
