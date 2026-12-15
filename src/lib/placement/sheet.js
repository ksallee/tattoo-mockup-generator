// Find the separate designs on a flash sheet, so one can be cut out and placed. Pure; works on RGBA pixels.
// The paper is the colour around the edge; ink is anything far from it; strokes closer than a small gap
// belong to the same design.

/** @typedef {{x:number, y:number, w:number, h:number}} Box */

/** The paper colour: the median of the pixels along the image's edge. @param {Uint8ClampedArray} rgba @param {number} w @param {number} h */
export function paperColour(rgba, w, h) {
	/** @type {number[][]} */
	const ch = [[], [], []];
	const take = (/** @type {number} */ x, /** @type {number} */ y) => {
		const i = (y * w + x) * 4;
		for (let c = 0; c < 3; c++) ch[c].push(rgba[i + c]);
	};
	for (let x = 0; x < w; x++) {
		take(x, 0);
		take(x, h - 1);
	}
	for (let y = 1; y < h - 1; y++) {
		take(0, y);
		take(w - 1, y);
	}
	return ch.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
}

/** Grow a 0/1 mask by r pixels in each direction (a square max filter, separable). @param {Uint8Array} m @param {number} w @param {number} h @param {number} r */
function dilate(m, w, h, r) {
	if (r < 1) return m;
	const tmp = new Uint8Array(w * h);
	const out = new Uint8Array(w * h);
	for (let y = 0; y < h; y++) {
		let count = 0;
		for (let x = 0; x < Math.min(r, w); x++) count += m[y * w + x];
		for (let x = 0; x < w; x++) {
			if (x + r < w) count += m[y * w + x + r];
			if (x - r - 1 >= 0) count -= m[y * w + x - r - 1];
			tmp[y * w + x] = count > 0 ? 1 : 0;
		}
	}
	for (let x = 0; x < w; x++) {
		let count = 0;
		for (let y = 0; y < Math.min(r, h); y++) count += tmp[y * w + x];
		for (let y = 0; y < h; y++) {
			if (y + r < h) count += tmp[(y + r) * w + x];
			if (y - r - 1 >= 0) count -= tmp[(y - r - 1) * w + x];
			out[y * w + x] = count > 0 ? 1 : 0;
		}
	}
	return out;
}

/**
 * One box per design, in reading order (rows top to bottom, then left to right).
 * @param {Uint8ClampedArray} rgba
 * @param {number} w
 * @param {number} h
 * @param {{tolerance?: number, gap?: number, minArea?: number, pad?: number}} [o]
 *   tolerance: how far from the paper colour a pixel must be to count as ink (0–255);
 *   gap, pad: shares of the image's long side; minArea: share of the image's area a design's box must cover.
 * @returns {Box[]}
 */
export function findDesigns(rgba, w, h, { tolerance = 40, gap = 0.015, minArea = 0.002, pad = 0.01 } = {}) {
	const paper = paperColour(rgba, w, h);
	const ink = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) {
		const j = i * 4;
		const far = Math.max(Math.abs(rgba[j] - paper[0]), Math.abs(rgba[j + 1] - paper[1]), Math.abs(rgba[j + 2] - paper[2]));
		ink[i] = far > tolerance ? 1 : 0;
	}
	const long = Math.max(w, h);
	const grown = dilate(ink, w, h, Math.ceil(gap * long));

	// Label the grown mask; each label is one design.
	const label = new Int32Array(w * h).fill(-1);
	const stack = new Int32Array(w * h);
	let labels = 0;
	for (let s = 0; s < w * h; s++) {
		if (!grown[s] || label[s] !== -1) continue;
		let top = 0;
		stack[top++] = s;
		label[s] = labels;
		while (top) {
			const p = stack[--top];
			const x = p % w;
			const y = (p / w) | 0;
			for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
				if (q >= 0 && grown[q] && label[q] === -1) {
					label[q] = labels;
					stack[top++] = q;
				}
			}
		}
		labels++;
	}

	// The box of each design's own ink, not of the grown mask.
	const x0 = new Array(labels).fill(Infinity);
	const y0 = new Array(labels).fill(Infinity);
	const x1 = new Array(labels).fill(-1);
	const y1 = new Array(labels).fill(-1);
	for (let p = 0; p < w * h; p++) {
		if (!ink[p]) continue;
		const l = label[p];
		const x = p % w;
		const y = (p / w) | 0;
		if (x < x0[l]) x0[l] = x;
		if (y < y0[l]) y0[l] = y;
		if (x > x1[l]) x1[l] = x;
		if (y > y1[l]) y1[l] = y;
	}
	/** @type {Box[]} */
	const raw = [];
	for (let l = 0; l < labels; l++) if (x1[l] >= 0) raw.push({ x: x0[l], y: y0[l], w: x1[l] - x0[l] + 1, h: y1[l] - y0[l] + 1 });
	const p = Math.round(pad * long);
	const boxes = mergeNested(raw)
		.filter((b) => b.w * b.h >= minArea * w * h)
		.map((b) => {
			const x = Math.max(0, b.x - p);
			const y = Math.max(0, b.y - p);
			return { x, y, w: Math.min(w, b.x + b.w + p) - x, h: Math.min(h, b.y + b.h + p) - y };
		});
	return readingOrder(boxes);
}

/** Join boxes that mostly overlap (at least half of the smaller one): a motif inside a ring is one design. @param {Box[]} boxes */
function mergeNested(boxes) {
	const out = [...boxes];
	for (let merged = true; merged; ) {
		merged = false;
		outer: for (let i = 0; i < out.length; i++)
			for (let j = i + 1; j < out.length; j++) {
				const a = out[i];
				const b = out[j];
				const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
				const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
				if (ix * iy * 2 < Math.min(a.w * a.h, b.w * b.h)) continue;
				const x = Math.min(a.x, b.x);
				const y = Math.min(a.y, b.y);
				out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
				out.splice(j, 1);
				merged = true;
				break outer;
			}
	}
	return out;
}

/** Rows top to bottom (a box joins a row when it starts above the row's bottom), each row left to right. @param {Box[]} boxes */
function readingOrder(boxes) {
	/** @type {{bottom:number, items:Box[]}[]} */
	const rows = [];
	for (const b of [...boxes].sort((a, c) => a.y - c.y)) {
		const row = rows.at(-1);
		if (row && b.y < row.bottom) {
			row.items.push(b);
			row.bottom = Math.max(row.bottom, b.y + b.h);
		} else rows.push({ bottom: b.y + b.h, items: [b] });
	}
	return rows.flatMap((r) => r.items.sort((a, c) => a.x - c.x));
}

/** The box between two points, clamped to a w × h image. @param {{x:number,y:number}} a @param {{x:number,y:number}} b @param {number} w @param {number} h @returns {Box} */
export function rectFrom(a, b, w, h) {
	const clamp = (/** @type {number} */ v, /** @type {number} */ max) => Math.min(max, Math.max(0, v));
	const x = clamp(Math.min(a.x, b.x), w);
	const y = clamp(Math.min(a.y, b.y), h);
	return { x, y, w: clamp(Math.max(a.x, b.x), w) - x, h: clamp(Math.max(a.y, b.y), h) - y };
}
