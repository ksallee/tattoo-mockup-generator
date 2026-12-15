import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { paperColour, findDesigns, rectFrom } from './sheet.js';

/** A w × h image filled with one colour. @param {number} w @param {number} h @param {number[]} rgb */
function blank(w, h, rgb = [255, 255, 255]) {
	const d = new Uint8ClampedArray(w * h * 4);
	for (let i = 0; i < w * h; i++) d.set([...rgb, 255], i * 4);
	return d;
}
/** @param {Uint8ClampedArray} d @param {number} w @param {{x:number,y:number,w:number,h:number}} r @param {number[]} rgb */
function fill(d, w, r, rgb = [20, 20, 20]) {
	for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) d.set([...rgb, 255], (y * w + x) * 4);
}
/** @param {{x:number,y:number,w:number,h:number}} outer @param {{x:number,y:number,w:number,h:number}} inner */
const contains = (outer, inner) => outer.x <= inner.x && outer.y <= inner.y && outer.x + outer.w >= inner.x + inner.w && outer.y + outer.h >= inner.y + inner.h;

describe('paperColour', () => {
	it('is the colour around the edge, whatever is drawn in the middle', () => {
		const d = blank(40, 30, [212, 184, 150]);
		fill(d, 40, { x: 10, y: 8, w: 20, h: 14 });
		expect(paperColour(d, 40, 30)).toEqual([212, 184, 150]);
	});
});

describe('findDesigns', () => {
	it('finds nothing on blank paper', () => {
		expect(findDesigns(blank(64, 64), 64, 64)).toEqual([]);
	});

	it('finds one box per design on a grid sheet, each holding its design, in reading order', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 3 }),
				fc.array(fc.record({ dx: fc.integer({ min: 0, max: 20 }), dy: fc.integer({ min: 0, max: 20 }), w: fc.integer({ min: 20, max: 50 }), h: fc.integer({ min: 20, max: 50 }) }), { minLength: 9, maxLength: 9 }),
				fc.constantFrom(...[[255, 255, 255], [245, 241, 232], [212, 184, 150], [31, 41, 55]]),
				(cols, rows, shapes, paper) => {
					const cell = 100;
					const W = cols * cell;
					const H = rows * cell;
					const d = blank(W, H, paper);
					const ink = paper[0] < 128 ? [240, 240, 240] : [20, 20, 20];
					/** @type {{x:number,y:number,w:number,h:number}[]} */
					const drawn = [];
					for (let r = 0; r < rows; r++)
						for (let c = 0; c < cols; c++) {
							const s = shapes[r * cols + c];
							const rect = { x: c * cell + 15 + s.dx, y: r * cell + 15 + s.dy, w: Math.min(s.w, 65 - s.dx), h: Math.min(s.h, 65 - s.dy) };
							fill(d, W, rect, ink);
							drawn.push(rect);
						}
					const found = findDesigns(d, W, H);
					expect(found).toHaveLength(drawn.length);
					found.forEach((box, i) => expect(contains(box, drawn[i])).toBe(true));
				}
			)
		);
	});

	it('keeps the strokes of one design together', () => {
		const d = blank(200, 200);
		fill(d, 200, { x: 50, y: 50, w: 40, h: 4 });
		fill(d, 200, { x: 50, y: 57, w: 40, h: 4 });
		fill(d, 200, { x: 93, y: 50, w: 4, h: 30 });
		expect(findDesigns(d, 200, 200)).toHaveLength(1);
	});

	it('keeps what sits inside a design with it, like a motif inside a ring', () => {
		const d = blank(300, 300);
		fill(d, 300, { x: 40, y: 40, w: 220, h: 8 });
		fill(d, 300, { x: 40, y: 252, w: 220, h: 8 });
		fill(d, 300, { x: 40, y: 40, w: 8, h: 220 });
		fill(d, 300, { x: 252, y: 40, w: 8, h: 220 });
		fill(d, 300, { x: 120, y: 120, w: 60, h: 60 });
		const found = findDesigns(d, 300, 300);
		expect(found).toHaveLength(1);
		expect(contains(found[0], { x: 40, y: 40, w: 220, h: 220 })).toBe(true);
	});

	it('ignores specks of dust', () => {
		const d = blank(200, 200);
		fill(d, 200, { x: 40, y: 40, w: 60, h: 60 });
		fill(d, 200, { x: 170, y: 170, w: 2, h: 2 });
		expect(findDesigns(d, 200, 200)).toHaveLength(1);
	});

	it('stays inside the image', () => {
		const d = blank(120, 80);
		fill(d, 120, { x: 0, y: 0, w: 30, h: 30 });
		fill(d, 120, { x: 90, y: 50, w: 30, h: 30 });
		for (const b of findDesigns(d, 120, 80)) {
			expect(b.x).toBeGreaterThanOrEqual(0);
			expect(b.y).toBeGreaterThanOrEqual(0);
			expect(b.x + b.w).toBeLessThanOrEqual(120);
			expect(b.y + b.h).toBeLessThanOrEqual(80);
		}
	});
});

describe('rectFrom', () => {
	it('is the box between two points, inside the image, whichever way it was dragged', () => {
		fc.assert(
			fc.property(fc.double({ min: -50, max: 250, noNaN: true }), fc.double({ min: -50, max: 250, noNaN: true }), fc.double({ min: -50, max: 250, noNaN: true }), fc.double({ min: -50, max: 250, noNaN: true }), (ax, ay, bx, by) => {
				const r = rectFrom({ x: ax, y: ay }, { x: bx, y: by }, 200, 150);
				expect(r).toEqual(rectFrom({ x: bx, y: by }, { x: ax, y: ay }, 200, 150));
				expect(r.x).toBeGreaterThanOrEqual(0);
				expect(r.y).toBeGreaterThanOrEqual(0);
				expect(r.w).toBeGreaterThanOrEqual(0);
				expect(r.h).toBeGreaterThanOrEqual(0);
				expect(r.x + r.w).toBeLessThanOrEqual(200);
				expect(r.y + r.h).toBeLessThanOrEqual(150);
			})
		);
	});
});
