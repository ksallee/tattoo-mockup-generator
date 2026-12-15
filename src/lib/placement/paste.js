/**
 * The naive paste a user does before any AI: the design laid flat into the
 * zone, multiplied onto the skin so paper vanishes and ink darkens it.
 * Pure: works on RGBA arrays (ImageData in the browser, sharp raw in Node).
 *
 * @typedef {{width: number, height: number, data: Uint8ClampedArray}} Image
 * @typedef {import('./mask.js').Zone} Zone
 */

/**
 * The design, fitted inside the zone with its proportions kept and turned
 * with it, multiplied onto a copy of the photo.
 *
 * @param {Image} base
 * @param {Image} design
 * @param {Zone} zone
 * @returns {Image}
 */
export function pasteMultiply(base, design, zone) {
	const out = { width: base.width, height: base.height, data: new Uint8ClampedArray(base.data) };
	const scale = Math.min(zone.w / design.width, zone.h / design.height);
	const halfW = (design.width * scale) / 2;
	const halfH = (design.height * scale) / 2;
	const a = (zone.angle * Math.PI) / 180;
	const cos = Math.cos(a);
	const sin = Math.sin(a);

	// Only pixels within the turned design's bounding circle can change.
	const r = Math.hypot(halfW, halfH) + 1;
	const x0 = Math.max(0, Math.floor(zone.cx - r));
	const x1 = Math.min(base.width - 1, Math.ceil(zone.cx + r));
	const y0 = Math.max(0, Math.floor(zone.cy - r));
	const y1 = Math.min(base.height - 1, Math.ceil(zone.cy + r));

	for (let y = y0; y <= y1; y++) {
		for (let x = x0; x <= x1; x++) {
			const dx = x + 0.5 - zone.cx;
			const dy = y + 0.5 - zone.cy;
			// Undo the turn, then the scale: design pixel coordinates.
			const u = (dx * cos + dy * sin + halfW) / scale;
			const v = (-dx * sin + dy * cos + halfH) / scale;
			if (u < 0 || v < 0 || u >= design.width || v >= design.height) continue;
			const ink = sample(design, u - 0.5, v - 0.5);
			const i = (y * base.width + x) * 4;
			for (let c = 0; c < 3; c++) out.data[i + c] = Math.round((base.data[i + c] * ink[c]) / 255);
		}
	}
	return out;
}

/**
 * Bilinear sample, edges clamped. Transparent pixels count as white paper.
 *
 * @param {Image} img
 * @param {number} u
 * @param {number} v
 * @returns {number[]}
 */
function sample(img, u, v) {
	const xa = clamp(Math.floor(u), img.width - 1);
	const ya = clamp(Math.floor(v), img.height - 1);
	const xb = clamp(xa + 1, img.width - 1);
	const yb = clamp(ya + 1, img.height - 1);
	const fx = clamp01(u - Math.floor(u));
	const fy = clamp01(v - Math.floor(v));
	const out = [0, 0, 0];
	for (let c = 0; c < 3; c++) {
		const top = paper(img, xa, ya, c) * (1 - fx) + paper(img, xb, ya, c) * fx;
		const bottom = paper(img, xa, yb, c) * (1 - fx) + paper(img, xb, yb, c) * fx;
		out[c] = top * (1 - fy) + bottom * fy;
	}
	return out;
}

/** @param {Image} img @param {number} x @param {number} y @param {number} c */
function paper(img, x, y, c) {
	const i = (y * img.width + x) * 4;
	const alpha = img.data[i + 3] / 255;
	return 255 - alpha * (255 - img.data[i + c]);
}

/** @param {number} n @param {number} max */
const clamp = (n, max) => Math.max(0, Math.min(max, n));
/** @param {number} n */
const clamp01 = (n) => Math.max(0, Math.min(1, n));
