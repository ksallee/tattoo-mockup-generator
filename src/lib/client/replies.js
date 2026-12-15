// What our server's answers mean to the browser. Pure: status and parsed body in, result out or a thrown reason.

/** The server's own words: our routes send {error}, SvelteKit's error() sends {message}. @param {number} status @param {any} body */
export const reason = (status, body) => body?.error || body?.message || `the server answered HTTP ${status}`;

/**
 * The answer to starting a generation: the image (Google) or a task to poll (Kie).
 * @param {number} status @param {any} body
 * @returns {{image: string} | {taskId: string}}
 */
export function startReply(status, body) {
	if (status >= 400) throw new Error(reason(status, body));
	if (body?.image) return { image: /** @type {string} */ (body.image) };
	if (body?.taskId) return { taskId: /** @type {string} */ (body.taskId) };
	throw new Error('nothing came back from the server');
}

/**
 * One look at a running task. A refused request (4xx) ends it; a server hiccup or a garbled answer means ask again.
 * @param {number} status @param {any} body
 * @returns {{state: 'pending'} | {state: 'success', image: string}}
 */
export function pollReply(status, body) {
	if (status >= 400 && status < 500) throw new Error(reason(status, body));
	if (status >= 500 || !body) return { state: 'pending' };
	if (body.state === 'fail') throw new Error(body.error || 'generation failed');
	if (body.state === 'success' && body.image) return { state: 'success', image: body.image };
	return { state: 'pending' };
}
