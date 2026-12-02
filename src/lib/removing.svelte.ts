import type { SubmitFunction } from '$app/forms';
import { SvelteSet } from 'svelte/reactivity';

/**
 * Rows removed on the tap: hidden straight away, and back (with the reason) if
 * the server says no. `use:enhance={removed.submit(key)}`, and leave out rows
 * that `removed.has(key)`.
 */
export function removing() {
	const gone = new SvelteSet<string>();
	return {
		has: (key: string) => gone.has(key),
		submit:
			(key: string): SubmitFunction =>
			({ cancel }) => {
				if (gone.has(key)) return cancel();
				gone.add(key);
				return async ({ update }) => {
					try {
						await update();
					} finally {
						gone.delete(key);
					}
				};
			}
	};
}
