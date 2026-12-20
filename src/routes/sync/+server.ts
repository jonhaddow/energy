import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { signIn } from '#lib/server/glow.ts';
import { sync } from '#lib/server/sync.ts';
import { syncWeather } from '#lib/server/weather.ts';
import { dayOf } from '#lib/dates.ts';
import type { RequestHandler } from './$types';

/** Compares secrets without leaking where they differ (or their length) through timing. */
async function safeEqual(a: string, b: string) {
	const enc = new TextEncoder();
	const [ha, hb] = await Promise.all([
		crypto.subtle.digest('SHA-256', enc.encode(a)),
		crypto.subtle.digest('SHA-256', enc.encode(b))
	]);
	const x = new Uint8Array(ha);
	const y = new Uint8Array(hb);
	let diff = 0;
	for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
	return diff === 0;
}

/** Called by the hourly cron (worker/entry.js) with the sync secret. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const secret = request.headers.get('x-sync-secret') ?? '';
	if (!env.SYNC_SECRET || !(await safeEqual(secret, env.SYNC_SECRET))) error(404);
	// Temperatures don't need Bright, and their failing shouldn't stop the readings.
	await syncWeather(locals.db, dayOf(Math.floor(Date.now() / 1000))).catch((e) =>
		console.error('Weather sync failed:', e)
	);
	if (!env.GLOW_USERNAME || !env.GLOW_PASSWORD) return json({ skipped: 'Bright not set up' });
	const result = await sync(locals.db, () => signIn(env.GLOW_USERNAME!, env.GLOW_PASSWORD!));
	if (result.error) console.error('Sync failed:', result.error);
	return json(result);
};
