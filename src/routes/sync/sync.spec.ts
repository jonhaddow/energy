import { describe, expect, it, vi } from 'vitest';
import { testDb } from '#lib/server/test-db.ts';

vi.hoisted(() => {
	(globalThis as Record<string, unknown>).__sveltekit_cloudflare_platform = {
		env: { SYNC_SECRET: 'sync-secret' }
	};
});

const { POST } = await import('./+server.ts');

function call(secret?: string) {
	const headers: Record<string, string> = {};
	if (secret !== undefined) headers['x-sync-secret'] = secret;
	const request = new Request('https://energy.example/sync', { method: 'POST', headers });
	return testDb().then((db) => POST({ request, locals: { db } } as never));
}

describe('POST /sync', () => {
	it('returns 404 when the sync secret is missing or wrong', async () => {
		await expect(call()).rejects.toMatchObject({ status: 404 });
		await expect(call('wrong')).rejects.toMatchObject({ status: 404 });
		await expect(call('sync-secret-extra')).rejects.toMatchObject({ status: 404 });
	});
});
