// spa estática servida por la api (hono) con fallback 200.html, como el resto de apps de la plataforma
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { appVersion } from '@platform/config/version';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: '200.html' }),
    version: { name: appVersion() },
  },
};

export default config;
