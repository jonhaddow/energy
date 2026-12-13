import { onDestroy } from 'svelte';

/** Transient status message that auto-clears and cleans up on unmount. */
export function createToast(ms = 2600) {
	let message = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));
	return {
		get message() {
			return message;
		},
		show(text: string) {
			clearTimeout(timer);
			message = text;
			timer = setTimeout(() => (message = null), ms);
		}
	};
}

/** Two-tap confirmation state that auto-resets and cleans up on unmount. */
export function createConfirm<K>(ms = 4000) {
	let key = $state<K | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));
	return {
		is: (k: K) => key === k,
		arm(k: K) {
			clearTimeout(timer);
			key = k;
			timer = setTimeout(() => (key = null), ms);
		},
		clear() {
			clearTimeout(timer);
			key = null;
		}
	};
}
