<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import Toast from '#lib/components/Toast.svelte';
	import type { PageProps } from './$types';
	import type { SubmitFunction } from '$app/forms';
	import { enhance } from '$app/forms';
	import { formatDate, formatMonths } from '#lib/dates.ts';
	import { removing } from '#lib/removing.svelte.ts';
	import { formatKwh, formatPounds } from '#lib/format.ts';

	let { data, form }: PageProps = $props();
	const removed = removing<number>();

	const visibleQuotes = $derived(data.quotes.filter((q) => !removed.has(q.id)));
	const maxTotal = $derived(
		Math.max(1, data.now?.total ?? 0, ...visibleQuotes.map((q) => q.cost.total))
	);
	const bestId = $derived(
		visibleQuotes.length && (!data.now || visibleQuotes[0].cost.total < data.now.total)
			? visibleQuotes[0].id
			: null
	);

	let showAdd = $state(false);
	const addOpen = $derived(showAdd || Boolean(form?.error) || visibleQuotes.length === 0);

	// Two-tap inline confirm for removing a quote.
	let confirming = $state<number | null>(null);
	let confirmTimer: ReturnType<typeof setTimeout> | undefined;
	function armRemove(id: number) {
		clearTimeout(confirmTimer);
		confirming = id;
		confirmTimer = setTimeout(() => (confirming = null), 4000);
	}

	let toast = $state<string | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | undefined;
	function showToast(msg: string) {
		clearTimeout(toastTimer);
		toast = msg;
		toastTimer = setTimeout(() => (toast = null), 2600);
	}

	const onAdd: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') {
				showAdd = false;
				showToast('Quote added');
			}
		};

	function onRemove(id: number): SubmitFunction {
		const submit = removed.submit(id);
		return (input) => {
			confirming = null;
			clearTimeout(confirmTimer);
			const done = submit(input);
			return async (res) => {
				if (typeof done === 'function') await done(res);
				if (res.result.type === 'success') showToast('Quote removed');
			};
		};
	}

	/** "£120 less" or "£40 more" a year than now. */
	const vsNow = (total: number) => {
		const d = Math.round((total - data.now!.total) / 100);
		return {
			same: d === 0,
			less: d < 0,
			text:
				d === 0
					? 'the same'
					: `${d < 0 ? '↓' : '↑'} ${formatPounds(Math.abs(d) * 100)} ${d < 0 ? 'less' : 'more'} a year`
		};
	};
	const fuels = [
		{ key: 'electricity', label: 'Electricity' },
		{ key: 'gas', label: 'Gas' }
	] as const;
</script>

<svelte:head>
	<title>Quotes · Energy</title>
</svelte:head>

