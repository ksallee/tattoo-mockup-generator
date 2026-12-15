// Browser side of a generation: start it on our server with the user's key, then ask until it is done.
// Kie answers with a task to poll; Google answers with the image itself.
import { authHeaders } from './settings.svelte.js';
import { startReply, pollReply } from './replies.js';

const POLL_MS = 3000;
const GIVE_UP_MS = 10 * 60 * 1000;

/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * One image. Resolves with a data URL; rejects with the reason it failed. A Kie task's id goes to `onTask` as soon
 * as it exists, so a page that reloads can poll it again (Kie keeps it 14 days).
 * @param {{model:string, res:'1K'|'2K', prompt:string, images?:string[], aspect?:string}} req
 * @param {(taskId: string) => void | Promise<void>} [onTask]
 */
export async function runTask(req, onTask) {
	const res = await fetch('/api/tasks', { method: 'POST', headers: { 'content-type': 'application/json', ...authHeaders() }, body: JSON.stringify({ ...req, images: req.images ?? [] }) });
	const start = startReply(res.status, await res.json().catch(() => null));
	if ('image' in start) return start.image;
	await onTask?.(start.taskId);
	return pollTask(start.taskId);
}

/** Ask about a Kie task until it is done. @param {string} taskId @returns {Promise<string>} the image as a data URL */
export async function pollTask(taskId) {
	const t0 = Date.now();
	while (Date.now() - t0 < GIVE_UP_MS) {
		await wait(POLL_MS);
		const r = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, { headers: authHeaders() })
			.then(async (x) => pollReply(x.status, await x.json().catch(() => null)))
			.catch((e) => (e instanceof TypeError ? /** @type {const} */ ({ state: 'pending' }) : Promise.reject(e))); // TypeError: the network dropped; ask again
		if (r.state === 'success') return r.image;
	}
	throw new Error('gave up after 10 minutes');
}

/**
 * Does the key work? Kie also says how many credits are left.
 * @returns {Promise<{ok: boolean, fake: boolean, credits: number|null, error?: string}>}
 */
export async function checkAccount() {
	const r = await fetch('/api/account', { headers: authHeaders() })
		.then((x) => x.json())
		.catch((e) => ({ ok: false, error: String(e) }));
	return { ok: !!r.ok, fake: !!r.fake, credits: typeof r.credits === 'number' ? r.credits : null, error: r.error };
}
