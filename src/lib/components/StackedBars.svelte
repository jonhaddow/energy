<script lang="ts" module>
	/** A bar: electricity with gas on top (either may be missing), a line for a year before. */
	export type Bar = {
		key: string;
		/** Under the bar; none for most bars when there are many. */
		label?: string;
		electricity: number | null;
		gas: number | null;
		/** A year before, as a line across the bar. */
		lastYear?: number | null;
		/** Not whole yet: drawn paler. */
		partial?: boolean;
		/** Readings missing: a dot above the bar. */
		missing?: boolean;
		/** The bar taps through to this. */
		href?: string;
		/** For screen readers. */
		name: string;
	};
</script>

<script lang="ts">
	import { niceMax, topRoundedBar } from '#lib/charts.ts';

	/** Oldest first; bars without an `href` are buttons for `onselect`; `selected` dims other bars. */
	let {
		bars,
		label,
		selected,
		onselect,
		formatTick,
		reference
	}: {
		bars: Bar[];
		label: string;
		selected?: string;
		onselect?: (key: string) => void;
		formatTick?: (value: number) => string;
		reference?: number | null;
	} = $props();

	const W = 340;
	const H = 128;
	const TOP = 16;
	const MAX_BAR = 32;

	const step = $derived(W / Math.max(1, bars.length));
	const gap = $derived(Math.max(1.5, step * 0.22));
	const barW = $derived(Math.min(MAX_BAR, Math.max(2, step - gap)));
	const rawMax = $derived(
		Math.max(
			1,
			reference ?? 0,
			...bars.map((b) => Math.max((b.electricity ?? 0) + (b.gas ?? 0), b.lastYear ?? 0))
		)
	);
	const max = $derived(formatTick ? niceMax(rawMax) : rawMax);
	const h = (v: number) => (v / max) * (H - TOP);
	const yOf = (v: number) => H - h(v);
	const radius = $derived(Math.min(2.5, barW / 2));
</script>

<svg viewBox="0 0 {W} {H + 20}" role="img" aria-label={label}>
	{#if formatTick}
		{#each [max / 2, max] as tick (tick)}
			{@const ty = yOf(tick)}
			<line class="guide" x1="0" x2={W} y1={ty} y2={ty} />
		{/each}
	{/if}
	<line class="grid" x1="0" x2={W} y1={H} y2={H} />
	{#each bars as b, i (b.key)}
		{@const x = i * step}
		{@const bx = x + (step - barW) / 2}
		{@const e = h(b.electricity ?? 0)}
		{@const g = h(b.gas ?? 0)}
		{@const isSelected = selected === b.key}
		{@const dimmed = selected !== undefined && !isSelected}
		{#snippet body()}
			<!-- The whole column taps, not just the bar. -->
			<rect class="hit" {x} y="0" width={step} height={H} />
			<g class="stack" class:partial={b.partial} class:dim={dimmed} class:chosen={isSelected}>
				{#if e && g}
					<rect class="el" x={bx} y={H - e} width={barW} height={e} />
					<path class="gas" d={topRoundedBar(bx, H - e - g, barW, g, radius)} />
				{:else if e}
					<path class="el" d={topRoundedBar(bx, H - e, barW, e, radius)} />
				{:else if g}
					<path class="gas" d={topRoundedBar(bx, H - g, barW, g, radius)} />
				{/if}
			</g>
			{#if b.lastYear}
				<line
					class="last"
					class:dim={dimmed}
					x1={Math.max(0, bx - 2)}
					x2={Math.min(W, bx + barW + 2)}
					y1={yOf(b.lastYear)}
					y2={yOf(b.lastYear)}
				/>
			{/if}
			{#if b.missing}
				<circle class="missing" cx={x + step / 2} cy={Math.max(4, H - e - g - 6)} r="2.5" />
			{/if}
		{/snippet}
		{#if b.href}
			<a href={b.href} aria-label={b.name}>{@render body()}</a>
		{:else}
			<g
				role="button"
				tabindex="0"
				aria-label={b.name}
				aria-pressed={isSelected}
				onclick={() => onselect?.(b.key)}
				onkeydown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && onselect?.(b.key)}
			>
				{@render body()}
			</g>
		{/if}
		{#if b.label}
			<text x={x + step / 2} y={H + 16} text-anchor="middle" class:on={isSelected}>
				{b.label}
			</text>
		{/if}
	{/each}
	{#if reference != null && reference > 0 && reference <= max}
		<line class="ref" x1="0" x2={W} y1={yOf(reference)} y2={yOf(reference)} />
	{/if}
	{#if formatTick}
		{#each [max / 2, max] as tick (tick)}
			<text class="tick" aria-hidden="true" x="0" y={yOf(tick) - 3}>{formatTick(tick)}</text>
		{/each}
	{/if}
</svg>

<style>
	svg {
		width: 100%;
		display: block;
		overflow: visible;
	}
	[role='button'] {
		cursor: pointer;
		outline: none;
	}
	.grid {
		stroke: var(--line);
	}
	.guide {
		stroke: var(--line);
		stroke-dasharray: 2 3;
	}
	.ref {
		stroke: var(--muted);
		stroke-width: 1.25;
		stroke-dasharray: 3 3;
		pointer-events: none;
	}
	.tick {
		font-size: 10px;
		font-weight: 500;
		fill: var(--muted);
		paint-order: stroke;
		stroke: var(--card);
		stroke-width: 3px;
		stroke-linejoin: round;
		pointer-events: none;
	}
	.hit {
		fill: transparent;
	}
	.stack,
	.last {
		transition: opacity 0.15s ease-out;
	}
	.el {
		fill: var(--accent);
	}
	.gas {
		fill: var(--gas);
	}
	.partial {
		opacity: 0.55;
	}
	.partial.chosen {
		opacity: 0.82;
	}
	.dim {
		opacity: 0.35;
	}
	.partial.dim {
		opacity: 0.25;
	}
	.missing {
		fill: var(--over);
	}
	.last {
		stroke: var(--ink);
		stroke-width: 2;
		stroke-linecap: round;
	}
	text {
		font-size: 11px;
		fill: var(--muted);
	}
	text.on {
		fill: var(--ink);
		font-weight: 700;
	}
	@media (prefers-reduced-motion: reduce) {
		.stack,
		.last {
			transition: none;
		}
	}
</style>