<main class="page wide">
	<header>
		<div class="top-row">
			<h1><a class="back" href="/" aria-label="Home">‹</a>Quotes</h1>
			{#if visibleQuotes.length > 0}
				<button
					type="button"
					class="toggle-add tap"
					aria-expanded={addOpen}
					onclick={() => (showAdd = !addOpen)}
				>
					{addOpen ? 'Close' : '+ Add a quote'}
				</button>
			{/if}
		</div>
	</header>

	{#if !data.use}
		<p class="card empty muted">Quotes are priced on a whole year of use, which isn’t in yet.</p>
	{:else}
		<section class="card list">
			<p class="muted small">
				A year at each set of prices, for what we used in {formatMonths(
					data.use.from,
					data.use.to
				)}:
				{formatKwh(data.use.electricity)} of electricity and {formatKwh(data.use.gas)} of gas.
			</p>
			<ul>
				{#if data.now}
					<li class="now">
						<div class="row-top">
							<div class="info">
								<strong>What we pay now</strong>
								<span class="muted small">
									{formatPounds(data.now.use)} use · {formatPounds(data.now.standing)} standing
								</span>
							</div>
							<strong class="total">{formatPounds(data.now.total)}</strong>
						</div>
						<div class="bar-track" aria-hidden="true">
							<span class="bar-fill now-fill" style="width: {(data.now.total / maxTotal) * 100}%"
							></span>
						</div>
					</li>
				{/if}
				{#each visibleQuotes as q (q.id)}
					{@const diff = data.now ? vsNow(q.cost.total) : null}
					{@const isBest = q.id === bestId}
					<li>
						<div class="row-top">
							<div class="info">
								<div class="title-line">
									<strong>{q.name}</strong>
									{#if isBest}<span class="pill good best-tag">Best deal</span>{/if}
								</div>
								<span class="muted small">
									{[
										`${formatPounds(q.cost.use)} use`,
										`${formatPounds(q.cost.standing)} standing`,
										q.fixedUntil && `fixed to ${formatDate(q.fixedUntil)}`
									]
										.filter(Boolean)
										.join(' · ')}
								</span>
								{#if diff}
									<span class="pill {diff.same ? 'neutral' : diff.less ? 'good' : 'over'}">
										{diff.text}
									</span>
								{/if}
							</div>
							<div class="right">
								<strong class="total">{formatPounds(q.cost.total)}</strong>
								{#if confirming === q.id}
									<form method="POST" action="?/remove" use:enhance={onRemove(q.id)}>
										<input type="hidden" name="id" value={q.id} />
										<button class="confirm-remove tap" aria-label="Confirm remove {q.name}">
											Confirm
										</button>
									</form>
								{:else}
									<button
										type="button"
										class="remove tap"
										aria-label="Remove {q.name}"
										onclick={() => armRemove(q.id)}
									>
										Remove
									</button>
								{/if}
							</div>
						</div>
						<div class="bar-track" aria-hidden="true">
							<span
								class="bar-fill {diff?.less ? 'good-fill' : 'other-fill'}"
								style="width: {(q.cost.total / maxTotal) * 100}%"
							></span>
						</div>
					</li>
				{:else}
					<li class="muted small">No quotes yet: add one below.</li>
				{/each}
			</ul>
		</section>
	{/if}

	<form
		class="card add"
		class:collapsed={!addOpen}
		method="POST"
		action="?/add"
		use:enhance={onAdd}
	>
		<h2>Add a quote</h2>
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label class="field">
			Name
			<input name="name" placeholder="e.g. Octopus 12M Fixed" maxlength="100" required />
		</label>
		{#each fuels as f (f.key)}
			<fieldset>
				<legend>{f.label}</legend>
				<label class="field">
					Unit rate (p/kWh)
					<input type="number" name="{f.key}Unit" step="any" min="0" inputmode="decimal" required />
				</label>
				<label class="field">
					Standing (p/day)
					<input
						type="number"
						name="{f.key}Standing"
						step="any"
						min="0"
						inputmode="decimal"
						required
					/>
				</label>
			</fieldset>
		{/each}
		<label class="field">
			Fixed until (optional)
			<input type="date" name="fixedUntil" />
		</label>
		<p class="muted small">With VAT, as on the quote.</p>
		<Button>Add</Button>
	</form>
</main>

<Toast message={toast} />

<style>
	header {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.top-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: 36px;
	}
	.toggle-add {
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		border-radius: var(--radius-pill);
		padding: 6px 12px;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
	}
	.add.collapsed {
		display: none;
	}
	/* Laptops: the list and the form side by side. */
	@media (min-width: 960px) {
		main {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-areas:
				'top top'
				'list add';
			align-items: start;
		}
		header {
			grid-area: top;
		}
		.list,
		.empty {
			grid-area: list;
		}
		.add {
			grid-area: add;
		}
		.add.collapsed {
			display: flex;
		}
		.toggle-add {
			display: none;
		}
	}
	.card {
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.small {
		font-size: 13px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px 0;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.row-top {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	.info {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}
	.title-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.best-tag {
		font-size: 11px;
		padding: 1px 7px;
	}
	.info .pill {
		font-size: 12px;
		padding: 2px 8px;
	}
	.right {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 4px;
		flex-shrink: 0;
	}
	.total {
		font-size: 20px;
		font-weight: 700;
	}
	.now .total {
		color: var(--accent);
	}
	.bar-track {
		height: 6px;
		border-radius: var(--radius-pill);
		background: var(--surface-subtle);
		overflow: hidden;
	}
	.bar-fill {
		display: block;
		height: 100%;
		border-radius: var(--radius-pill);
		transition: width 260ms ease-out;
	}
	.now-fill {
		background: var(--accent);
	}
	.good-fill {
		background: var(--good);
	}
	.other-fill {
		background: var(--field);
	}
	.remove {
		background: none;
		border: 0;
		padding: 4px 0;
		color: var(--over);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
	.confirm-remove {
		background: var(--alert-bg);
		color: var(--alert-ink);
		border: 0;
		padding: 4px 10px;
		border-radius: var(--radius-pill);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}
	fieldset {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 8px;
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 6px;
		font-weight: 600;
	}
	.add {
		gap: 14px;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar-fill {
			transition: none;
		}
	}
</style>
