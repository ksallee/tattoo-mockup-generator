// A generation, run from the browser straight to the provider with the user's own key: no image and no key passes
// through our server. Kie answers with a task to poll; Google answers with the image itself.
// VITE_FAKE=1 swaps both for a local fake, for the drive and for UI work.
import { settings, key } from './settings.svelte.js';
import * as fake from './fake.js';
import { kieRequest, parseRecord } from '$lib/providers/models.js';
import { KIE_API, KIE_UPLOAD, kieData, uploadBody } from '$lib/providers/kie.js';
import { GOOGLE_API, googleRequest, parseGoogle, googleFailure } from '$lib/providers/google.js';

export const isFake = import.meta.env.VITE_FAKE === '1';

const POLL_MS = isFake ? 500 : 3000;
const GIVE_UP_MS = 10 * 60 * 1000;

/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** fetch, with a plain reason when the provider cannot be reached at all. @param {string} who @param {string} url @param {RequestInit} [init] */
async function reach(who, url, init) {
	try {
		return await fetch(url, init);
	} catch (e) {
		throw new Error(`could not reach ${who} (${e instanceof Error ? e.message : e})`, { cause: 'network' });
	}
}

/** @param {string} k @param {string} url @param {RequestInit} [init] */
async function kie(k, url, init = {}) {
	const res = await reach('Kie', url, { ...init, headers: { Authorization: `Bearer ${k}`, ...init.headers } });
	return kieData(await res.json().catch(() => null));
}

/** @param {string} k @param {string} path @param {RequestInit} [init] */
async function google(k, path, init = {}) {
	const res = await reach('Google', `${GOOGLE_API}/${path}`, { ...init, headers: { 'x-goog-api-key': k, 'content-type': 'application/json', ...init.headers } });
	const body = await res.json().catch(() => null);
	const failure = googleFailure(res.status, body);
	if (failure) throw new Error(failure);
	return body;
}

/** A finished Kie image, read into a data URL so it can be kept and drawn on. @param {string} url */
async function download(url) {
	const res = await reach(new URL(url).host, url);
	if (!res.ok) throw new Error(`could not download the result (HTTP ${res.status})`);
	const blob = await res.blob();
	return /** @type {Promise<string>} */ (
		new Promise((ok, no) => Object.assign(new FileReader(), { onload: (/** @type {any} */ e) => ok(e.target.result), onerror: () => no(new Error('could not read the result')) }).readAsDataURL(blob))
	);
}

/**
 * One image. Resolves with a data URL; rejects with the reason it failed. A Kie task's id goes to `onTask` as soon
 * as it exists, so a page that reloads can poll it again (Kie keeps it 14 days).
 * @param {{model:string, res:'1K'|'2K', prompt:string, images?:string[], aspect?:string}} req images are data URLs
 * @param {(taskId: string) => void | Promise<void>} [onTask]
 */
export async function runTask({ model, res, prompt, images = [], aspect }, onTask) {
	/** @type {string} */
	let taskId;
	if (isFake) {
		kieRequest(model, { prompt, imageUrls: images, res, aspect });
		taskId = fake.create(images, prompt);
	} else {
		const k = key();
		if (!k) throw new Error('Add your API key in Settings.');
		if (settings.provider === 'google') {
			const r = googleRequest(model, { prompt, images, res, aspect });
			return parseGoogle(await google(k, r.path, { method: 'POST', body: JSON.stringify(r.body) }));
		}
		kieRequest(model, { prompt, imageUrls: images, res, aspect }); // refuse a bad request before uploading
		const imageUrls = await Promise.all(
			images.map(async (src) => /** @type {string} */ ((await kie(k, KIE_UPLOAD, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(uploadBody(src, crypto.randomUUID())) })).downloadUrl))
		);
		const data = await kie(k, `${KIE_API}/jobs/createTask`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kieRequest(model, { prompt, imageUrls, res, aspect })) });
		taskId = data.taskId;
	}
	await onTask?.(taskId);
	return pollTask(taskId);
}

/** Ask about a task until it is done: a Kie task with the Kie key, whichever provider is chosen now. @param {string} taskId @returns {Promise<string>} */
export async function pollTask(taskId) {
	const t0 = Date.now();
	while (Date.now() - t0 < GIVE_UP_MS) {
		await wait(POLL_MS);
		if (taskId.startsWith('fake~')) {
			const r = fake.read(taskId);
			if (r.state === 'success') return r.image;
			if (r.state === 'fail') throw new Error(r.error);
			continue;
		}
		const k = settings.keys.kie.trim();
		if (!k) throw new Error('Add your Kie key in Settings to get this result.');
		try {
			const r = parseRecord(await kie(k, `${KIE_API}/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`));
			if (r.state === 'success') return download(r.urls[0]);
			if (r.state === 'fail') throw new Error(r.error ?? 'generation failed');
		} catch (e) {
			if (!(e instanceof Error && e.cause === 'network')) throw e; // the network dropped: ask again
		}
	}
	throw new Error('gave up after 10 minutes');
}

/**
 * Does the key work? Kie also says how many credits are left.
 * @returns {Promise<{ok: boolean, fake: boolean, credits: number|null, error?: string}>}
 */
export async function checkAccount() {
	if (isFake) return { ok: true, fake: true, credits: null };
	const k = key();
	if (!k) return { ok: false, fake: false, credits: null, error: 'no key yet' };
	try {
		if (settings.provider === 'google') {
			await google(k, 'models/gemini-nano-banana-3');
			return { ok: true, fake: false, credits: null };
		}
		return { ok: true, fake: false, credits: /** @type {number} */ (await kie(k, `${KIE_API}/chat/credit`)) };
	} catch (e) {
		return { ok: false, fake: false, credits: null, error: e instanceof Error ? e.message : String(e) };
	}
}
