import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { designPrompt, editPrompt, morePrompt, DESIGN_DEFAULTS, FAITHFULNESS } from './design.js';
import { bodyPrompt, BODY_DEFAULTS } from './body.js';
import { STYLES, INKS, PAPERS, PLACEMENTS, PEOPLE, SKIN_TONES, AGES, BUILDS, EXISTING, FRAMINGS, LIGHTING, BACKGROUNDS, LOOKS, DETAILS } from './vocab.js';
import { placePrompt, directionPhrase, adjustPrompt, toggleChange, ADJUSTS, INKS as PLACE_INKS, SIZES } from './place.js';
import { paintPrompt } from '../../../tools/placement/plan.mjs';

describe('designPrompt', () => {
	const base = { ...DESIGN_DEFAULTS, text: 'a swallow carrying a dagger' };

	it('turns every quick choice into words, as one plain brief', () => {
		fc.assert(
			fc.property(
				fc.constantFrom(...INKS.map((i) => i.value)),
				fc.constantFrom('', ...STYLES.map((t) => t.value)),
				fc.constantFrom(...PAPERS.map((c) => c.value)),
				fc.integer({ min: 1, max: 12 }),
				(ink, style, paper, perSheet) => {
					const p = designPrompt({ ...base, ink, style, paper, perSheet });
					const i = INKS.find((x) => x.value === ink);
					expect(p).toContain('a swallow carrying a dagger');
					if (i?.phrase) expect(p).toContain(i.phrase);
					if (style) expect(p).toContain(STYLES.find((t) => t.value === style)?.phrase ?? '?');
					const pp = PAPERS.find((c) => c.value === paper);
					expect(p).toContain(`${pp?.name} paper (${pp?.value})`);
					expect(p).toMatch(/^A scanned page of tattoo flash/);
					expect(p).toMatch(/isolated/);
					expect(p).toMatch(/generous margin/);
					expect(p).toMatch(/Avoid: /);
					expect(p).not.toMatch(/Image 1|NOT |STRICT/);
					expect(p).not.toMatch(/\.\s*\.|,\s*\./);
					if (perSheet > 1) expect(p).toContain(`exactly ${perSheet} separate tattoo designs`);
					else expect(p).toContain('one tattoo design');
				}
			)
		);
	});

	it('works from my drawing in image 1, as close as the faithfulness says', () => {
		const prompts = FAITHFULNESS.map((f) => designPrompt({ ...DESIGN_DEFAULTS, mode: 'art', faithfulness: f.value }));
		for (const [k, p] of prompts.entries()) {
			expect(p).toMatch(/Image 1 is my own tattoo drawing/);
			expect(p).toContain(FAITHFULNESS[k].phrase);
		}
		expect(new Set(prompts).size).toBe(FAITHFULNESS.length);
	});

	it('takes only the style from image 1 when it is another artist', () => {
		const p = designPrompt({ ...base, mode: 'style', text: 'a moth' });
		expect(p).toMatch(/Image 1 is a tattoo by another artist, shown only for its style/);
		expect(p).toMatch(/not its subject/);
		expect(p).toContain('a moth');
	});

	it('adds the notes and the format', () => {
		const p = designPrompt({ ...base, notes: 'no lettering', aspect: '3:4' });
		expect(p).toMatch(/Notes: no lettering\./);
		expect(p).toMatch(/3:4/);
	});

	it('refuses an idea or a style with no subject', () => {
		expect(() => designPrompt({ ...base, text: '  ' })).toThrow(/describe/);
		expect(() => designPrompt({ ...base, mode: 'style', text: '' })).toThrow(/describe/);
	});

	it('edits one thing and keeps the rest', () => {
		expect(editPrompt('remove the second dagger')).toMatch(/remove the second dagger/);
		expect(editPrompt('x')).toMatch(/Change nothing else/);
		expect(morePrompt()).toMatch(/variation/);
	});
});

