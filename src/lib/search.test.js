import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { searchOptions, fold } from './search.js';
import { STYLES, PLACEMENTS } from './prompts/vocab.js';

const opt = fc.record({ value: fc.uuid(), label: fc.string(), group: fc.option(fc.string(), { nil: undefined }), phrase: fc.option(fc.string(), { nil: undefined }) });

describe('searchOptions', () => {
	it('gives back every option, as is, when there is nothing to search', () => {
		fc.assert(
			fc.property(fc.array(opt), fc.constantFrom('', ' ', '\t  '), (options, q) => {
				expect(searchOptions(options, q)).toEqual(options);
			})
		);
	});

	it('keeps only options holding every word, each once, names first, each part in list order', () => {
		fc.assert(
			fc.property(fc.uniqueArray(opt, { selector: (o) => o.value, maxLength: 30 }), fc.string({ maxLength: 6 }), (options, q) => {
				const words = fold(q).split(/\s+/).filter(Boolean);
				const found = searchOptions(options, q);
				const values = found.map((o) => o.value);
				expect(new Set(values).size).toBe(values.length);
				const named = (/** @type {any} */ o) => words.every((w) => fold(`${o.label} ${o.group ?? ''}`).includes(w));
				const all = (/** @type {any} */ o) => words.every((w) => fold(`${o.label} ${o.group ?? ''} ${o.phrase ?? ''}`).includes(w));
				expect(values).toEqual([...options.filter(named), ...options.filter((o) => !named(o) && all(o))].map((o) => o.value));
			})
		);
	});

	it('ignores case, accents and word order', () => {
		const options = [{ value: 'a', label: 'Tā moko', group: 'Polynésien' }, { value: 'b', label: 'Fine line' }];
		expect(searchOptions(options, 'TA MOKO').map((o) => o.value)).toEqual(['a']);
		expect(searchOptions(options, 'polynesien').map((o) => o.value)).toEqual(['a']);
		expect(searchOptions(options, 'line fine').map((o) => o.value)).toEqual(['b']);
	});

	it('heads the options found only in their description', () => {
		const found = searchOptions(STYLES, 'waves');
		expect(found.length).toBeGreaterThan(0);
		expect(found.every((o) => o.group === 'Also mentions “waves”')).toBe(true);
		expect(found.map((o) => o.label)).toContain('Japanese');
	});

	it('finds real styles and placements by name', () => {
		expect(searchOptions(STYLES, 'neo').map((o) => o.label)).toContain('Neo-trad');
		expect(searchOptions(PLACEMENTS, 'forearm')[0].label).toMatch(/forearm/i);
		expect(searchOptions(PLACEMENTS, 'zzzz')).toEqual([]);
	});
});
