// Kie.ai on the server, with the user's own key: upload inputs, create a task, read it back.
// KIE_FAKE=1 answers every call locally with no spend, for the drive and for UI work.
import { env } from '$env/dynamic/private';
import { kieRequest, parseRecord } from '$lib/providers/models.js';

const API = 'https://api.kie.ai/api/v1';
const UPLOAD = 'https://kieai.redpandaai.co/api/file-base64-upload';

export const isFake = () => env.KIE_FAKE === '1';

/** @param {string} key @param {string} url @param {RequestInit} [init] */
async function call(key, url, init = {}) {
	const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${key}`, ...init.headers } });
	const body = await res.json().catch(() => null);
	// Kie answers HTTP 200 even on failure: the code in the body is what counts.
	if (!body) throw new Error(`Kie answered HTTP ${res.status} with no JSON`);
	if (body.code === 401) throw new Error('Kie refused this key');
	if (body.code !== 200) throw new Error(`Kie: ${body.msg || body.message || 'error'} (${body.code})`);
	return body.data;
}

/** @param {string} key @param {string} dataUrl */
async function upload(key, dataUrl) {
	const ext = dataUrl.startsWith('data:image/png') ? 'png' : 'jpg';
	const data = await call(key, UPLOAD, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ base64Data: dataUrl, uploadPath: 'tattoo-mockup', fileName: `${crypto.randomUUID()}.${ext}` })
	});
	return /** @type {string} */ (data.downloadUrl);
}

/**
 * @param {string} key
 * @param {{model:string, res:'1K'|'2K', prompt:string, images:string[], aspect?:string}} req images are data URLs
 * @returns {Promise<string>} the task id
 */
export async function startTask(key, { model, res, prompt, images, aspect }) {
	kieRequest(model, { prompt, imageUrls: images.map(() => 'check'), res, aspect }); // refuse a bad request before uploading
	const imageUrls = await Promise.all(images.map((i) => upload(key, i)));
	const data = await call(key, `${API}/jobs/createTask`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(kieRequest(model, { prompt, imageUrls, res, aspect }))
	});
	return /** @type {string} */ (data.taskId);
}

/** @param {string} key @param {string} id @returns {Promise<{state:'pending'|'success'|'fail', image?:string, error?:string}>} */
export async function readTask(key, id) {
	const r = parseRecord(await call(key, `${API}/jobs/recordInfo?taskId=${encodeURIComponent(id)}`));
	if (r.state !== 'success') return r.state === 'fail' ? { state: 'fail', error: r.error ?? 'failed' } : { state: 'pending' };
	const img = await fetch(r.urls[0]);
	if (!img.ok) return { state: 'fail', error: `could not download the result (HTTP ${img.status})` };
	const type = img.headers.get('content-type') || 'image/png';
	return { state: 'success', image: `data:${type};base64,${Buffer.from(await img.arrayBuffer()).toString('base64')}` };
}

/** Kie credits left on this key; throws when Kie refuses the key. @param {string} key */
export async function credits(key) {
	return /** @type {number} */ (await call(key, `${API}/chat/credit`));
}
