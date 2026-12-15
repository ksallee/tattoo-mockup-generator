import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { maskFromAlpha, maskArea, centroid, dragAngle } from './zone.js';

describe('maskFromAlpha', () => {
	it('marks every pixel with paint on it, and nothing else', () => {
		fc.assert(
			fc.property(fc.uint8Array({ minLength: 4 * 12, maxLength: 4 * 12 }), (rgba) => {
				const m = maskFromAlpha(rgba, 4, 3);
				for (let i = 0; i < 12; i++) expect(m[i]).toBe(rgba[i * 4 + 3] > 0 ? 255 : 0);
			})
		);
	});
});

describe('maskArea', () => {
	it('is the share of the photo the zone covers', () => {
		expect(maskArea(new Uint8Array([255, 0, 0, 255]))).toBe(0.5);
		expect(maskArea(new Uint8Array(0))).toBe(0);
	});
});


describe('centroid', () => {
	it('is the middle of the painted pixels, or null when nothing is painted', () => {
		const m = new Uint8Array(4 * 3);
		expect(centroid(m, 4, 3)).toBeNull();
		m[1 * 4 + 1] = 255;
		m[1 * 4 + 3] = 255;
		expect(centroid(m, 4, 3)).toEqual({ x: 2, y: 1 });
	});
});

describe('dragAngle', () => {
	it('is degrees clockwise from straight up', () => {
		expect(dragAngle({ x: 0, y: 0 }, { x: 0, y: -5 })).toBeCloseTo(0);
		expect(dragAngle({ x: 0, y: 0 }, { x: 5, y: 0 })).toBeCloseTo(90);
		expect(dragAngle({ x: 0, y: 0 }, { x: 0, y: 5 })).toBeCloseTo(180);
		expect(dragAngle({ x: 0, y: 0 }, { x: -5, y: 0 })).toBeCloseTo(-90);
	});

	it('stays within a half turn either way', () => {
		fc.assert(
			fc.property(fc.double({ min: -100, max: 100, noNaN: true }), fc.double({ min: -100, max: 100, noNaN: true }), (x, y) => {
				const a = dragAngle({ x: 0, y: 0 }, { x, y });
				expect(a).toBeGreaterThanOrEqual(-180);
				expect(a).toBeLessThanOrEqual(180);
			})
		);
	});
});
