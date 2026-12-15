// Nano Banana 3 on Google's Gemini API, with the user's own key. One call returns the finished image.
import { googleRequest, parseGoogle } from '$lib/providers/google.js';

const API = 'https://generativelanguage.googleapis.com/v1beta';

/** @param {string} key @param {string} path @param {RequestInit} [init] */
async function call(key, path, init = {}) {
	const res = await fetch(`${API}/${path}`, { ...init, headers: { 'x-goog-api-key': key, 'content-type': 'application/json', ...init.headers } });
	const body = await res.json().catch(() => null);
	if (res.status === 400 && /API key/i.test(body?.error?.message ?? '')) throw new Error('Google refused this key');
	if (!res.ok) throw new Error(`Google: ${body?.error?.message ?? `HTTP ${res.status}`}`);
	return body;
}

/**
 * @param {string} key
 * @param {{model:string, res:'1K'|'2K', prompt:string, images:string[], aspect?:string}} req images are data URLs
 * @returns {Promise<string>} the image as a data URL
 */
export async function generate(key, { model, res, prompt, images, aspect }) {
	const r = googleRequest(model, { prompt, images, res, aspect });
	return parseGoogle(await call(key, r.path, { method: 'POST', body: JSON.stringify(r.body) }));
}

/** Throws when Google refuses the key. Google does not say how much is left. @param {string} key */
export async function check(key) {
	await call(key, 'models/gemini-nano-banana-3');
	return { credits: null };
}
