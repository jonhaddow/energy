<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import Toast from '#lib/components/Toast.svelte';
	import type { PageProps } from './$types';
	import type { SubmitFunction } from '$app/forms';
	import { enhance } from '$app/forms';
	import { formatDate } from '#lib/dates.ts';
	import { removing } from '#lib/removing.svelte.ts';
	import { THEMES, type Theme } from '#lib/theme.ts';

	let { data, form }: PageProps = $props();
	const removed = removing<string>();
	const key = (t: { fuel: string; from: string }) => `${t.fuel}-${t.from}`;

	const fuels = [
		{ value: 'electricity', label: 'Electricity' },
		{ value: 'gas', label: 'Gas' }
	] as const;
	const themeLabels: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

	const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
	const pence = (p: number) => `${p.toLocaleString('en-GB', { maximumFractionDigits: 3 })}p`;

	let theme = $derived(data.theme);
	let showAdd = $state(false);
	const addOpen = $derived(showAdd || Boolean(form?.error) || data.tariffs.length === 0);

	// Two-tap inline confirm for removing a tariff.
	let confirming = $state<string | null>(null);
	let confirmTimer: ReturnType<typeof setTimeout> | undefined;
	function armRemove(k: string) {
		clearTimeout(confirmTimer);
		confirming = k;
		confirmTimer = setTimeout(() => (confirming = null), 4000);
	}

	let toast = $state<string | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | undefined;
	function showToast(msg: string) {
		clearTimeout(toastTimer);
		toast = msg;
		toastTimer = setTimeout(() => (toast = null), 2600);
	}

	const onSavePrices: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') {
				showAdd = false;
				showToast('Prices saved');
			}
		};

	const onSaveLocation: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') showToast('Location saved');
		};

	function onRemove(k: string): SubmitFunction {
		const submit = removed.submit(k);
		return (input) => {
			confirming = null;
			clearTimeout(confirmTimer);
			const done = submit(input);
			return async (res) => {
				if (typeof done === 'function') await done(res);
				if (res.result.type === 'success') showToast('Price removed');
			};
		};
	}

	function pickTheme(next: Theme): SubmitFunction {
		return () => {
			theme = next;
			document.documentElement.dataset.theme = next;
			return async ({ update }) => {
				await update({ reset: false });
			};
		};
	}
</script>

<svelte:head>
	<title>Settings · Energy</title>
</svelte:head>

<main class="page wide">
	<header>
		<h1><a class="back" href="/" aria-label="Home">‹</a>Settings</h1>
	</header>

	<section class="card prices">
		<div class="section-head">
			<h2>Prices</h2>
			{#if data.tariffs.length > 0}
				<button
					type="button"
					class="toggle-add tap"
					aria-expanded={addOpen}
					onclick={() => (showAdd = !addOpen)}
				>
					{addOpen ? 'Close' : '+ Add prices'}
				</button>
			{/if}
		</div>
		<p class="muted small">With VAT, as on the bill.</p>

		{#each fuels as f (f.value)}
			{@const rows = data.tariffs.filter((t) => t.fuel === f.value && !removed.has(key(t)))}
			<h3>{f.label}</h3>
			{#if rows.length}
				<ul class="tariffs">
					{#each rows as t (t.from)}
						{@const k = key(t)}
						<li>
							<div>
								<span class="muted small">From {formatDate(t.from)}</span>
								<span>{pence(t.unitPence)}/kWh · {pence(t.standingPence)}/day</span>
							</div>
							{#if confirming === k}
								<form method="POST" action="?/remove" use:enhance={onRemove(k)}>
									<input type="hidden" name="fuel" value={t.fuel} />
									<input type="hidden" name="from" value={t.from} />
									<button
										class="confirm-remove tap"
										aria-label="Confirm remove {f.label} from {formatDate(t.from)}"
									>
										Confirm
									</button>
								</form>
							{:else}
								<button
									type="button"
									class="remove tap"
									aria-label="Remove {f.label} from {formatDate(t.from)}"
									onclick={() => armRemove(k)}
								>
									Remove
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted small">None yet.</p>
			{/if}
		{/each}
	</section>

	<form
		class="card add"
		class:collapsed={!addOpen}
		method="POST"
		action="?/save"
		use:enhance={onSavePrices}
	>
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

	<section class="card appearance">
		<h2>Appearance</h2>
		<div class="segments" role="group" aria-label="Theme">
			{#each THEMES as t (t)}
				<form method="POST" action="?/theme" use:enhance={pickTheme(t)}>
					<input type="hidden" name="theme" value={t} />
					<button
						type="submit"
						class="theme-opt"
						aria-pressed={theme === t}
						class:active={theme === t}
					>
						{themeLabels[t]}
					</button>
				</form>
			{/each}
		</div>
	</section>

	<form class="card place" method="POST" action="?/location" use:enhance={onSaveLocation}>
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
		<Button variant="outline" class="w-full border-(--line) text-destructive">Sign out</Button>
	</form>
</main>

<Toast message={toast} />

<style>
	header {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.section-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
	}
	.toggle-add {
		background: var(--surface-subtle);
		border: 0;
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
	/* Laptops: prices on the left, form always open on the right. */
	@media (min-width: 960px) {
		main {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-areas:
				'top top'
				'prices add'
				'appearance add'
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
		.add.collapsed {
			display: flex;
		}
		.toggle-add {
			display: none;
		}
		.appearance {
			grid-area: appearance;
		}
		.place {
			grid-area: place;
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
		padding: 8px 0;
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
		border-radius: var(--radius-sm);
		color: var(--over);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
	.confirm-remove {
		background: var(--alert-bg);
		color: var(--alert-ink);
		border: 0;
		padding: 6px 12px;
		border-radius: var(--radius-pill);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}
	.add {
		gap: 14px;
	}
	.appearance .segments form {
		display: contents;
	}
	.theme-opt {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 40px;
		border: 0;
		border-radius: calc(var(--radius-sm) - 3px);
		background: transparent;
		font-weight: 600;
		font-size: 15px;
		color: var(--muted);
		cursor: pointer;
		transition:
			background-color 0.15s ease-out,
			color 0.15s ease-out;
	}
	.theme-opt.active {
		background: var(--accent);
		color: var(--on-accent);
	}
</style>
