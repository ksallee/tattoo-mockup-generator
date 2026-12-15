// The pure half of the placement test runner: prompts, Kie request bodies, costs.

/** Credits per nano-banana-3 image on Kie (https://kie.ai/nano-banana-3, read 15 Dec 2026). 1 credit = 0.005 USD. */
export const CREDITS = { '1K': 4, '2K': 6, '4K': 9 };
export const RES = '2K';
export const TAKES = 2;

/**
 * v1: the photo untouched; the model places the design itself inside the mask.
 * v2: the design already pasted flat into the zone; the model only makes it ink in skin.
 */
/** @type {Record<'v1'|'v2'|'paint', string>} */
export const PROMPTS = {
	v1: 'Image 1 is a photo of a person. Image 2 is a tattoo design on white paper. Inside the masked area only, put the design from image 2 on the skin as a real, healed tattoo: copy its lines, shapes, lettering and colours exactly, sized to fill the area with its longer side along the longer side of the area, wrapping around the curve of the body, with the skin texture and the light of the photo showing through the ink. Leave the white paper out. Change nothing outside the masked area.',
	v2: 'Image 1 is a photo of a person with a tattoo design pasted flat on the skin inside the masked area. Image 2 is the same design on paper. Make it a real, healed tattoo in the skin: keep its lines, shapes, lettering and colours exactly as in image 2, wrapping around the curve of the body, with the skin texture and the light of the photo showing through the ink. Change nothing outside the masked area.',
	paint:
		'Image 1 is a photo of a person. The area painted in translucent magenta with a solid magenta outline marks where a tattoo goes. Image 2 is a tattoo design on white paper. Put the design from image 2 inside the painted area as a real, healed tattoo: copy its lines, shapes, lettering and colours exactly, sized to fill the area with its longer side along the longer side of the area, wrapping around the curve of the body, with the skin texture and the light of the photo showing through the ink. Remove all the magenta paint and its outline: the skin around the tattoo looks natural. Leave the white paper out. Change nothing else in the photo.'
};
/**
 * How the ink sits in the skin: the one sentence the four paint styles change (Kevin, 15 Dec 2026: the first
 * result looked "a bit too crisp and pasted in"). A is the control, the prompt behind hand-swallow/paint_1.
 */
export const PAINT_STYLES = {
	A: null,
	B: "It is a healed tattoo a few years old: the ink has settled into the skin, its edges are very slightly soft, the colours a little muted by the skin, and the skin's pores, fine creases and hairs show through and over the ink.",
	C: 'It is a fresh tattoo photographed right after the session: the lines are crisp, the skin around them is slightly red and raised, and a thin sheen of ointment catches the light across the tattoo.',
	D: 'It must look photographed with the same camera as the rest of the picture: the same sharpness, focus, grain and noise as the skin around it, the light and shadows of the photo falling across the ink, and the ink following every bump of the skin, the veins, tendons and creases.'
};
/** Each pair's two takes use two different styles; over 12 pairs each style runs 6 times and each two styles meet twice. */
export const SCHEDULE = [['A', 'B'], ['C', 'D'], ['B', 'C'], ['D', 'A'], ['A', 'C'], ['B', 'D']];
/** @param {number} pairIndex @param {number} take */
export const styleFor = (pairIndex, take) => /** @type {keyof typeof PAINT_STYLES} */ (SCHEDULE[pairIndex % SCHEDULE.length][(take - 1) % 2]);

/** @param {keyof typeof PAINT_STYLES} style */
export function paintPrompt(style) {
	const sentence = PAINT_STYLES[style];
	if (sentence === undefined) throw new Error(`unknown style ${style}`);
	if (sentence === null) return PROMPTS.paint;
	return PROMPTS.paint
		.replace('as a real, healed tattoo:', 'as a real tattoo:')
		.replace(', with the skin texture and the light of the photo showing through the ink.', `. ${sentence}`);
}

/** v1 and v2 send a mask; paint sends the zone painted on the photo, no mask. */
export const VARIANTS = /** @type {const} */ (['v1', 'v2', 'paint']);
export const MASKED = new Set(['v1', 'v2']);
/**
 * paint: Kie's nano-banana-3 fails every masked request with a 500 "service is busy", API and playground alike,
 * while the same request without a mask works (Kevin, 15 Dec 2026). Google's docs list marks drawn on the image
 * as the other way to target an area. v2 only where v1 placed and wrapped well but redrew the design.
 */
/** @type {('v1'|'v2'|'paint')[]} */
export const DEFAULT_VARIANTS = ['paint'];

/**
 * @param {'v1'|'v2'|'paint'} variant
 * @param {{first: string, design: string, mask?: string}} urls  first: the photo (v1), the paste (v2) or the painted photo (paint)
 * @param {keyof typeof PAINT_STYLES} [style]
 */
export function kieBody(variant, urls, style = 'A') {
	if (!PROMPTS[variant]) throw new Error(`unknown variant ${variant}`);
	if (!MASKED.has(variant))
		return { model: 'nano-banana-3', input: { prompt: paintPrompt(style), image_input: [urls.first, urls.design], aspect_ratio: 'auto', background: 'auto', resolution: RES } };
	return {
		model: 'nano-banana-3',
		input: {
			prompt: PROMPTS[variant],
			image_input: [urls.first, urls.design],
			mask_url: urls.mask,
			// With mask_url both must be "auto" (docs.kie.ai/market/google/nano-banana-3, read 15 Dec 2026);
			// leaving them out failed three times with a 500 "service is busy" after 9 s.
			aspect_ratio: 'auto',
			background: 'auto',
			resolution: RES
		}
	};
}

/**
 * Every job of a run: pair × variant × take, in send order. A pair's `index` is its place in pairs.json.
 * @param {{id: string, index?: number}[]} pairs @param {number} [takes] @param {('v1'|'v2'|'paint')[]} [variants]
 */
export function jobsFor(pairs, takes = TAKES, variants = DEFAULT_VARIANTS) {
	return pairs.flatMap((p, n) => variants.flatMap((variant) => Array.from({ length: takes }, (_, i) => ({ pair: p.id, variant, take: i + 1, key: `${p.id}/${variant}_${i + 1}`, ...(variant === 'paint' ? { style: styleFor(p.index ?? n, i + 1) } : {}) }))));
}

/** @param {unknown[]} jobs */
export const creditsFor = (jobs) => jobs.length * CREDITS[RES];
/** @param {number} credits */
export const usd = (credits) => credits * 0.005;
