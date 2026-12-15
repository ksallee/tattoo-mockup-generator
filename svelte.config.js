import adapter from '@sveltejs/adapter-vercel';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: adapter(),
		// The verify drive builds in its own folder, so its dev server never reloads one already open.
		outDir: process.env.SVELTEKIT_OUT_DIR || '.svelte-kit'
	}
};

export default config;
