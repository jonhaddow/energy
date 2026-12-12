<script lang="ts">
	import { niceMax, topRoundedBar } from '#lib/charts.ts';
	import { formatDay } from '#lib/dates.ts';
	import { formatSmallKwh } from '#lib/format.ts';
	import type { DayTotal } from '#lib/days.ts';

	/** Oldest first; `marks`: unusual days; `usual`: median day line; `selected`: the day shown above. */
	let {
		days,
		marks,
		usual,
		selected,
		href
	}: {
		days: DayTotal[];
		marks: Map<string, 'high' | 'low'> | null;
		usual?: number | null;
		selected: string;
		href: (day: string) => string;
	} = $props();

	const W = 340;
	const H = 128;
	const TOP = 16;
	const step = $derived(W / Math.max(1, days.length));
	const rawMax = $derived(Math.max(0.2, usual ?? 0, ...days.map((d) => d.kwh)));
	const max = $derived(niceMax(rawMax, 0.2));
	const y = (v: number) => H - (v / max) * (H - TOP);
</script>

<svg viewBox="0 0 {W} {H + 20}" role="img" aria-label="Use each day">
	{#each [max / 2, max] as tick (tick)}
		<line class="guide" x1="0" x2={W} y1={y(tick)} y2={y(tick)} />
	{/each}
	<line class="grid" x1="0" x2={W} y1={H} y2={H} />
	{#each days as d, i (d.day)}
		{@const mark = marks?.get(d.day)}
		<a href={href(d.day)} aria-label={formatDay(d.day)}>
			<!-- The whole column taps, not just the bar. -->
			<rect class="hit" x={i * step} y="0" width={step} height={H} />
			{#if d.kwh > 0}
				<path
					class="bar"
					class:on={d.day === selected}
					d={topRoundedBar(i * step + 1.5, y(d.kwh), step - 3, H - y(d.kwh), 2)}
				/>
			{/if}
			{#if mark}
				<circle class={mark} cx={i * step + step / 2} cy={Math.max(4, y(d.kwh) - 6)} r="3" />
			{/if}
		</a>
		<!-- A label every week back from the newest day. -->
		{#if (days.length - 1 - i) % 7 === 0}
			<text x={i * step + step / 2} y={H + 16} text-anchor="middle">
				{formatDay(d.day).slice(4)}
			</text>
		{/if}
	{/each}
	{#if usual != null && usual > 0 && usual <= max}
		<line class="usual" x1="0" x2={W} y1={y(usual)} y2={y(usual)} />
	{/if}
	{#each [max / 2, max] as tick (tick)}
		<text class="tick" aria-hidden="true" x="0" y={y(tick) - 3}>{formatSmallKwh(tick)}</text>
	{/each}
</svg>

<style>
	svg {
		width: 100%;
		display: block;
		overflow: visible;
	}
	.grid {
		stroke: var(--line);
	}
	.guide {
		stroke: var(--line);
		stroke-dasharray: 2 3;
	}
	.usual {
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
	.bar {
		fill: color-mix(in srgb, var(--accent) 52%, transparent);
		transition: fill 0.12s ease-out;
	}
	.bar.on {
		fill: var(--accent);
	}
	.high {
		fill: var(--over);
	}
	.low {
		fill: var(--good);
	}
	text {
		font-size: 11px;
		fill: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
