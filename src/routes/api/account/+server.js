import { json } from '@sveltejs/kit';
import { isFake, credits } from '$lib/server/kie.js';
import * as google from '$lib/server/google.js';

/** Does the key the browser sent work? {ok, fake, credits?, error?}. Never throws at the browser. */
export async function GET({ request }) {
	if (isFake()) return json({ ok: true, fake: true, credits: null });
	const provider = request.headers.get('x-provider');
	const key = (request.headers.get('x-api-key') ?? '').trim();
	if (!key) return json({ ok: false, fake: false, error: 'no key yet' });
	try {
		if (provider === 'google') return json({ ok: true, fake: false, ...(await google.check(key)) });
		return json({ ok: true, fake: false, credits: await credits(key) });
	} catch (e) {
		return json({ ok: false, fake: false, error: e instanceof Error ? e.message : String(e) });
	}
}
