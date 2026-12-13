<script lang="ts">
	import type { PageProps } from './$types';
	import StackedBars from '#lib/components/StackedBars.svelte';
	import { MONTHS, daysInMonth, formatDay } from '#lib/dates.ts';
	import { formatHalfHours, formatPence, formatPounds, formatPercent } from '#lib/format.ts';
	import { verdict, type Use } from '#lib/home.ts';
	import { FUELS, byFuel, type ByFuel } from '#lib/fuels.ts';

	let { data }: PageProps = $props();

	const names = { electricity: 'Electricity', gas: 'Gas' };
	const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
	const longMonth = (month: string) => monthName.format(new Date(`${month}-15T12:00:00Z`));
	const shortMonth = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1];
	const sum = (xs: (number | null)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);

	/** "↓ £9 less" / "↑ 12% more", and whether that's good. */
	const change = (now: number, before: number, as: 'gbp' | 'percent') => {
		const less = now < before;
		const amount =
			as === 'gbp' ? formatPounds(Math.abs(now - before)) : formatPercent(now / before - 1);
		return { less, text: `${less ? '↓' : '↑'} ${amount} ${less ? 'less' : 'more'}` };
	};

	const h = $derived(data.home);

	// This month so far, for the fuels with readings, against the same fuels a year before.
	const top = $derived.by(() => {
		if (!h) return null;
		const shown = FUELS.filter((f) => h.fuels[f].now?.pence != null);
		if (!shown.length) return null;
		const now = sum(shown.map((f) => h.fuels[f].now!.pence));
		const comparable = shown.length > 0 && shown.every((f) => h.fuels[f].before?.pence != null);
		const before = comparable ? sum(shown.map((f) => h.fuels[f].before!.pence)) : null;
		const totalDays = daysInMonth(h.month);
		const upTo = Number(h.upTo.slice(8));
		const whole = upTo === totalDays;
		const days = `${whole ? '' : upTo === 1 ? '1 ' : `1–${upTo} `}${shortMonth(h.month)}`;
		const dailyPence = h.days > 0 ? now / h.days : null;
		const elecPence = h.fuels.electricity.now?.pence ?? 0;
		const gasPence = h.fuels.gas.now?.pence ?? 0;
		const elecShare = now > 0 && elecPence > 0 && gasPence > 0 ? (elecPence / now) * 100 : null;
		return { now, before, whole, upTo, totalDays, days, dailyPence, elecShare };
	});

	const fuelChange = (u: { now: Use | null; before: Use | null }) =>
		u.now?.pence != null && u.before?.pence ? change(u.now.pence, u.before.pence, 'percent') : null;

	// The months chart: tap a month to see it; the newest whole one to start with.
	let picked = $state<string>();
	const months = $derived(h?.year.filter((m) => m.electricity !== null || m.gas !== null) ?? []);
	const month = $derived(
		months.find((m) => m.month === picked) ?? months.findLast((m) => !m.partial) ?? months.at(-1)
	);

	// Always on, month by month: the newest to start with.
	let pickedOn = $state<string>();
	const onMonths = $derived(h?.alwaysOn.filter((m) => m.watts !== null) ?? []);
	const on = $derived(onMonths.find((m) => m.month === pickedOn) ?? onMonths.at(-1));
	const watts = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
	const formatCostTick = (p: number) => (p % 100 === 0 ? formatPounds(p) : formatPence(p));

	const fuelEntries = (fuels: ByFuel<number | null>) =>
		FUELS.filter((f) => fuels[f] !== null).map((f) => ({ fuel: f, pence: fuels[f]! }));

	const verdictTone = (v: ReturnType<typeof verdict>) =>
		v === 'less than usual' ? 'good' : v === 'more than usual' ? 'over' : 'neutral';
</script>

<svelte:head>
	<title>Energy</title>
</svelte:head>

