import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { startReply, pollReply, reason } from './replies.js';

describe('reason', () => {
	it('reads our own {error}, SvelteKit’s {message}, or falls back to the status', () => {
		expect(reason(502, { error: 'Kie refused this key' })).toBe('Kie refused this key');
		expect(reason(401, { message: 'Add your API key in Settings.' })).toBe('Add your API key in Settings.');
		expect(reason(500, null)).toBe('the server answered HTTP 500');
	});
});

describe('startReply', () => {
	it('gives the image (Google) or the task to poll (Kie)', () => {
		expect(startReply(200, { image: 'data:x' })).toEqual({ image: 'data:x' });
		expect(startReply(200, { taskId: 't1' })).toEqual({ taskId: 't1' });
	});

	it('fails with the server’s own words on any error status', () => {
		fc.assert(
			fc.property(fc.integer({ min: 400, max: 599 }), fc.string({ minLength: 1 }), (status, msg) => {
				expect(() => startReply(status, { message: msg })).toThrow(msg);
				expect(() => startReply(status, { error: msg })).toThrow(msg);
			})
		);
	});

	it('fails when a success carries neither', () => {
		expect(() => startReply(200, {})).toThrow(/nothing came back/);
	});
});

describe('pollReply', () => {
	it('reads the three states', () => {
		expect(pollReply(200, { state: 'pending' })).toEqual({ state: 'pending' });
		expect(pollReply(200, { state: 'success', image: 'data:x' })).toEqual({ state: 'success', image: 'data:x' });
		expect(() => pollReply(200, { state: 'fail', error: 'IMAGE_SAFETY' })).toThrow('IMAGE_SAFETY');
	});

	it('stops at once on a refused request instead of asking again for ten minutes', () => {
		fc.assert(
			fc.property(fc.integer({ min: 400, max: 499 }), (status) => {
				expect(() => pollReply(status, { message: 'Add your API key in Settings.' })).toThrow('Add your API key in Settings.');
			})
		);
	});

	it('keeps waiting through a server hiccup or a garbled answer', () => {
		for (const [status, body] of /** @type {[number, any][]} */ ([[500, null], [502, { message: 'bad gateway' }], [200, null], [200, { state: 'weird' }]])) {
			expect(pollReply(status, body)).toEqual({ state: 'pending' });
		}
	});
});
