// After a reload: which generations of a round can be picked up again. Pure.
// Kie keeps a task for 14 days, so a saved task id can be polled again; a slot with no id (Google answers in one
// open request, or the page closed before Kie answered) is lost.

/** @param {{pending: number, tasks?: string[]}} round @returns {{resume: string[], lost: number}} */
export function resumable({ pending, tasks = [] }) {
	const resume = [...new Set(tasks)].slice(0, Math.max(0, pending));
	return { resume, lost: Math.max(0, pending) - resume.length };
}
