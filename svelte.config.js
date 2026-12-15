import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// A single-page app: one index.html serves every route; Cloudflare Pages falls back to it with no 404.html.
		adapter: adapter({ fallback: 'index.html' }),
		// The verify drive builds in its own folder, so its dev server never reloads one already open.
		outDir: process.env.SVELTEKIT_OUT_DIR || '.svelte-kit'
	}
};

export default config;
