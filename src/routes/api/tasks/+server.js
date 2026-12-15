import { json } from '@sveltejs/kit';
import { auth } from '$lib/server/auth.js';
import { isFake, startTask } from '$lib/server/kie.js';
import * as google from '$lib/server/google.js';
import * as fake from '$lib/server/fake.js';

/**
 * Start one generation with the user's key. Body: {model, res, prompt, images: data URLs, aspect?}.
 * Kie answers {taskId} to poll; Google answers {image} when it is done.
 */
export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	if (!body?.prompt || !body?.model || !body?.res) return json({ error: 'model, res and prompt are required' }, { status: 400 });
	const req = { model: body.model, res: body.res, prompt: body.prompt, images: body.images ?? [], aspect: body.aspect };
	if (isFake()) return json({ taskId: fake.create(req.images, req.prompt) });
	const { provider, key } = auth(request);
	try {
		if (provider === 'google') return json({ image: await google.generate(key, req) });
		return json({ taskId: await startTask(key, req) });
	} catch (e) {
		return json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
	}
}
