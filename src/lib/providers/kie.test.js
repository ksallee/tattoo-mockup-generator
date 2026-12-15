import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { kieData, uploadBody } from './kie.js';

describe('kieData', () => {
	it('gives the data of a 200 answer', () => {
		expect(kieData({ code: 200, msg: 'success', data: { taskId: 't1' } })).toEqual({ taskId: 't1' });
		expect(kieData({ code: 200, data: 7601 })).toBe(7601);
	});

	it('says a refused key plainly', () => {
		expect(() => kieData({ code: 401, msg: 'Unauthorized – Authentication failed. Please check that your Authorization and Content-Type headers are correctly set.' })).toThrow(/^Kie refused this key$/);
	});

	it('passes any other refusal on with its code, as Kie answers HTTP 200 even then', () => {
		fc.assert(
			fc.property(fc.integer({ min: 300, max: 599 }).filter((c) => c !== 401), fc.string({ minLength: 1 }), (code, msg) => {
				expect(() => kieData({ code, msg })).toThrow(`(${code})`);
				expect(() => kieData({ code, msg })).toThrow(msg);
			})
		);
	});

	it('fails on an answer that is not Kie’s envelope', () => {
		expect(() => kieData(null)).toThrow(/no answer/);
	});
});

describe('uploadBody', () => {
	it('names the file by its type and keeps the data URL whole', () => {
		const png = 'data:image/png;base64,iVBOR';
		const jpg = 'data:image/jpeg;base64,/9j/';
		expect(uploadBody(png, 'a')).toEqual({ base64Data: png, uploadPath: 'tattoo-mockup', fileName: 'a.png' });
		expect(uploadBody(jpg, 'b').fileName).toBe('b.jpg');
		expect(uploadBody('data:image/webp;base64,UklG', 'c').fileName).toBe('c.webp');
	});
});
