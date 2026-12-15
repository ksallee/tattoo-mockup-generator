import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { resumable } from './resume.js';

describe('resumable', () => {
	it('resumes every saved task and counts the rest as lost, never more than were pending', () => {
		fc.assert(
			fc.property(fc.nat(6), fc.uniqueArray(fc.uuid(), { maxLength: 8 }), (pending, tasks) => {
				const { resume, lost } = resumable({ pending, tasks });
				expect(resume.length + lost).toBe(pending);
				expect(lost).toBeGreaterThanOrEqual(0);
				for (const t of resume) expect(tasks).toContain(t);
				expect(new Set(resume).size).toBe(resume.length);
			})
		);
	});

	it('resumes all of a Kie round whose ids were saved', () => {
		expect(resumable({ pending: 2, tasks: ['a', 'b'] })).toEqual({ resume: ['a', 'b'], lost: 0 });
	});

	it('loses what never got an id: Google, or a page closed before Kie answered', () => {
		expect(resumable({ pending: 2 })).toEqual({ resume: [], lost: 2 });
		expect(resumable({ pending: 3, tasks: ['a'] })).toEqual({ resume: ['a'], lost: 2 });
	});
});
