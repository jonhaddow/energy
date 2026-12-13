<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';
	import DayChart from '#lib/components/DayChart.svelte';
	import DaysChart from '#lib/components/DaysChart.svelte';
	import { addDays, formatDay } from '#lib/dates.ts';
	import { formatHalfHours, formatPence, formatPercent, formatSmallKwh } from '#lib/format.ts';

	let { data }: PageProps = $props();

	const href = (fuel: string, day?: string) => {
		const params = new URLSearchParams({ ...(fuel === 'gas' && { fuel }), ...(day && { day }) });
		const q = params.toString();
		return q ? `/now?${q}` : '/now';
	};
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

	// Horizontal swipe on the day header or headline card steps between days.
	let touchStart: { id: number; x: number; y: number } | null = null;
	function onTouchStart(e: TouchEvent) {
		if (e.touches.length !== 1) {
			touchStart = null;
			return;
		}
		const t = e.touches[0];
		touchStart = { id: t.identifier, x: t.clientX, y: t.clientY };
	}
	function onTouchEnd(e: TouchEvent) {
		const start = touchStart;
		touchStart = null;
		if (!start || e.touches.length > 0) return;
		const t = Array.from(e.changedTouches).find((c) => c.identifier === start.id);
		const u = data.use;
		if (!t || !u) return;
		const dx = t.clientX - start.x;
		const dy = t.clientY - start.y;
		if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		const target = dx > 0 ? u.before : u.after;
		if (target) void goto(href(data.fuel, target));
	}
	function onTouchCancel() {
		touchStart = null;
	}
</script>

<svelte:head>
	<title>Now · Energy</title>
</svelte:head>

<main class="page wide" class:gas={data.fuel === 'gas'}>
	<header>
		<div class="top-row">
			<h1>
				<a class="back" href="/" aria-label="Home">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
				</a>Day by day
			</h1>
			{#if data.use && data.use.day < data.use.lastWhole}
				<a class="latest-pill tap" href={href(data.fuel)}>Latest ›</a>
			{/if}
		</div>
		<nav class="segments" aria-label="Fuel">
			{#each fuels as f (f.value)}
				<a
					href={href(f.value, data.use?.day)}
					aria-current={data.fuel === f.value ? 'page' : undefined}
				>
					{f.label}
				</a>
			{/each}
		</nav>
	</header>

	{#if !data.use}
		<p class="card empty muted">No readings yet. They’ll appear after a sync with Bright.</p>
	{:else}
		{@const u = data.use}
		<nav
			class="days"
			aria-label="Day"
			ontouchstart={onTouchStart}
			ontouchend={onTouchEnd}
			ontouchcancel={onTouchCancel}
		>
			{#if u.before}<a href={href(data.fuel, u.before)} aria-label="Day before">‹</a>{:else}<span
				></span>{/if}
			<h2 class="day-title">{dayName(u.day, u.today)}</h2>
			{#if u.after}<a href={href(data.fuel, u.after)} aria-label="Day after">›</a>{:else}<span
				></span>{/if}
		</nav>

		<section
			class="card headline"
			ontouchstart={onTouchStart}
			ontouchend={onTouchEnd}
			ontouchcancel={onTouchCancel}
		>
			<div class="headline-top">
				<p class="big">{formatSmallKwh(u.kwh)}</p>
				{#if u.pence !== null}
					<p class="cost">{formatPence(u.pence)}</p>
				{/if}
			</div>
			{#if u.upTo !== null}
				<p class="muted">So far: readings up to {String(u.upTo + 1).padStart(2, '0')}:00</p>
			{:else if u.typicalKwh}
				{@const c = change(u.kwh, u.typicalKwh)}
				{#if c.same}
					<p class="delta-line">
						<span class="pill neutral">About the same as a typical day</span>
					</p>
				{:else}
					<p class="delta-line">
						<span class="pill {c.less ? 'good' : 'over'}">{c.text}</span>
						<span class="muted">than a typical day ({formatSmallKwh(u.typicalKwh)})</span>
					</p>
				{/if}
			{/if}
			{#if u.standingPence !== null}
				<p class="muted small">Includes {formatPence(u.standingPence)} standing charge</p>
			{/if}
			{#if u.missing > 0}
				<p class="small over">
					Bright is missing {formatHalfHours(u.missing)} of readings, so this is low.
				</p>
			{/if}
		</section>

		<section class="card chart hourly">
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
			<div class="week-head">
				<h2>This week</h2>
				<span class="muted small">
					{w.from === w.to ? weekday(w.to) : `${weekday(w.from)}–${weekday(w.to)}`}
				</span>
			</div>
			<p class="mid">
				{formatSmallKwh(w.kwh)}{#if w.pence !== null}<span class="muted">
						{` · ${formatPence(w.pence)}`}
					</span>{/if}
			</p>
			{#if w.typical}
				{@const c = change(w.kwh, w.typical.kwh)}
				{#if c.same}
					<p class="delta-line">
						<span class="pill neutral">About the same as a typical week so far</span>
						<span class="muted small">
							({formatSmallKwh(w.typical.kwh)}{#if w.typical.pence !== null}, {formatPence(
									w.typical.pence
								)}{/if})
						</span>
					</p>
				{:else}
					<p class="delta-line">
						<span class="pill {c.less ? 'good' : 'over'}">{c.text}</span>
						<span class="muted">
							than a typical week so far ({formatSmallKwh(
								w.typical.kwh
							)}{#if w.typical.pence !== null},
								{formatPence(w.typical.pence)}{/if})
						</span>
					</p>
				{/if}
				<p class="muted small">Typical: the same days in the {w.weeks} weeks before.</p>
			{/if}
		</section>

		<section class="card chart thirty">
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
	main.gas {
		--accent: var(--gas);
		--on-accent: light-dark(#ffffff, #0a1622);
	}
	header {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.top-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		min-height: 36px;
	}
	.latest-pill {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
		padding: 0 11px;
		border-radius: var(--radius-pill);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		font-size: 13px;
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
	}
	.card {
		padding: 18px;
	}
	.empty {
		text-align: center;
	}
	.days {
		display: grid;
		grid-template-columns: 44px 1fr 44px;
		align-items: center;
		text-align: center;
		touch-action: pan-y;
	}
	.day-title {
		font-size: 19px;
		font-weight: 700;
		text-transform: none;
		letter-spacing: -0.02em;
		color: var(--ink);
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
		gap: 8px;
		touch-action: pan-y;
	}
	.headline-top {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 4px 12px;
	}
	.big {
		font-size: 46px;
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: -0.04em;
		color: var(--accent);
		white-space: nowrap;
	}
	.cost {
		font-size: 24px;
		font-weight: 700;
		letter-spacing: -0.02em;
		color: var(--ink);
		white-space: nowrap;
	}
	.delta-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 8px;
		font-size: 14px;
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
		gap: 6px;
	}
	.week-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.mid {
		font-size: 28px;
		font-weight: 700;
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
	@media (min-width: 960px) {
		main.wide {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: start;
		}
		main.wide > header {
			grid-column: 1 / -1;
			flex-direction: row;
			justify-content: space-between;
			align-items: center;
		}
		main.wide > header .segments {
			width: 280px;
		}
		main.wide > .days,
		main.wide > .empty,
		main.wide > .thirty {
			grid-column: 1 / -1;
		}
		main.wide > .headline {
			grid-column: 1;
			grid-row: 3;
		}
		main.wide > .week {
			grid-column: 1;
			grid-row: 4;
		}
		main.wide > .hourly {
			grid-column: 2;
			grid-row: 3 / span 2;
		}
	}
</style>