<main class="page wide">
	<header>
		<h1>Energy</h1>
		<div class="header-actions">
			<a class="header-pill tap" href="/quotes">
				<!-- Lucide's tag icon. -->
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path
						d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"
					/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
				</svg>
				Quotes
			</a>
			<a class="icon-btn tap" href="/settings" aria-label="Settings">
				<!-- Lucide's settings cog. -->
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path
						d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
					/><circle cx="12" cy="12" r="3" />
				</svg>
			</a>
		</div>
	</header>

	{#if !h}
		<p class="card empty muted">
			No readings yet. They’ll appear after the first sync with Bright.
		</p>
	{:else}
		{#if top}
			<section class="card month">
				<div class="card-top">
					<h2>{longMonth(h.month)}{top.whole ? '' : ' so far'}</h2>
					{#if top.dailyPence !== null}
						<span class="meta muted">
							{top.whole ? '' : `Day ${top.upTo}/${top.totalDays} · `}{formatPence(
								top.dailyPence
							)}/day
						</span>
					{/if}
				</div>
				<p class="big">{formatPounds(top.now)}</p>
				{#if top.before !== null}
					{@const c = change(top.now, top.before, 'gbp')}
					<p class="delta-line">
						<span class="pill {c.less ? 'good' : 'over'}">{c.text}</span>
						<span class="muted">than {top.days} last year</span>
					</p>
				{/if}
				{#if top.elecShare !== null}
					<div class="split-bar" aria-hidden="true">
						<span class="split-el" style="width: {top.elecShare}%"></span>
						<span class="split-gas" style="width: {100 - top.elecShare}%"></span>
					</div>
				{/if}
				<div class="fuels">
					{#each FUELS as f (f)}
						{@const u = h.fuels[f]}
						{@const c = fuelChange(u)}
						<a class="fuel tap" href={f === 'gas' ? '/now?fuel=gas' : '/now'}>
							<span class="fuel-head">
								<span><span class="key {f}"></span>{names[f]}</span>
								<span class="chev" aria-hidden="true">›</span>
							</span>
							{#if u.now?.pence != null}
								<span class="amount">{formatPounds(u.now.pence)}</span>
								{#if c}
									<span class="fuel-delta {c.less ? 'good' : 'over'}">{c.text}</span>
								{/if}
								{#if f === 'gas' && h.weather}
									{@const w = h.weather}
									<span class="weather-note {w.change < 0 ? 'note-good' : 'note-over'}">
										{formatPercent(w.colder)}
										{w.colder < 0 ? 'milder' : 'colder'}; allowing for that,
										<strong>
											{formatPercent(w.change)}
											{w.change < 0 ? 'less' : 'more'} gas
										</strong>
									</span>
								{/if}
							{:else}
								<span class="muted small">No readings</span>
							{/if}
						</a>
					{/each}
				</div>
			</section>
		{/if}

		{@const l = h.latest}
		{@const y = h.yesterday}
		{#if l || y.pence !== null}
			<div class="recent" class:pair={Boolean(l && y.pence !== null)}>
				{#if l}
					<a class="card recent-card latest tap" href="/now?day={l.day}">
						<div class="card-top">
							<h2>{l.day === data.today ? 'Today' : formatDay(l.day)} so far</h2>
							<span class="chev" aria-hidden="true">›</span>
						</div>
						<p class="mid">{formatPence(l.pence)}</p>
						<p class="muted small">readings up to {String(l.upTo).padStart(2, '0')}:00</p>
						<p class="fuel-dots">
							{#each fuelEntries(l.fuels) as entry (entry.fuel)}
								<span>
									<span class="key {entry.fuel}"></span><span class="sr-only">
										{names[entry.fuel]}
									</span>{formatPence(entry.pence)}
								</span>
							{/each}
						</p>
					</a>
				{/if}

				{#if y.pence !== null}
					{@const yFuels = fuelEntries(byFuel((f) => y.fuels[f]?.pence ?? null))}
					<a class="card recent-card yesterday tap" href="/now?day={y.day}">
						<div class="card-top">
							<h2>{formatDay(y.day)}</h2>
							<span class="chev" aria-hidden="true">›</span>
						</div>
						<p class="mid">{formatPence(y.pence)}</p>
						{#if y.usualPence}
							{@const v = verdict(y.pence, y.usualPence)}
							<div class="verdict-wrap">
								<span class="pill {verdictTone(v)}">{v}</span>
								{#if v !== 'about usual'}
									<span class="muted small">usually {formatPence(y.usualPence)}</span>
								{/if}
							</div>
						{/if}
						<p class="fuel-dots">
							{#each yFuels as entry (entry.fuel)}
								<span>
									<span class="key {entry.fuel}"></span><span class="sr-only">
										{names[entry.fuel]}
									</span>{formatPence(entry.pence)}
								</span>
							{/each}
						</p>
						{#if y.missing > 0}
							<p class="small over">
								Bright is missing {formatHalfHours(y.missing)} of readings, so this is low.
							</p>
						{/if}
					</a>
				{/if}
			</div>
		{/if}

		<section class="card days-card">
			<h2>Last 30 days</h2>
			<StackedBars
				label="Cost each day"
				formatTick={formatCostTick}
				reference={h.yesterday.usualPence}
				bars={h.bars.map((b, i) => ({
					key: b.day,
					name: `${formatDay(b.day)}${b.missing ? ', readings missing' : ''}`,
					label: (h.bars.length - 1 - i) % 7 === 0 ? formatDay(b.day).slice(4) : undefined,
					electricity: b.electricity,
					gas: b.gas,
					missing: b.missing,
					href: `/now?day=${b.day}`
				}))}
			/>
			<p class="legend">
				<span><span class="key electricity"></span>Electricity</span>
				<span><span class="key gas"></span>Gas</span>
				{#if h.yesterday.usualPence}
					<span><span class="key usual"></span>Usual</span>
				{/if}
				{#if h.bars.some((b) => b.missing)}
					<span><span class="key missing"></span>Readings missing</span>
				{/if}
				<span class="muted">Tap a day for its hours</span>
			</p>
		</section>

		{#if on}
			<section class="card always-on">
				<h2>Always on</h2>
				<div class="caption">
					<p>
						<b>{longMonth(on.month)} {on.month.slice(0, 4)}{on.partial ? ' so far' : ''}</b>
						<span class="stat">{watts.format(on.watts!)} W</span>
					</p>
					{#if on.yearPence !== null}
						<p class="muted">about {formatPounds(on.yearPence)} a year</p>
					{/if}
				</div>
				<StackedBars
					label="Always-on power each month"
					formatTick={(v: number) => `${watts.format(v)} W`}
					selected={on.month}
					onselect={(m: string) => {
						pickedOn = m;
					}}
					bars={onMonths.map((m) => ({
						key: m.month,
						name: `${longMonth(m.month)} ${m.month.slice(0, 4)}, ${watts.format(m.watts!)} W`,
						label: shortMonth(m.month).slice(0, 1),
						electricity: m.watts,
						gas: null,
						partial: m.partial
					}))}
				/>
				<p class="muted small">
					What the house draws with nothing switched on (fridge, router, things on standby): a
					month’s typical lowest half hour.
				</p>
			</section>
		{/if}

		{#if month}
			{@const monthTotal = sum([month.electricity, month.gas])}
			{@const monthRounded = Math.round(monthTotal / 100) * 100}
			{@const lastYearRounded =
				month.lastYear !== null ? Math.round(month.lastYear / 100) * 100 : null}
			{@const monthDelta =
				lastYearRounded !== null && !month.partial && monthRounded !== lastYearRounded
					? change(monthRounded, lastYearRounded, 'gbp')
					: null}
			{@const monthFuels = fuelEntries({ electricity: month.electricity, gas: month.gas })}
			<section class="card months">
				<h2>Month by month</h2>
				<div class="caption">
					<p>
						<b>
							{longMonth(month.month)}
							{month.month.slice(0, 4)}{month.partial ? ' so far' : ''}
						</b>
						<span class="stat">{formatPounds(monthTotal)}</span>
					</p>
					{#if month.lastYear !== null && !month.partial}
						<p class="month-compare">
							{#if monthDelta}
								<span class="pill {monthDelta.less ? 'good' : 'over'}">{monthDelta.text}</span>
							{/if}
							<span class="muted small">a year before {formatPounds(month.lastYear)}</span>
						</p>
					{/if}
				</div>
				{#if monthFuels.length > 1}
					<p class="month-split">
						{#each monthFuels as entry (entry.fuel)}
							<span>
								<span class="key {entry.fuel}"></span>{names[entry.fuel]}
								{formatPounds(entry.pence)}
							</span>
						{/each}
					</p>
				{/if}
				<StackedBars
					label="Cost each month, against a year before"
					formatTick={formatPounds}
					selected={month.month}
					onselect={(m: string) => {
						picked = m;
					}}
					bars={months.map((m) => ({
						key: m.month,
						name: `${longMonth(m.month)} ${m.month.slice(0, 4)}`,
						label: shortMonth(m.month).slice(0, 1),
						electricity: m.electricity,
						gas: m.gas,
						lastYear: m.lastYear,
						partial: m.partial
					}))}
				/>
				<p class="legend">
					<span><span class="key electricity"></span>Electricity</span>
					<span><span class="key gas"></span>Gas</span>
					<span><span class="key last"></span>A year before</span>
				</p>
			</section>
		{/if}
	{/if}

	<footer class="muted small">
		{#if data.sync.status?.lastError}
			<p class="over">Last sync failed: {data.sync.status.lastError}</p>
		{/if}
		{#if data.sync.latestDay}
			<p>Meter readings up to {formatDay(data.sync.latestDay)}</p>
		{:else if !data.sync.status}
			<p>Not syncing with Bright yet.</p>
		{/if}
	</footer>
</main>

<style>
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: 36px;
	}
	.header-actions {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.header-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		padding: 0 12px;
		border-radius: var(--radius-pill);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		font-size: 13px;
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
	}
	.header-pill svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: var(--muted);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-pill);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		color: var(--muted);
		text-decoration: none;
	}
	.icon-btn svg {
		width: 19px;
		height: 19px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.card {
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.card-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
	}
	.meta {
		font-size: 12px;
		font-weight: 500;
	}
	.chev {
		font-size: 18px;
		line-height: 1;
		color: var(--muted);
		flex-shrink: 0;
	}
	.empty {
		text-align: center;
	}
	.big {
		font-size: 52px;
		font-weight: 700;
		line-height: 1.02;
		letter-spacing: -0.04em;
	}
	.delta-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 8px;
		font-size: 14px;
		margin-top: 2px;
	}
	.split-bar {
		display: flex;
		gap: 3px;
		height: 6px;
		margin-top: 10px;
	}
	.split-bar span {
		border-radius: var(--radius-pill);
		min-width: 6px;
	}
	.split-el {
		background: var(--accent);
	}
	.split-gas {
		background: var(--gas);
	}
	.fuels {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 20px;
		margin-top: 10px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}
	.fuel {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 6px 8px;
		margin: -6px -8px;
		border-radius: var(--radius-sm);
		text-decoration: none;
	}
	.fuel:active {
		background: var(--surface-subtle);
	}
	.fuel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 13px;
		font-weight: 600;
		color: var(--muted);
	}
	.amount {
		font-size: 24px;
		font-weight: 700;
		line-height: 1.15;
		letter-spacing: -0.02em;
	}
	.fuel-delta {
		font-size: 13px;
	}
	.weather-note {
		margin-top: 4px;
		padding: 6px 8px;
		border-radius: 8px;
		font-size: 12px;
		line-height: 1.35;
		font-weight: 400;
	}
	.weather-note.note-good {
		background: var(--note-bg);
		color: var(--note-ink);
	}
	.weather-note.note-over {
		background: var(--alert-bg);
		color: var(--alert-ink);
	}
	.weather-note strong {
		font-weight: 600;
	}
	.recent {
		display: grid;
		grid-template-columns: 1fr;
		gap: 12px;
	}
	.recent.pair {
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
	}
	.recent-card {
		padding: 14px 14px 13px;
		gap: 4px;
		text-decoration: none;
		min-width: 0;
	}
	.recent-card h2 {
		font-size: 11px;
		letter-spacing: 0.1em;
	}
	.mid {
		font-size: 28px;
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.03em;
		margin-top: 2px;
	}
	.verdict-wrap {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 6px;
		margin-top: 2px;
	}
	.verdict-wrap .pill {
		font-size: 12px;
		padding: 2px 8px;
	}
	.fuel-dots {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 10px;
		margin-top: auto;
		padding-top: 6px;
		font-size: 13px;
		color: var(--muted);
	}
	.fuel-dots > span {
		display: inline-flex;
		align-items: center;
	}
	.key {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 2px;
		margin-right: 5px;
		flex-shrink: 0;
	}
	.key.electricity {
		background: var(--accent);
	}
	.key.gas {
		background: var(--gas);
	}
	.key.missing {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--over);
	}
	.key.last {
		width: 14px;
		height: 0;
		border-top: 2px solid var(--ink);
		border-radius: 0;
		vertical-align: middle;
	}
	.key.usual {
		width: 14px;
		height: 0;
		border-top: 1.5px dashed var(--muted);
		border-radius: 0;
		vertical-align: middle;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin-top: 6px;
		font-size: 13px;
	}
	.legend .muted {
		margin-left: auto;
	}
	.caption {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px 12px;
		margin-bottom: 4px;
		font-size: 15px;
	}
	.caption b {
		font-weight: 600;
		margin-right: 6px;
	}
	.stat {
		font-weight: 700;
		font-size: 17px;
	}
	.month-compare {
		display: inline-flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}
	.month-compare .pill {
		font-size: 12px;
		padding: 2px 8px;
	}
	.month-split {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-size: 13px;
		color: var(--muted);
		margin-bottom: 4px;
	}
	.month-split > span {
		display: inline-flex;
		align-items: center;
	}
	.good,
	.over {
		font-weight: 600;
	}
	.small {
		font-size: 13px;
	}
	footer {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		text-align: center;
		padding-top: 4px;
	}
	@media (min-width: 960px) {
		main.wide {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: start;
		}
		main.wide > header,
		main.wide > .empty,
		main.wide > footer {
			grid-column: 1 / -1;
		}
		main.wide > footer {
			grid-row: 5;
		}
		main.wide > .month {
			grid-column: 1;
			grid-row: 2;
		}
		main.wide > .days-card {
			grid-column: 2;
			grid-row: 2;
		}
		main.wide > .recent {
			grid-column: 1;
			grid-row: 3;
		}
		main.wide > .always-on {
			grid-column: 1;
			grid-row: 4;
		}
		main.wide > .months {
			grid-column: 2;
			grid-row: 3 / span 2;
		}
	}
</style>
