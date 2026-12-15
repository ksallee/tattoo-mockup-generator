/**
 * How much an edit changed the photo where it was told not to.
 * Pure: two same-size RGBA arrays and the zone mask.
 *
 * @typedef {import('./paste.js').Image} Image
 */

/** A pixel counts as changed when a channel moved more than this (JPEG-level noise stays under it). */
export const CHANGED_ABOVE = 24;

/**
 * Over the pixels outside the mask (mask value 0): the mean absolute change
 * per RGB channel, 0–255, and the share of pixels that visibly changed.
 *
 * @param {Image} a
 * @param {Image} b
 * @param {Uint8Array} mask
 * @returns {{mean: number, changed: number}}
 */
export function driftOutside(a, b, mask) {
	if (a.width !== b.width || a.height !== b.height) throw new Error('driftOutside: sizes differ');
	let sum = 0;
	let changed = 0;
	let pixels = 0;
	for (let p = 0; p < mask.length; p++) {
		if (mask[p] !== 0) continue;
		const i = p * 4;
		let most = 0;
		for (let c = 0; c < 3; c++) {
			const d = Math.abs(a.data[i + c] - b.data[i + c]);
			sum += d;
			if (d > most) most = d;
		}
		if (most > CHANGED_ABOVE) changed++;
		pixels++;
	}
	if (pixels === 0) return { mean: 0, changed: 0 };
	return { mean: sum / (pixels * 3), changed: changed / pixels };
}
