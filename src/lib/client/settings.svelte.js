// The user's own API key and provider. Kept in this browser only; sent with each request, never stored by the server.
import { saved } from './saved.svelte.js';
import { costUsd, modelsFor, DEFAULT_MODEL } from '$lib/providers/models.js';

/** @typedef {import('$lib/providers/models.js').ProviderId} ProviderId */

export const settings = saved('tattoo-studio.settings', { provider: /** @type {ProviderId} */ ('kie'), keys: { kie: '', google: '' } });

/** The key for the chosen provider, or ''. */
export const key = () => (settings.keys[settings.provider] ?? '').trim();

/** Headers that carry the key to our server, which passes it on to the provider. */
export const authHeaders = () => ({ 'x-provider': settings.provider, 'x-api-key': key() });

/** The model if the chosen provider runs it, else the default. @param {string} model */
export const usable = (model) => (modelsFor(settings.provider).some((m) => m.id === model) ? model : DEFAULT_MODEL);

/** Price on the chosen provider. @param {string} model @param {'1K'|'2K'} res @param {number} n */
export const cost = (model, res, n) => costUsd(usable(model), res, n, settings.provider);
