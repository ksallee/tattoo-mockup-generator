// The painted zone as a mask, from the paint layer's pixels. Pure.

/**
 * 255 where the paint layer has any paint, 0 elsewhere.
 * @param {ArrayLike<number>} rgba the paint layer's RGBA bytes
 * @param {number} width @param {number} height
 */
export function maskFromAlpha(rgba, width, height) {
	const m = new Uint8Array(width * height);
	for (let i = 0; i < m.length; i++) m[i] = rgba[i * 4 + 3] > 0 ? 255 : 0;
	return m;
}

/** Share of the pixels inside the zone, 0 to 1. @param {Uint8Array} mask */
export function maskArea(mask) {
	if (!mask.length) return 0;
	let n = 0;
	for (const v of mask) if (v) n++;
	return n / mask.length;
}

/** The middle of the painted pixels, in pixel coordinates; null when nothing is painted. @param {Uint8Array} mask @param {number} width @param {number} height */
export function centroid(mask, width, height) {
	let n = 0;
	let sx = 0;
	let sy = 0;
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++)
			if (mask[y * width + x]) {
				n++;
				sx += x;
				sy += y;
			}
	return n ? { x: sx / n, y: sy / n } : null;
}

/** The angle of a drag from `from` to `to` on screen: degrees clockwise from straight up, -180 to 180. @param {{x:number,y:number}} from @param {{x:number,y:number}} to */
export function dragAngle(from, to) {
	return (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
}
