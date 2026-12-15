import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { zoneCorners, polygonMask } from './mask.js';
import { pasteMultiply } from './paste.js';
import { driftOutside } from './drift.js';

/** @param {number} width @param {number} height @param {number[]} rgba */
const solid = (width, height, rgba) => {
	const data = new Uint8ClampedArray(width * height * 4);
	for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
	return { width, height, data };
};
/** @param {{width:number,data:Uint8ClampedArray}} img @param {number} x @param {number} y */
const px = (img, x, y) => Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));

/** @param {number} width @param {number} height */
const imageArb = (width, height) =>
	fc
		.uint8Array({ minLength: width * height * 4, maxLength: width * height * 4 })
		.map((a) => ({ width, height, data: new Uint8ClampedArray(a) }));

describe('zoneCorners', () => {
	it('gives an upright zone its four corners, clockwise from top left', () => {
		expect(zoneCorners({ cx: 10, cy: 20, w: 8, h: 4, angle: 0 })).toEqual([
			[6, 18],
			[14, 18],
			[14, 22],
			[6, 22]
		]);
	});

	it('keeps the centre wherever the zone turns', () => {
		fc.assert(
			fc.property(fc.double({ min: -360, max: 360, noNaN: true }), (angle) => {
				const c = zoneCorners({ cx: 50, cy: 40, w: 30, h: 10, angle });
				const mx = c.reduce((s, p) => s + p[0], 0) / 4;
				const my = c.reduce((s, p) => s + p[1], 0) / 4;
				expect(mx).toBeCloseTo(50, 9);
				expect(my).toBeCloseTo(40, 9);
			})
		);
	});
});

describe('polygonMask', () => {
	it('marks the pixels whose centres fall inside', () => {
		const m = polygonMask(10, 10, [
			[2, 2],
			[6, 2],
			[6, 5],
			[2, 5]
		]);
		expect(m.reduce((s, v) => s + (v === 255 ? 1 : 0), 0)).toBe(12);
		expect(m[2 * 10 + 2]).toBe(255);
		expect(m[5 * 10 + 6]).toBe(0);
	});

	it('holds only 0 and 255, and a polygon over the whole image marks all of it', () => {
		fc.assert(
			fc.property(fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 30 }), (w, h) => {
				const m = polygonMask(w, h, [
					[-1, -1],
					[w + 1, -1],
					[w + 1, h + 1],
					[-1, h + 1]
				]);
				expect(m.length).toBe(w * h);
				expect(m.every((v) => v === 255)).toBe(true);
			})
		);
	});
});

describe('pasteMultiply', () => {
	const zone = { cx: 10, cy: 10, w: 8, h: 8, angle: 0 };

	it('leaves the photo as it was when the design is blank paper', () => {
		fc.assert(
			fc.property(imageArb(20, 20), fc.double({ min: 0, max: 360, noNaN: true }), (base, angle) => {
				const out = pasteMultiply(base, solid(5, 5, [255, 255, 255, 255]), { ...zone, angle });
				expect(Array.from(out.data)).toEqual(Array.from(base.data));
			})
		);
	});

	it('inks the middle of the zone and nothing outside it', () => {
		const base = solid(20, 20, [200, 150, 120, 255]);
		const out = pasteMultiply(base, solid(4, 4, [0, 0, 0, 255]), zone);
		expect(px(out, 10, 10)).toEqual([0, 0, 0, 255]);
		expect(px(out, 1, 1)).toEqual([200, 150, 120, 255]);
		expect(px(base, 10, 10)).toEqual([200, 150, 120, 255]);
	});

	it('treats transparent design pixels as paper', () => {
		const base = solid(20, 20, [200, 150, 120, 255]);
		const out = pasteMultiply(base, solid(4, 4, [0, 0, 0, 0]), zone);
		expect(px(out, 10, 10)).toEqual([200, 150, 120, 255]);
	});

	it('fits the design inside the zone, keeping its proportions', () => {
		const base = solid(40, 40, [255, 255, 255, 255]);
		// A 2:1 design in a square zone: it fills the width and half the height.
		const out = pasteMultiply(base, solid(20, 10, [0, 0, 0, 255]), { cx: 20, cy: 20, w: 20, h: 20, angle: 0 });
		expect(px(out, 12, 20)[0]).toBe(0);
		expect(px(out, 20, 13)[0]).toBe(255);
	});
});

describe('driftOutside', () => {
	it('is zero for the same image', () => {
		fc.assert(
			fc.property(imageArb(6, 6), (a) => {
				expect(driftOutside(a, a, new Uint8Array(36))).toEqual({ mean: 0, changed: 0 });
			})
		);
	});

	it('ignores what changed inside the mask', () => {
		const a = solid(4, 4, [10, 10, 10, 255]);
		const b = solid(4, 4, [10, 10, 10, 255]);
		b.data.set([250, 250, 250, 255], 0);
		const mask = new Uint8Array(16);
		mask[0] = 255;
		expect(driftOutside(a, b, mask)).toEqual({ mean: 0, changed: 0 });
	});

	it('counts what changed outside the mask', () => {
		const a = solid(2, 1, [10, 10, 10, 255]);
		const b = solid(2, 1, [10, 10, 10, 255]);
		b.data.set([70, 70, 70, 255], 4);
		expect(driftOutside(a, b, new Uint8Array(2))).toEqual({ mean: 30, changed: 0.5 });
	});

	it('is the same both ways', () => {
		fc.assert(
			fc.property(imageArb(5, 5), imageArb(5, 5), (a, b) => {
				expect(driftOutside(a, b, new Uint8Array(25))).toEqual(driftOutside(b, a, new Uint8Array(25)));
			})
		);
	});
});

import { paintZone } from './mask.js';

describe('paintZone', () => {
	const base = solid(10, 10, [100, 100, 100, 255]);
	const mask = polygonMask(10, 10, [
		[2, 2],
		[8, 2],
		[8, 8],
		[2, 8]
	]);

	it('leaves everything outside the zone as it was', () => {
		fc.assert(
			fc.property(imageArb(10, 10), (img) => {
				const out = paintZone(img, mask, { color: [255, 0, 255], alpha: 0.5, edge: 1 });
				for (let p = 0; p < 100; p++) if (!mask[p]) expect(px(out, p % 10, Math.floor(p / 10))).toEqual(px(img, p % 10, Math.floor(p / 10)));
			})
		);
	});

	it('tints the inside and draws a solid edge', () => {
		const out = paintZone(base, mask, { color: [255, 0, 255], alpha: 0.5, edge: 1 });
		expect(px(out, 5, 5)).toEqual([178, 50, 178, 255]);
		expect(px(out, 2, 5)).toEqual([255, 0, 255, 255]);
	});
});
