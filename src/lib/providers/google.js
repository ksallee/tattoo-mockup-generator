// Nano Banana 3 on Google's Gemini API (generateContent): the request body and reading the reply. Pure.
// Fields from aistudio.google.com/api-reference/generate-content and /docs/image-generation, read 15 Dec 2026:
// model gemini-nano-banana-3; imageConfig.imageSize "1K"/"2K", imageConfig.aspectRatio (unset: the model follows
// the input images); up to 14 input images as inline_data; the image comes back in candidates[0].content.parts.
import { modelById } from './models.js';

const IDS = /** @type {Record<string, string>} */ ({ 'nano-banana-3': 'gemini-nano-banana-3' });

/** @param {string} dataUrl */
export function inlinePart(dataUrl) {
	const m = /^data:(image\/[\w.+-]+);base64,(.*)$/s.exec(dataUrl);
	if (!m) throw new Error('expected an image as a base64 data URL');
	return { inline_data: { mime_type: m[1], data: m[2] } };
}

/**
 * @param {string} model our model id
 * @param {{prompt:string, images:string[], res:'1K'|'2K', aspect?:string}} req images are data URLs, in the order the prompt numbers them
 */
export function googleRequest(model, { prompt, images, res, aspect }) {
	const m = modelById(model);
	const id = IDS[model];
	if (!id || !m.prices.google) throw new Error(`${m.label} is not on Google`);
	if (prompt.length > m.maxPrompt) throw new Error(`prompt too long for ${m.label} (${prompt.length} of ${m.maxPrompt})`);
	if (images.length > m.maxImages) throw new Error(`${m.label} takes at most ${m.maxImages} images`);
	/** @type {{imageSize: string, aspectRatio?: string}} */
	const imageConfig = { imageSize: res };
	if (aspect && aspect !== 'auto') imageConfig.aspectRatio = aspect;
	return {
		path: `models/${id}:generateContent`,
		body: {
			contents: [{ role: 'user', parts: [...images.map(inlinePart), { text: prompt }] }],
			generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig }
		}
	};
}

/** The image from a generateContent reply, as a data URL; throws with Google's reason when there is none. @param {any} r */
export function parseGoogle(r) {
	if (r?.promptFeedback?.blockReason) throw new Error(`Google blocked the prompt (${r.promptFeedback.blockReason})`);
	const c = r?.candidates?.[0];
	for (const p of c?.content?.parts ?? []) {
		const d = p.inlineData ?? p.inline_data;
		if (d?.data && !p.thought) return `data:${d.mimeType ?? d.mime_type ?? 'image/png'};base64,${d.data}`;
	}
	throw new Error(c?.finishReason && c.finishReason !== 'STOP' ? `Google returned no image (${c.finishReason})` : 'Google returned no image');
}

export const GOOGLE_API = 'https://generativelanguage.googleapis.com/v1beta';

/** Why Google refused a call, or null when it did not. @param {number} status @param {any} body */
export function googleFailure(status, body) {
	if (status < 400) return null;
	const said = body?.error?.message;
	if (status === 400 && /API key/i.test(said ?? '')) return 'Google refused this key';
	return `Google: ${said ?? `HTTP ${status}`}`;
}
