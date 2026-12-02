import type { SubmitFunction } from '$app/forms';
import { SvelteSet } from 'svelte/reactivity';

/**
 * Rows removed on the tap: hidden straight away, and back if the server says no.
 * `use:enhance={removed.submit(key)}`, and leave out rows that `removed.has(key)`.
 */
export function removing<K>() {
	const removed = new SvelteSet<K>() as SvelteSet<K> & { submit: (key: K) => SubmitFunction };
	removed.submit = (key) => () => {
		removed.add(key);
		return async ({ update }) => {
			try {
				await update();
			} finally {
				removed.delete(key);
			}
		};
	};
	return removed;
}
