import { json } from '@sveltejs/kit';
import { auth } from '$lib/server/auth.js';
import { isFake, readTask } from '$lib/server/kie.js';
import * as fake from '$lib/server/fake.js';

/** One look at a Kie task: {state: pending|success|fail, image?: data URL, error?}. */
export async function GET({ params, request }) {
	if (isFake()) return json(fake.read(params.id));
	const { key } = auth(request);
	try {
		return json(await readTask(key, params.id));
	} catch (e) {
		// A dropped connection to Kie is not a failed task: the client asks again.
		return json({ state: 'pending', note: e instanceof Error ? e.message : String(e) });
	}
}