describe('bodyPrompt', () => {
	const values = (/** @type {{value: string}[]} */ l) => l.map((x) => x.value);

	it('is a photographer\'s brief for the chosen spot, bare, with every quick choice in words', () => {
		fc.assert(
			fc.property(
				fc.record({
					part: fc.constantFrom(...values(PLACEMENTS)),
					person: fc.constantFrom(...values(PEOPLE)),
					tone: fc.constantFrom(...values(SKIN_TONES)),
					age: fc.constantFrom(...values(AGES)),
					build: fc.constantFrom(...values(BUILDS)),
					existing: fc.constantFrom(...values(EXISTING)),
					framing: fc.constantFrom(...values(FRAMINGS)),
					lighting: fc.constantFrom(...values(LIGHTING)),
					background: fc.constantFrom(...values(BACKGROUNDS)),
					look: fc.constantFrom(...values(LOOKS)),
					details: fc.subarray(values(DETAILS), { maxLength: 3 })
				}),
				(c) => {
					const raw = bodyPrompt({ ...BODY_DEFAULTS, ...c });
					const p = raw.toLowerCase();
					const place = PLACEMENTS.find((x) => x.value === c.part);
					expect(raw).toMatch(/^A placement reference photo for a tattoo consultation/);
					expect(p).toContain(`bare ${place?.phrase.toLowerCase()}`);
					expect(p).toContain((place?.pose ?? '?').toLowerCase());
					expect(p).toMatch(/itself is bare skin/);
					/** @type {[{value:string, phrase:string}[], string][]} */
					const picked = [[PEOPLE, c.person], [SKIN_TONES, c.tone], [AGES, c.age], [BUILDS, c.build], [EXISTING, c.existing], [FRAMINGS, c.framing], [LIGHTING, c.lighting], [BACKGROUNDS, c.background], [LOOKS, c.look]];
					for (const [list, v] of picked) expect(p).toContain((list.find((x) => x.value === v)?.phrase ?? '?').toLowerCase());
					for (const d of c.details) expect(p).toContain((DETAILS.find((x) => x.value === d)?.phrase ?? '?').toLowerCase());
					expect(raw).toMatch(/Avoid: /);
					expect(p).not.toMatch(/, ,|,\s*\.|\.\s*\.|\bauto\b/);
				}
			)
		);
	});

	it('names the person', () => {
		expect(bodyPrompt({ ...BODY_DEFAULTS, person: 'man' })).toMatch(/of a man/);
		expect(bodyPrompt({ ...BODY_DEFAULTS, person: 'either' })).toMatch(/of a person/);
	});
});

describe('placePrompt', () => {
	it('keeps the tested wording: painted zone, copy the design, remove the paint', () => {
		const p = placePrompt({ ink: 'healed', size: 'fill', angle: null });
		expect(p).toMatch(/translucent magenta/);
		expect(p).toMatch(/copy its lines, shapes, lettering and colours exactly/);
		expect(p).toMatch(/Remove all the magenta paint/);
		expect(p).toContain(PLACE_INKS.healed);
		expect(p).toContain(SIZES.fill);
	});

	it('is word for word the prompt that placed 24 of 24 in issue #1, ink style B', () => {
		expect(placePrompt({ ink: 'healed', size: 'fill', angle: null })).toBe(paintPrompt('B'));
	});

	it('changes only the ink and size sentences between options', () => {
		const a = placePrompt({ ink: 'healed', size: 'fill', angle: null });
		const b = placePrompt({ ink: 'fresh', size: 'fit', angle: null });
		expect(b).toContain(PLACE_INKS.fresh);
		expect(b).toContain(SIZES.fit);
		expect(b.replace(PLACE_INKS.fresh, PLACE_INKS.healed).replace(SIZES.fit, SIZES.fill)).toBe(a);
	});

	it('adds the direction of the top of the design only when there is one', () => {
		expect(placePrompt({ ink: 'healed', size: 'fill', angle: null })).not.toMatch(/points toward/);
		expect(placePrompt({ ink: 'healed', size: 'fill', angle: 0 })).toMatch(/points toward the top of the photo/);
	});

	it('names eight directions, any angle landing on the nearest', () => {
		expect(directionPhrase(0)).toMatch(/the top of the photo/);
		expect(directionPhrase(90)).toMatch(/the right edge/);
		expect(directionPhrase(180)).toMatch(/the bottom/);
		expect(directionPhrase(-90)).toMatch(/the left edge/);
		expect(directionPhrase(40)).toMatch(/top right/);
		fc.assert(fc.property(fc.double({ min: -1000, max: 1000, noNaN: true }), (a) => {
			expect(directionPhrase(a)).toEqual(directionPhrase(a + 360));
		}));
	});
});

describe('adjustPrompt', () => {
	it('asks for every chosen change at once and keeps the rest of the photo', () => {
		fc.assert(
			fc.property(fc.subarray(ADJUSTS.map((a) => a.phrase)), fc.constantFrom('', 'add a soft shadow', '  turn it left  '), (picked, typed) => {
				fc.pre(picked.length > 0 || typed.trim() !== '');
				const p = adjustPrompt([...picked, typed]);
				for (const c of picked) expect(p).toContain(c);
				if (typed.trim()) expect(p).toContain(typed.trim());
				expect(p).toMatch(/^Image 1 is a photo of a person with a tattoo/);
				expect(p).toMatch(/Keep the design, its place on the body/);
				expect(p).toMatch(/Change nothing else\.$/);
			})
		);
	});

	it('refuses when nothing is asked', () => {
		expect(() => adjustPrompt([' ', ''])).toThrow(/what to change/);
	});
});

describe('toggleChange', () => {
	it('turns a change on and off, and never keeps two that contradict', () => {
		fc.assert(
			fc.property(fc.array(fc.constantFrom(...ADJUSTS.map((a) => a.label)), { maxLength: 12 }), (clicks) => {
				/** @type {string[]} */
				let on = [];
				for (const c of clicks) {
					const was = on.includes(c);
					on = toggleChange(on, c);
					expect(on.includes(c)).toBe(!was);
				}
				for (const a of ADJUSTS) if (on.includes(a.label)) for (const x of a.excludes ?? []) expect(on).not.toContain(x);
			})
		);
	});
});
