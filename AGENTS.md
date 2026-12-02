# Energy

Household gas and electricity use, compared year on year. A PWA at https://energy.app.haddow.me. Half-hourly smart meter readings come hourly from Bright (Hildebrand Glow's Glowmarkt API); months before the meter data come from the old Google Sheet ("Energy tracking", filled in from the Loop app). Energy is integer watt hours in `reading`, kWh in `month_history`.

## Worth knowing

- Bright (`glow.ts`) gives at most 10 days of half-hourly readings a request. The hourly sync fetches new readings, then backfills history 2 windows a run until a window is empty.
- Bright stores a missing half hour as 0 (often whole days at a time). Electricity is never really 0, so its 0s are gaps (`halfHoursIn` gives 46/48/50 a day); gas can really be 0.
- A month uses meter readings when they cover all of it, else the sheet history (`month_history`, loaded by `scripts/history.ts` from a CSV in `private/`).
- Weather (heating degree days) is Open-Meteo.
- The sheet history (`private/`) is household data: keep it out of git.
- Remove (quotes, prices) hides the row on the tap (`removing.svelte.ts`) and puts it back if refused. A link that takes over 100ms dims the page rather than showing a skeleton: the window scrolls here, and SvelteKit records its position after the load.
- Secrets: `GOOGLE_CLIENT_SECRET`, `GLOW_USERNAME` and `GLOW_PASSWORD` (the Bright app login), `SYNC_SECRET` (authenticates the hourly cron).
- Importing history: save monthly totals as `private/history.csv` (columns `fuel,month,kwh,cost_pounds`), run `npm run db:history`, then `npx wrangler d1 execute energy --remote --file=private/history.sql` (`--local` for dev).

## Review focus

UK time (BST, half hours to days), partial months, Bright API limits (10 days per half-hourly request).
