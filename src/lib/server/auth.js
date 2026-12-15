// Who pays for a request: the provider and key the browser sent. There is no server key, so a deployed app
// only ever spends its users' own credits.
import { error } from '@sveltejs/kit';

/** @param {Request} request @returns {{provider: 'kie'|'google', key: string}} */
export function auth(request) {
	const provider = request.headers.get('x-provider');
	const key = (request.headers.get('x-api-key') ?? '').trim();
	if (provider !== 'kie' && provider !== 'google') error(400, 'unknown provider');
	if (!key) error(401, 'Add your API key in Settings.');
	return { provider, key };
}
