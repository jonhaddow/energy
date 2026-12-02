<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { formatDate } from '#lib/dates.ts';
	import { removing } from '#lib/removing.svelte.ts';

	let { data, form }: PageProps = $props();
	const removed = removing<string>();
	const key = (t: { fuel: string; from: string }) => `${t.fuel}-${t.from}`;

	const fuels = [
		{ value: 'electricity', label: 'Electricity' },
		{ value: 'gas', label: 'Gas' }
	] as const;

	const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
	const pence = (p: number) => `${p.toLocaleString('en-GB', { maximumFractionDigits: 3 })}p`;
</script>

<svelte:head>
	<title>Settings · Energy</title>
</svelte:head>

<main class="page wide">
	<header>
		<h1><a class="back" href="/" aria-label="Home">‹</a>Settings</h1>
	</header>

	<section class="card prices">
		<h2>Prices</h2>
		<p class="muted small">With VAT, as on the bill.</p>

		{#each fuels as f (f.value)}
			{@const rows = data.tariffs.filter((t) => t.fuel === f.value && !removed.has(key(t)))}
			<h3>{f.label}</h3>
			{#if rows.length}
				<ul class="tariffs">
					{#each rows as t (t.from)}
						<li>
							<div>
								<span class="muted small">From {formatDate(t.from)}</span>
								<span>{pence(t.unitPence)}/kWh · {pence(t.standingPence)}/day</span>
							</div>
							<form method="POST" action="?/remove" use:enhance={removed.submit(key(t))}>
								<input type="hidden" name="fuel" value={t.fuel} />
								<input type="hidden" name="from" value={t.from} />
								<button class="remove" aria-label="Remove {f.label} from {formatDate(t.from)}">
									Remove
								</button>
							</form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted small">None yet.</p>
			{/if}
		{/each}
	</section>

	<form class="card add" method="POST" action="?/save" use:enhance>
		<h2>New prices</h2>
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<div class="segments" role="radiogroup" aria-label="Fuel">
			{#each fuels as f (f.value)}
				<label>
					<input type="radio" name="fuel" value={f.value} checked={f.value === 'electricity'} />
					<span>{f.label}</span>
				</label>
			{/each}
		</div>
		<label class="field">
			From
			<input type="date" name="from" value={today} required />
		</label>
		<label class="field">
			Unit rate (p/kWh)
			<input type="number" name="unit" step="any" min="0" inputmode="decimal" required />
		</label>
		<label class="field">
			Standing charge (p/day)
			<input type="number" name="standing" step="any" min="0" inputmode="decimal" required />
		</label>
		<p class="muted small">The same fuel and date again replaces those prices.</p>
		<Button>Save</Button>
	</form>

	<a class="card quotes" href="/quotes">
		<div>
			<h2>Quotes</h2>
			<span class="small">Price up a new tariff against what we pay now</span>
		</div>
		<span class="muted" aria-hidden="true">›</span>
	</a>

	<form class="card place" method="POST" action="?/location" use:enhance>
		<h2>Location</h2>
		<p class="muted small">
			For the weather, so gas use can allow for a colder or warmer year.
			{#if data.location}Now: {data.location.name}.{/if}
		</p>
		{#if form?.placeError}<p class="error" role="alert">{form.placeError}</p>{/if}
		<label class="field">
			Town
			<input name="place" value={data.location?.name.split(',')[0] ?? ''} required />
		</label>
		<Button variant="outline">Save location</Button>
	</form>

	<form class="out" method="POST" action="/logout">
		<button class="signout">Sign out</button>
	</form>
</main>

<style>
	header {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	/* Laptops: the prices and the form side by side. */
	@media (min-width: 960px) {
		main {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-areas:
				'top top'
				'prices add'
				'quotes add'
				'place add'
				'out add';
			grid-template-rows: auto auto auto auto 1fr;
			align-items: start;
		}
		header {
			grid-area: top;
		}
		.prices {
			grid-area: prices;
		}
		.add {
			grid-area: add;
		}
		.place {
			grid-area: place;
		}
		.quotes {
			grid-area: quotes;
		}
		.out {
			grid-area: out;
		}
	}
	.card {
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	h3 {
		margin: 8px 0 0;
		font-size: 16px;
	}
	.small {
		font-size: 13px;
	}
	.tariffs {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.tariffs li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 6px 0;
	}
	.tariffs li + li {
		border-top: 1px solid var(--line);
	}
	.tariffs div {
		display: flex;
		flex-direction: column;
	}
	.remove {
		background: none;
		border: 0;
		padding: 8px;
		color: var(--over);
		font-size: 14px;
		cursor: pointer;
	}
	.add {
		gap: 14px;
	}
	.quotes {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		text-decoration: none;
		font-size: 22px;
	}
	.quotes > div {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.signout {
		width: 100%;
		min-height: 52px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		color: var(--over);
		font-weight: 600;
		font-size: 16px;
		cursor: pointer;
	}
</style>
