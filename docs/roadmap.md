# Roadmap

The aim: not just what we used, but whether it's more or less than it should be, and why.

## Live

- One home screen (Nov 2026), in £, both fuels: this month so far against the same days a year before (each fuel's change; gas allowing for the weather); yesterday against the usual day (the median of the 28 before); the last 30 days and the 12 months as stacked bars (electricity, gas), each month against a year before. No tabs: ⚙ for Settings, Quotes from Settings.
- The old sheet's months (Jul 2024 – Sep 2026) imported; Bright sync on (Oct 2026): half-hourly readings hourly, history backfilled.
- Settings: unit rates and standing charges, dated. Filled in from the sheet (2025 onwards).
- Weather-adjusted gas: per heating degree day (Open-Meteo temperatures for the town set in Settings).
- Day by day (tap yesterday or a bar): a day hour by hour against a typical day (the whole days in the four weeks before), kWh and £, stepping day by day; this week so far against the same days in the 4 weeks before; the last 30 days, unusual electricity days marked.
- Home, Dec 2026: the newest day so far (Bright's readings lag by hours), tapping through to its hours; always-on power month by month (the typical day's lowest half hour, in W and £ a year); days with readings Bright is missing marked on the 30 days, yesterday and the day page, and left out of the typical day.
- Quotes: fixed-price offers typed in, each priced on the last 12 months' use, against what we pay now.

## Phase 2: the big insights

- **Prices from Bright**: its tariff endpoint (`/resource/{id}/tariff`) has the meter's current unit rate and standing charge and when they started (no history): fill Settings from it, or warn when they differ.
- **Weather-adjusted gas, by day** (on Now): use against the day's temperature, once readings arrive.
- **Bill forecast**: where this month is heading, and a check against Ecotricity's bill.

## Phase 3: saving money

- **Tariff checker**: our actual half hours priced on time-of-use tariffs (e.g. Octopus Agile, an overnight tariff); fixed-price quotes are already on Quotes.
- **Notifications**: unusual spikes (something on all night), a weekly summary. Reuse budget's web push.

## Phase 4: nice to have

- **Daily heatmap**: a year of days at a glance.
