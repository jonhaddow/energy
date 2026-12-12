<script lang="ts">
	import type { PageProps } from './$types';
	import DayChart from '#lib/components/DayChart.svelte';
	import DaysChart from '#lib/components/DaysChart.svelte';
	import { addDays, formatDay } from '#lib/dates.ts';
	import { formatHalfHours, formatPence, formatPercent, formatSmallKwh } from '#lib/format.ts';

	let { data }: PageProps = $props();

	const href = (fuel: string, day?: string) =>
		'/now?' + new URLSearchParams({ ...(fuel === 'gas' && { fuel }), ...(day && { day }) });
	const fuels = [
		{ value: 'electricity', label: 'Electricity' },
		{ value: 'gas', label: 'Gas' }
	];
	const weekday = (day: string) => formatDay(day).slice(0, 3);
	/** "↓ 6% less" or "↑ 12% more", whether it's less, and whether it rounds to 0%. */
	const change = (value: number, typical: number) => {
		const c = value / typical - 1;
		return {
			less: c < 0,
			same: Math.abs(c) < 0.005,
			text: `${c < 0 ? '↓' : '↑'} ${formatPercent(c)} ${c < 0 ? 'less' : 'more'}`
		};
	};
	const dayName = (day: string, today: string) =>
		day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : formatDay(day);
</script>

<svelte:head>
	<title>Now · Energy</title>
</svelte:head>

<main class="page">
	<header>
		<h1><a class="back" href="/" aria-label="Home">‹</a>Day by day</h1>
		<nav class="segments" aria-label="Fuel">
			{#each fuels as f (f.value)}
				<a href={href(f.value)} aria-current={data.fuel === f.value ? 'page' : undefined}>
					{f.label}
				</a>
			{/each}
		</nav>
	</header>

	{#if !data.use}
		<p class="card empty muted">No readings yet. They’ll appear after a sync with Bright.</p>
	{:else}
		{@const u = data.use}
		<nav class="days" aria-label="Day">
			{#if u.before}<a href={href(data.fuel, u.before)} aria-label="Day before">‹</a>{:else}<span
				></span>{/if}
			<h1>{dayName(u.day, u.today)}</h1>
			{#if u.after}<a href={href(data.fuel, u.after)} aria-label="Day after">›</a>{:else}<span
				></span>{/if}
		</nav>

		<section class="card headline">
			<p class="big">{formatSmallKwh(u.kwh)}</p>
			{#if u.upTo !== null}
				<p class="muted">So far: readings up to {String(u.upTo + 1).padStart(2, '0')}:00</p>
			{:else if u.typicalKwh}
				{@const c = change(u.kwh, u.typicalKwh)}
				{#if c.same}
					<p>About the same as a typical day</p>
				{:else}
					<p class={c.less ? 'good' : 'over'}>
						{c.text} than a typical day
						<span class="muted">({formatSmallKwh(u.typicalKwh)})</span>
					</p>
				{/if}
			{/if}
			{#if u.pence !== null}
				<p class="muted small">
					{formatPence(u.pence)}, with the {formatPence(u.standingPence!)} standing charge
				</p>
			{/if}
			{#if u.missing > 0}
				<p class="small over">
					Bright is missing {formatHalfHours(u.missing)} of readings, so this is low.
				</p>
			{/if}
		</section>

		<section class="card chart">
			<h2>Hour by hour</h2>
			<DayChart hours={u.hours} typical={u.typical} upTo={u.upTo} />
			{#if u.typical}
				<p class="muted small">
					Typical: the average of the {u.typicalDays} whole days in the four weeks before.
				</p>
			{/if}
		</section>

		{@const w = data.week}
		<section class="card week">
			<h2>This week</h2>
			<p class="muted">{w.from === w.to ? weekday(w.to) : `${weekday(w.from)}–${weekday(w.to)}`}</p>
			<p class="mid">
				{formatSmallKwh(w.kwh)}{#if w.pence !== null}<span class="muted">
						{` · ${formatPence(w.pence)}`}
					</span>{/if}
			</p>
			{#if w.typical}
				{@const c = change(w.kwh, w.typical.kwh)}
				<p class={c.less ? 'good' : 'over'}>
					{c.text} than a typical week so far
					<span class="muted">
						({formatSmallKwh(w.typical.kwh)}{#if w.typical.pence !== null}, {formatPence(
								w.typical.pence
							)}{/if})
					</span>
				</p>
				<p class="muted small">Typical: the same days in the {w.weeks} weeks before.</p>
			{/if}
		</section>

		<section class="card chart">
			<h2>Last 30 days</h2>
			<DaysChart
				days={data.bars}
				marks={data.unusual?.marks ?? null}
				usual={data.unusual?.median ?? null}
				selected={u.day}
				href={(d: string) => href(data.fuel, d)}
			/>
			{#if data.unusual?.median}
				<p class="key muted">
					<span class="usual-key" aria-hidden="true"></span> Usual day ({formatSmallKwh(
						data.unusual.median
					)})
				</p>
			{/if}
			{#if data.unusual?.marks.size}
				<p class="muted small">
					<span class="dot high" aria-hidden="true"></span> Unusually high,
					<span class="dot low" aria-hidden="true"></span> unusually low: over 1.5× or under half
					the usual day ({formatSmallKwh(data.unusual.median)})
				</p>
			{/if}
			<p class="muted small">Tap a day to see it hour by hour.</p>
		</section>
	{/if}
</main>

<style>
	header {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.card {
		padding: 18px;
	}
	.empty {
		text-align: center;
	}
	.days {
		display: grid;
		grid-template-columns: 48px 1fr 48px;
		align-items: center;
		text-align: center;
	}
	.days a {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		border-radius: var(--radius-sm);
		font-size: 24px;
		text-decoration: none;
		color: var(--muted);
		transition:
			background-color 0.12s ease-out,
			transform 0.12s ease-out;
	}
	.days a:active {
		background: var(--surface-subtle);
		transform: scale(0.92);
	}
	@media (prefers-reduced-motion: reduce) {
		.days a:active {
			transform: none;
		}
	}
	.headline {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.big {
		font-size: 52px;
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.03em;
		color: var(--accent);
	}
	.good {
		color: var(--good);
		font-weight: 600;
	}
	.over {
		font-weight: 600;
	}
	.chart {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.small {
		font-size: 13px;
	}
	.week {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.mid {
		font-size: 28px;
		font-weight: 600;
		letter-spacing: -0.02em;
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-left: 4px;
	}
	.dot.high {
		background: var(--over);
	}
	.dot.low {
		background: var(--good);
	}
	.key {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
	}
	.usual-key {
		width: 14px;
		border-top: 1.5px dashed var(--muted);
	}
</style>
