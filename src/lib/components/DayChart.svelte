<script lang="ts">
	import { niceMax, topRoundedBar } from '#lib/charts.ts';
	import { formatSmallKwh } from '#lib/format.ts';

	/** kWh in each hour (0–23); `typical` drawn as a line behind; `upTo`: the last hour with readings. */
	let { hours, typical, upTo }: { hours: number[]; typical: number[] | null; upTo: number | null } =
		$props();

	const W = 340;
	const H = 152;
	const TOP = 16;
	const PAD = 4;
	const step = (W - 2 * PAD) / 24;
	const shown = $derived(hours.slice(0, (upTo ?? 23) + 1));
	const rawMax = $derived(Math.max(0.1, ...shown, ...(typical ?? [])));
	const max = $derived(niceMax(rawMax, 0.1));
	const y = (v: number) => H - (v / max) * (H - TOP);
	/** The typical day as steps, one flat run per hour. */
	const typicalPath = $derived(
		typical
			?.map((v, h) => `${h ? 'L' : 'M'}${PAD + h * step} ${y(v)}H${PAD + (h + 1) * step}`)
			.join('')
	);

	/** The busiest hour, until another's picked. Resets when switching day/fuel. */
	const peak = $derived(shown.indexOf(Math.max(...shown)));
	let picked = $state<number | null>(null);
	$effect(() => {
		void hours;
		picked = null;
	});
	const hour = $derived(picked ?? peak);
	const label = (h: number) => `${String(h).padStart(2, '0')}:00`;

	function pick(e: PointerEvent) {
		const box = (e.currentTarget as SVGElement).getBoundingClientRect();
		const at = ((e.clientX - box.left) / box.width) * W;
		picked = Math.max(0, Math.min(shown.length - 1, Math.floor((at - PAD) / step)));
	}
</script>

<figure>
	<figcaption>
		<span class="muted">{label(hour)}–{label((hour + 1) % 24)}</span>
		<strong>{formatSmallKwh(hours[hour])}</strong>
		{#if typical}<span class="muted">typical {formatSmallKwh(typical[hour])}</span>{/if}
	</figcaption>
	<svg
		viewBox="0 0 {W} {H + 20}"
		role="img"
		aria-label="Use each hour"
		onpointermove={pick}
		onpointerdown={pick}
		onpointerleave={(e) => {
			if (e.pointerType === 'mouse') picked = null;
		}}
	>
		{#each [max / 2, max] as tick (tick)}
			<line class="guide" x1="0" x2={W} y1={y(tick)} y2={y(tick)} />
		{/each}
		<line class="grid" x1="0" x2={W} y1={H} y2={H} />
		<rect class="focus-band" x={PAD + hour * step} y={TOP} width={step} height={H - TOP} rx="2" />
		{#each shown as v, h (h)}
			{#if v > 0}
				<path
					class="bar"
					class:on={h === hour}
					d={topRoundedBar(PAD + h * step + 1.5, y(v), step - 3, H - y(v), 2)}
				/>
			{/if}
		{/each}
		{#if typicalPath}<path class="typical" d={typicalPath} />{/if}
		{#each [0, 6, 12, 18] as h (h)}
			<text x={PAD + h * step} y={H + 16}>{label(h)}</text>
		{/each}
		<text x={W - PAD} y={H + 16} text-anchor="end">24:00</text>
		{#each [max / 2, max] as tick (tick)}
			<text class="tick" aria-hidden="true" x="0" y={y(tick) - 3}>{formatSmallKwh(tick)}</text>
		{/each}
	</svg>
	{#if typical}
		<p class="key muted"><span aria-hidden="true"></span> Typical day</p>
	{/if}
</figure>

<style>
	figure {
		margin: 0;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	figcaption {
		display: flex;
		gap: 10px;
		align-items: baseline;
		font-size: 14px;
		margin-bottom: 10px;
	}
	svg {
		width: 100%;
		display: block;
		touch-action: pan-y;
		overflow: visible;
	}
	.grid {
		stroke: var(--line);
	}
	.guide {
		stroke: var(--line);
		stroke-dasharray: 2 3;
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
	.focus-band {
		fill: var(--surface-subtle);
		opacity: 0.7;
		pointer-events: none;
	}
	.bar {
		fill: color-mix(in srgb, var(--accent) 52%, transparent);
		transition: fill 0.1s ease-out;
	}
	.bar.on {
		fill: var(--accent);
	}
	.typical {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1.5;
		stroke-dasharray: 3 3;
		pointer-events: none;
	}
	text {
		font-size: 11px;
		fill: var(--muted);
	}
	.key {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 8px;
		font-size: 13px;
	}
	.key span {
		width: 14px;
		border-top: 1.5px dashed var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
