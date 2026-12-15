/**
 * The zone a user marks on a photo, as a rotated rectangle, and its mask.
 * Pure: no I/O, works on plain arrays so the browser and Node share it.
 *
 * @typedef {{cx: number, cy: number, w: number, h: number, angle: number}} Zone
 *   Centre, size in pixels, and turn in degrees, clockwise on screen.
 * @typedef {[number, number]} Point
 */

/**
 * Corners of the zone, clockwise from the top left of the unturned rectangle.
 *
 * @param {Zone} zone
 * @returns {Point[]}
 */
export function zoneCorners({ cx, cy, w, h, angle }) {
	const a = (angle * Math.PI) / 180;
	const cos = Math.cos(a);
	const sin = Math.sin(a);
	/** @type {Point[]} */
	const local = [
		[-w / 2, -h / 2],
		[w / 2, -h / 2],
		[w / 2, h / 2],
		[-w / 2, h / 2]
	];
	return local.map(([x, y]) => [cx + x * cos - y * sin, cy + x * sin + y * cos]);
}

/**
 * 255 for every pixel whose centre is inside the polygon, 0 elsewhere
 * (even-odd rule, so any simple polygon a user paints works).
 *
 * @param {number} width
 * @param {number} height
 * @param {Point[]} points
 * @returns {Uint8Array}
 */
export function polygonMask(width, height, points) {
	const mask = new Uint8Array(width * height);
	const n = points.length;
	for (let y = 0; y < height; y++) {
		const py = y + 0.5;
		/** @type {number[]} */
		const xs = [];
		for (let i = 0, j = n - 1; i < n; j = i++) {
			const [xi, yi] = points[i];
			const [xj, yj] = points[j];
			if (yi > py !== yj > py) xs.push(xi + ((py - yi) / (yj - yi)) * (xj - xi));
		}
		xs.sort((a, b) => a - b);
		for (let k = 0; k + 1 < xs.length; k += 2) {
			// Pixel x is inside when its centre x + 0.5 lies in [xs[k], xs[k+1]).
			const from = Math.max(0, Math.ceil(xs[k] - 0.5));
			const to = Math.min(width - 1, Math.ceil(xs[k + 1] - 0.5) - 1);
			for (let x = from; x <= to; x++) mask[y * width + x] = 255;
		}
	}
	return mask;
}

/**
 * The zone as a user paints it on the photo: a tint inside, a solid edge
 * `edge` pixels wide, so the model sees both the area and its border.
 * Pixels outside the mask are untouched.
 *
 * @param {{width: number, height: number, data: Uint8ClampedArray}} base
 * @param {Uint8Array} mask
 * @param {{color: number[], alpha: number, edge: number}} paint
 */
export function paintZone(base, mask, { color, alpha, edge }) {
	const { width, height } = base;
	const out = { width, height, data: new Uint8ClampedArray(base.data) };
	/** @param {number} x @param {number} y */
	const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] !== 0;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (!inside(x, y)) continue;
			let onEdge = false;
			for (let dy = -edge; dy <= edge && !onEdge; dy++)
				for (let dx = -edge; dx <= edge && !onEdge; dx++) if (!inside(x + dx, y + dy)) onEdge = true;
			const i = (y * width + x) * 4;
			for (let c = 0; c < 3; c++)
				out.data[i + c] = onEdge ? color[c] : Math.round(base.data[i + c] * (1 - alpha) + color[c] * alpha);
		}
	}
	return out;
}
