<script module lang="ts">
	const penceFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 });
	const pence = (p: number) => `${penceFormat.format(p)}p`;
</script>

<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import Toast from '#lib/components/Toast.svelte';
	import type { PageProps } from './$types';
	import type { SubmitFunction } from '$app/forms';
	import { enhance } from '$app/forms';
	import { dayOf, formatDate } from '#lib/dates.ts';
	import { createConfirm, createToast } from '#lib/feedback.svelte.ts';
	import { removing } from '#lib/removing.svelte.ts';
	import { THEME_COLOURS, THEMES, themeOf, type Theme } from '#lib/theme.ts';

	let { data, form }: PageProps = $props();
	const removed = removing<string>();
	const confirm = createConfirm<string>();
	const toast = createToast();
	const key = (t: { fuel: string; from: string }) => `${t.fuel}-${t.from}`;

	const fuels = [
		{ value: 'electricity', label: 'Electricity' },
		{ value: 'gas', label: 'Gas' }
	] as const;
	const themeLabels: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

	const today = dayOf(Date.now() / 1000);

	let theme = $derived(data.theme);
	let showAdd = $state<boolean | null>(null);
	const addOpen = $derived(data.tariffs.length === 0 || (showAdd ?? Boolean(form?.error)));

	function applyThemeDom(next: Theme) {
		document.documentElement.dataset.theme = next;
		for (const el of document.head.querySelectorAll('meta[name="theme-color"]')) el.remove();
		const specs =
			next === 'system'
				? (['light', 'dark'] as const).map((s) => ({
						media: `(prefers-color-scheme: ${s})`,
						content: THEME_COLOURS[s]
					}))
				: [{ media: null, content: THEME_COLOURS[next] }];
		for (const { media, content } of specs) {
			const meta = document.createElement('meta');
			meta.name = 'theme-color';
			if (media) meta.media = media;
			meta.content = content;
			document.head.appendChild(meta);
		}
	}

	const onSavePrices: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') {
				showAdd = false;
				toast.show('Prices saved');
			}
		};

	const onSaveLocation: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') toast.show('Location saved');
		};

	function onRemove(k: string): SubmitFunction {
		const submit = removed.submit(k);
		return (input) => {
			confirm.clear();
			const done = submit(input);
			return async (res) => {
				if (typeof done === 'function') await done(res);
				if (res.result.type === 'success') toast.show('Price removed');
			};
		};
	}

	const pickTheme: SubmitFunction = ({ formData }) => {
		const prev = theme;
		const next = themeOf(String(formData.get('theme') ?? ''));
		theme = next;
		applyThemeDom(next);
		return async ({ result, update }) => {
			if (result.type !== 'success') {
				theme = prev;
				applyThemeDom(prev);
			}
			await update({ reset: false });
		};
	};
</script>

<svelte:head>
	<title>Settings · Energy</title>
</svelte:head>

<main class="page wide">
	<header>
		<h1>
			<a class="back" href="/" aria-label="Home">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
			</a>Settings
		</h1>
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
							{#if confirm.is(k)}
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
									onclick={() => confirm.arm(k)}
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
		<form
			method="POST"
			action="?/theme"
			class="segments"
			role="group"
			aria-label="Theme"
			use:enhance={pickTheme}
		>
			{#each THEMES as t (t)}
				<button type="submit" name="theme" value={t} aria-pressed={theme === t}>
					{themeLabels[t]}
				</button>
			{/each}
		</form>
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

<Toast message={toast.message} />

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
</style>
