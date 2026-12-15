import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { create, read, DELAY_MS } from './fake.js';

const T0 = 1_800_000_000_000;

describe('fake provider', () => {
	it('is pending for a moment, then done', () => {
		const id = create([], 'a swallow', T0);
		expect(read(id, T0 + DELAY_MS - 1)).toEqual({ state: 'pending' });
		expect(read(id, T0 + DELAY_MS).state).toBe('success');
	});

	it('gives back the first input image, as an edit would', () => {
		const id = create(['data:image/jpeg;base64,PHOTO', 'data:image/png;base64,DESIGN'], 'place it', T0);
		expect(read(id, T0 + DELAY_MS)).toEqual({ state: 'success', image: 'data:image/jpeg;base64,PHOTO' });
	});

	it('draws a sheet with as many designs as the prompt asks for', () => {
		fc.assert(
			fc.property(fc.integer({ min: 2, max: 9 }), (n) => {
				const r = read(create([], `exactly ${n} separate tattoo designs`, T0), T0 + DELAY_MS);
				const svg = atob(String('image' in r ? r.image : '').split(',')[1]);
				expect(svg.match(/<circle/g)?.length).toBe(n);
			})
		);
	});

	it('still finishes a text-only task after a reload, from its id alone', () => {
		const id = create([], 'exactly 4 separate tattoo designs', T0);
		const afterReload = read(id, T0 + DELAY_MS, new Map());
		expect(afterReload.state).toBe('success');
		expect(atob(String('image' in afterReload ? afterReload.image : '').split(',')[1]).match(/<circle/g)?.length).toBe(4);
	});

	it('fails a task it does not know', () => {
		expect(read('nope', T0).state).toBe('fail');
	});
});
