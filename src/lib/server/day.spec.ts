import { describe, expect, it } from 'vitest';
import { lastWholeDay } from './day.ts';

const at = (iso: string) => Date.parse(iso) / 1000;

describe('lastWholeDay', () => {
	it('counts a day whole from its last half hour, not its last hour', () => {
		const range = (last: string) =>
			new Map([['electricity' as const, { first: at('2026-01-01T00:00:00Z'), last: at(last) }]]);
		expect(lastWholeDay(range('2026-01-15T23:00:00Z'), 'electricity')).toEqual({
			last: '2026-01-15',
			lastWhole: '2026-01-14',
			whole: false
		});
		expect(lastWholeDay(range('2026-01-15T23:30:00Z'), 'electricity')!.whole).toBe(true);
		// In BST, 23:30 is 22:30 UTC.
		expect(lastWholeDay(range('2026-07-15T22:30:00Z'), 'electricity')!.whole).toBe(true);
	});
});
