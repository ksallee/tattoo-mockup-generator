import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { MODELS, PROVIDERS, DEFAULT_MODEL, modelById, modelsFor, costUsd, formatUsd, kieRequest, parseRecord } from './models.js';

describe('models', () => {
	it('defaults to Nano Banana 3, the only model that passed the placement test', () => {
		expect(DEFAULT_MODEL).toBe('nano-banana-3');
		expect(MODELS.filter((m) => m.placeTested).map((m) => m.id)).toEqual(['nano-banana-3']);
	});

	it('refuses an unknown model', () => {
		expect(() => modelById('dall-e')).toThrow(/unknown model/);
	});
});

describe('cost', () => {
	it('prices Nano Banana 3 as Kie lists it', () => {
		expect(costUsd('nano-banana-3', '1K', 1)).toBeCloseTo(0.02);
		expect(costUsd('nano-banana-3', '2K', 2)).toBeCloseTo(0.06);
	});

	it('grows linearly with the number of images', () => {
		fc.assert(
			fc.property(fc.constantFrom(...MODELS.map((m) => m.id)), fc.constantFrom('1K', '2K'), fc.integer({ min: 0, max: 20 }), (id, res, n) => {
				expect(costUsd(id, res, n)).toBeCloseTo(n * costUsd(id, res, 1), 10);
			})
		);
	});

	it('writes cents, and a tenth of a cent only when there is one', () => {
		expect(formatUsd(0.06)).toBe('$0.06');
		expect(formatUsd(0.018)).toBe('$0.018');
		expect(formatUsd(0.063)).toBe('$0.063');
		expect(formatUsd(1.5)).toBe('$1.50');
		expect(formatUsd(0)).toBe('$0.00');
	});
});

describe('kieRequest', () => {
	it('sends Nano Banana 3 the prompt, the images and the resolution', () => {
		expect(kieRequest('nano-banana-3', { prompt: 'p', imageUrls: ['u1', 'u2'], res: '2K' })).toEqual({
			model: 'nano-banana-3',
			input: { prompt: 'p', image_input: ['u1', 'u2'], aspect_ratio: 'auto', resolution: '2K' }
		});
	});

	it('lets Nano Banana 3 work from text alone, with a fixed aspect', () => {
		expect(kieRequest('nano-banana-3', { prompt: 'p', res: '1K', aspect: '1:1' }).input).toEqual({ prompt: 'p', image_input: [], aspect_ratio: '1:1', resolution: '1K' });
	});

	it('uses Seedream image-to-image when there are images, text-to-image when not', () => {
		expect(kieRequest('seedream-5.5', { prompt: 'a prompt', imageUrls: ['u'], res: '2K' })).toEqual({
			model: 'seedream/5-5-image-to-image',
			input: { prompt: 'a prompt', image_urls: ['u'], aspect_ratio: 'auto', size: '2K' }
		});
		expect(kieRequest('seedream-5.5', { prompt: 'a prompt', res: '1K' })).toEqual({
			model: 'seedream/5-5-text-to-image',
			input: { prompt: 'a prompt', aspect_ratio: '1:1', size: '1K' }
		});
	});

	it('refuses a prompt past the model limit rather than cutting it', () => {
		expect(() => kieRequest('seedream-5.5', { prompt: 'x'.repeat(5001), res: '1K' })).toThrow(/too long/);
		expect(() => kieRequest('nano-banana-3', { prompt: 'x'.repeat(20001), res: '1K' })).toThrow(/too long/);
	});

	it('refuses more images than the model takes', () => {
		expect(() => kieRequest('nano-banana-3', { prompt: 'p', imageUrls: Array(15).fill('u'), res: '1K' })).toThrow(/images/);
	});
});

describe('parseRecord', () => {
	it('reads the waiting states as pending', () => {
		for (const state of ['waiting', 'queuing', 'generating']) expect(parseRecord({ state })).toEqual({ state: 'pending', urls: [], error: null });
	});

	it('reads the result urls on success', () => {
		expect(parseRecord({ state: 'success', resultJson: '{"resultUrls":["a","b"]}' })).toEqual({ state: 'success', urls: ['a', 'b'], error: null });
	});

	it('reports a failure with its code', () => {
		expect(parseRecord({ state: 'fail', failCode: '500', failMsg: 'The service is busy.' })).toEqual({ state: 'fail', urls: [], error: 'The service is busy. (500)' });
	});

	it('treats a success with no image as a failure', () => {
		expect(parseRecord({ state: 'success', resultJson: '' }).state).toBe('fail');
	});
});

describe('providers', () => {
	it('offers both models on Kie and only Nano Banana 3 on Google', () => {
		expect(modelsFor('kie').map((m) => m.id)).toEqual(['nano-banana-3', 'seedream-5.5']);
		expect(modelsFor('google').map((m) => m.id)).toEqual(['nano-banana-3']);
	});

	it('prices each model by where it runs, Kie when unsaid', () => {
		expect(costUsd('nano-banana-3', '2K', 2)).toBeCloseTo(0.06);
		expect(costUsd('nano-banana-3', '2K', 2, 'kie')).toBeCloseTo(0.06);
		expect(costUsd('nano-banana-3', '1K', 1, 'google')).toBeCloseTo(0.0336);
		expect(costUsd('nano-banana-3', '2K', 2, 'google')).toBeCloseTo(0.1008);
		expect(() => costUsd('seedream-5.5', '1K', 1, 'google')).toThrow(/not on Google/);
	});

	it('links each provider to the page that hands out keys', () => {
		expect(PROVIDERS.map((p) => p.id)).toEqual(['kie', 'google']);
		for (const p of PROVIDERS) expect(p.keyUrl).toMatch(/^https:\/\/[^ ]+$/);
	});
});
