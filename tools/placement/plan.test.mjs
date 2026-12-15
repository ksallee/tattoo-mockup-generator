import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { kieBody, jobsFor, creditsFor, usd, paintPrompt, styleFor, PROMPTS, PAINT_STYLES, CREDITS, RES } from './plan.mjs';

describe('kieBody', () => {
	it('sends the first image, the design and the mask to nano-banana-3', () => {
		const b = kieBody('v2', { first: 'P', design: 'D', mask: 'M' });
		expect(b.model).toBe('nano-banana-3');
		expect(b.input.image_input).toEqual(['P', 'D']);
		expect(b.input.mask_url).toBe('M');
		expect(b.input.aspect_ratio).toBe('auto');
		expect(b.input.background).toBe('auto');
		expect(b.input.prompt).toMatch(/pasted flat/);
	});

	it('sends no mask with the painted photo', () => {
		const b = kieBody('paint', { first: 'P', design: 'D' });
		expect(b.input.image_input).toEqual(['P', 'D']);
		expect('mask_url' in b.input).toBe(false);
		expect(b.input.prompt).toMatch(/magenta/);
	});

	it('refuses a variant it does not know', () => {
		expect(() => kieBody(/** @type {any} */ ('v3'), { first: 'P', design: 'D', mask: 'M' })).toThrow();
	});
});

describe('jobsFor', () => {
	it('makes one job per pair, variant and take, each key once', () => {
		fc.assert(
			fc.property(fc.uniqueArray(fc.stringMatching(/^[a-z]{1,8}$/), { maxLength: 12 }), fc.integer({ min: 1, max: 4 }), (ids, takes) => {
				const jobs = jobsFor(ids.map((id) => ({ id })), takes, ['v1', 'v2']);
				expect(jobs.length).toBe(ids.length * 2 * takes);
				expect(new Set(jobs.map((j) => j.key)).size).toBe(jobs.length);
				expect(creditsFor(jobs)).toBe(jobs.length * CREDITS[RES]);
			})
		);
	});

	it('sends the painted variant only unless told otherwise', () => {
		expect(jobsFor([{ id: 'a' }], 2).map((j) => j.key)).toEqual(['a/paint_1', 'a/paint_2']);
	});

	it('prices credits at half a cent', () => {
		expect(usd(288)).toBeCloseTo(1.44, 10);
	});
});

describe('paint styles', () => {
	it('keeps the control prompt word for word', () => {
		expect(paintPrompt('A')).toBe(PROMPTS.paint);
	});

	it('changes only the ink sentence', () => {
		for (const style of ['B', 'C', 'D']) {
			const p = paintPrompt(style);
			expect(p).toContain(PAINT_STYLES[style]);
			expect(p).not.toContain('showing through the ink');
			expect(p).toContain('Remove all the magenta paint');
			expect(p).toContain('Change nothing else in the photo.');
		}
	});

	it('gives each pair two different styles and each style the same share', () => {
		fc.assert(
			fc.property(fc.integer({ min: 1, max: 10 }), (rounds) => {
				const n = rounds * 6;
				const count = { A: 0, B: 0, C: 0, D: 0 };
				for (let i = 0; i < n; i++) {
					expect(styleFor(i, 1)).not.toBe(styleFor(i, 2));
					count[styleFor(i, 1)]++;
					count[styleFor(i, 2)]++;
				}
				expect(new Set(Object.values(count)).size).toBe(1);
			})
		);
	});

	it('styles a job by its place in the full list, not in a filtered one', () => {
		const jobs = jobsFor([{ id: 'g', index: 6 }], 2, ['paint']);
		expect(jobs.map((j) => j.style)).toEqual(['A', 'B']);
	});
});
