<script lang="ts">
	import type { LayoutProps } from './$types';
	import { beforeNavigate, invalidateAll, onNavigate } from '$app/navigation';
	import { navigating, updated, page } from '$app/state';
	// Served with the app (not Google Fonts): no extra connections before text shows.
	import '@fontsource-variable/space-grotesk';
	import font from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url';
	import './app.css';

	let { data, children }: LayoutProps = $props();

	// A new version was deployed: load it fully on the next tap.
	beforeNavigate(({ willUnload, to }) => {
		if (updated.current && !willUnload && to?.url) location.href = to.url.href;
	});

	// Coming back to the app from the background: check for a new deploy and reload
	// the page's data in parallel so fresh numbers don't wait on the version check.
	function onVisible() {
		if (document.visibilityState !== 'visible') return;
		if (data.user) void invalidateAll().catch(() => {});
		void updated
			.check()
			.then((changed) => {
				if (changed) location.reload();
			})
			.catch(() => {});
	}

	// A tapped link or Back: if the next page (or day, or fuel) takes over 100ms, this one
	// dims meanwhile. Not a skeleton: the window scrolls here, and SvelteKit records
	// its position after the load, which a shorter skeleton would spoil for Back.
	let loading = $state(false);
	$effect(() => {
		if (!navigating.to || (navigating.type !== 'link' && navigating.type !== 'popstate')) return;
		const timer = setTimeout(() => (loading = true), 100);
		return () => {
			clearTimeout(timer);
			loading = false;
		};
	});

	// Pages crossfade into each other (app.css), where the browser can; not a change
	// of fuel or month on the same page.
	onNavigate((navigation) => {
		if (!document.startViewTransition || navigation.to?.url.pathname === page.url.pathname) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<link rel="preload" href={font} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

<svelte:document onvisibilitychange={onVisible} />

<div class="pages" class:loading aria-busy={loading}>{@render children()}</div>

<style>
	.pages {
		display: contents;
	}
	.loading > :global(*) {
		opacity: 0.5;
		transition: opacity 0.15s;
	}
</style>
