import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { googleRequest, parseGoogle, inlinePart, googleFailure } from './google.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const JPG = 'data:image/jpeg;base64,/9j/4AAQ';

describe('inlinePart', () => {
	it('splits a data URL into its type and base64', () => {
		expect(inlinePart(JPG)).toEqual({ inline_data: { mime_type: 'image/jpeg', data: '/9j/4AAQ' } });
	});

	it('refuses anything that is not a base64 image data URL', () => {
		expect(() => inlinePart('https://example.com/a.png')).toThrow(/image/);
	});
});

describe('googleRequest', () => {
	it('sends Nano Banana 3 the images in order, then the prompt, at the chosen size', () => {
		const r = googleRequest('nano-banana-3', { prompt: 'Image 1 is a photo.', images: [JPG, PNG], res: '2K', aspect: '3:4' });
		expect(r.path).toBe('models/gemini-nano-banana-3:generateContent');
		expect(r.body.contents[0].parts).toEqual([inlinePart(JPG), inlinePart(PNG), { text: 'Image 1 is a photo.' }]);
		expect(r.body.generationConfig).toEqual({ responseModalities: ['TEXT', 'IMAGE'], imageConfig: { imageSize: '2K', aspectRatio: '3:4' } });
	});

	it('leaves the shape to the model when the aspect is auto or unset', () => {
		for (const aspect of ['auto', undefined]) {
			const r = googleRequest('nano-banana-3', { prompt: 'x', images: [JPG], res: '1K', aspect });
			expect(r.body.generationConfig.imageConfig).toEqual({ imageSize: '1K' });
		}
	});

	it('refuses a model Google does not run, too many images, or a prompt past the limit', () => {
		expect(() => googleRequest('seedream-5.5', { prompt: 'x', images: [], res: '1K' })).toThrow(/not on Google/);
		expect(() => googleRequest('nano-banana-3', { prompt: 'x', images: Array(15).fill(JPG), res: '1K' })).toThrow(/14 images/);
		expect(() => googleRequest('nano-banana-3', { prompt: 'x'.repeat(20001), images: [], res: '1K' })).toThrow(/too long/);
	});
});

describe('parseGoogle', () => {
	const img = (/** @type {string} */ data, extra = {}) => ({ inlineData: { mimeType: 'image/png', data }, ...extra });

	it('returns the first image that is not a thought, as a data URL', () => {
		const r = { candidates: [{ content: { parts: [{ text: 'here' }, img('THOUGHT', { thought: true }), img('FINAL')] }, finishReason: 'STOP' }] };
		expect(parseGoogle(r)).toBe('data:image/png;base64,FINAL');
	});

	it('says why when the prompt was blocked', () => {
		expect(() => parseGoogle({ promptFeedback: { blockReason: 'SAFETY' } })).toThrow(/blocked.*SAFETY/);
	});

	it('says why when no image came back', () => {
		fc.assert(
			fc.property(fc.constantFrom('IMAGE_SAFETY', 'IMAGE_PROHIBITED_CONTENT', 'IMAGE_OTHER', 'IMAGE_RECITATION', 'NO_IMAGE', 'PROHIBITED_CONTENT'), (reason) => {
				expect(() => parseGoogle({ candidates: [{ content: { parts: [{ text: 'sorry' }] }, finishReason: reason }] })).toThrow(new RegExp(reason));
			})
		);
		expect(() => parseGoogle({})).toThrow(/no image/);
	});
});

describe('googleFailure', () => {
	it('is nothing on success', () => {
		expect(googleFailure(200, { candidates: [] })).toBeNull();
	});

	it('says a refused key plainly', () => {
		expect(googleFailure(400, { error: { message: 'API key not valid. Please pass a valid API key.' } })).toBe('Google refused this key');
	});

	it('passes Google’s own words on, or the status', () => {
		expect(googleFailure(429, { error: { message: 'Resource has been exhausted' } })).toBe('Google: Resource has been exhausted');
		expect(googleFailure(503, null)).toBe('Google: HTTP 503');
	});
});
