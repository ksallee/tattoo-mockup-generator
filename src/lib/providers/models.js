// The image models the app offers, where they run and what they cost there, and their Kie request bodies. Pure.
// Kie prices and fields read 15 Dec 2026 from kie.ai/nano-banana-3, kie.ai/seedream-5-5 and
// docs.kie.ai/market/google/nano-banana-3 (1 Kie credit = $0.005). Google prices from ai.google.dev/pricing.

/**
 * @typedef {'1K'|'2K'} Res
 * @typedef {'kie'|'google'} ProviderId
 * @typedef {{id:string, label:string, prices:Partial<Record<ProviderId, Record<Res,number>>>, maxPrompt:number, maxImages:number, placeTested:boolean}} Model
 */

/** Where the user's own key comes from. */
export const PROVIDERS = /** @type {const} */ ([
	{ id: 'kie', label: 'Kie.ai', keyUrl: 'https://kie.ai/api-key', placeholder: 'Your Kie API key', about: 'Pay as you go, about 40% under Google. Nano Banana 3 and Seedream 5.5.' },
	{ id: 'google', label: 'Google AI Studio', keyUrl: 'https://aistudio.google.com/apikey', placeholder: 'AIza…', about: 'Billed by Google on your AI Studio project. Nano Banana 3 only.' }
]);

/** @type {Model[]} */
export const MODELS = [
	// Placed the design inside a painted zone in 24 of 24 tries (issue #1, on Kie).
	{ id: 'nano-banana-3', label: 'Nano Banana 3', prices: { kie: { '1K': 0.02, '2K': 0.03 }, google: { '1K': 0.0336, '2K': 0.0504 } }, maxPrompt: 20000, maxImages: 14, placeTested: true },
	// The cheapest edit model with confirmed fields; never tested for placement. Not on Google.
	{ id: 'seedream-5.5', label: 'Seedream 5.5', prices: { kie: { '1K': 0.018, '2K': 0.0315 } }, maxPrompt: 5000, maxImages: 10, placeTested: false }
];

export const DEFAULT_MODEL = 'nano-banana-3';

/** @param {string} id */
export function modelById(id) {
	const m = MODELS.find((x) => x.id === id);
	if (!m) throw new Error(`unknown model ${id}`);
	return m;
}

/** The models a provider runs. @param {ProviderId} provider */
export const modelsFor = (provider) => MODELS.filter((m) => m.prices[provider]);

/** @param {string} id @param {Res} res @param {number} n @param {ProviderId} [provider] */
export function costUsd(id, res, n, provider = 'kie') {
	const m = modelById(id);
	const price = m.prices[provider];
	if (!price) throw new Error(`${m.label} is not on ${provider === 'google' ? 'Google' : provider}`);
	return price[res] * n;
}

/** Cents, plus a tenth of a cent when there is one: $0.06, $0.018. @param {number} usd */
export function formatUsd(usd) {
	const tenths = Math.round(usd * 1000);
	return '$' + (tenths % 10 ? (tenths / 1000).toFixed(3) : (tenths / 1000).toFixed(2));
}

/**
 * The createTask body. One image per task on both models.
 * @param {string} id
 * @param {{prompt:string, imageUrls?:string[], res:Res, aspect?:string}} args
 */
export function kieRequest(id, { prompt, imageUrls = [], res, aspect }) {
	const m = modelById(id);
	if (prompt.length > m.maxPrompt) throw new Error(`prompt too long for ${m.label}: ${prompt.length} of ${m.maxPrompt} characters`);
	if (imageUrls.length > m.maxImages) throw new Error(`${m.label} takes at most ${m.maxImages} images`);
	if (id === 'nano-banana-3') {
		return { model: 'nano-banana-3', input: { prompt, image_input: imageUrls, aspect_ratio: aspect ?? 'auto', resolution: res } };
	}
	// Seedream: text-to-image has no "auto" aspect.
	if (imageUrls.length) return { model: 'seedream/5-5-image-to-image', input: { prompt, image_urls: imageUrls, aspect_ratio: aspect ?? 'auto', size: res } };
	return { model: 'seedream/5-5-text-to-image', input: { prompt, aspect_ratio: aspect && aspect !== 'auto' ? aspect : '1:1', size: res } };
}

/**
 * A recordInfo `data` object as the app needs it.
 * @param {{state?:string, resultJson?:string|null, failCode?:string, failMsg?:string}} d
 * @returns {{state:'pending'|'success'|'fail', urls:string[], error:string|null}}
 */
export function parseRecord(d) {
	if (d.state === 'success') {
		/** @type {string[]} */
		let urls = [];
		try {
			urls = JSON.parse(d.resultJson || '{}').resultUrls ?? [];
		} catch {
			urls = [];
		}
		return urls.length ? { state: 'success', urls, error: null } : { state: 'fail', urls: [], error: 'Kie reported success but sent no image' };
	}
	if (d.state === 'fail') return { state: 'fail', urls: [], error: `${d.failMsg || 'Generation failed'}${d.failCode ? ` (${d.failCode})` : ''}` };
	return { state: 'pending', urls: [], error: null };
}
