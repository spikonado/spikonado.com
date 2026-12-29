// @ts-check

import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import posthog from '@posthog/rollup-plugin';
import tailwindcss from '@tailwindcss/vite';
import markdownPages from './src/integrations/markdown-pages.ts';

const { POSTHOG_PERSONAL_API_KEY, POSTHOG_PROJECT_ID, GITHUB_SHA } = process.env;

// Uploads source maps so PostHog error tracking shows original code. Builds without the keys skip it.
const posthogSourceMaps =
	POSTHOG_PERSONAL_API_KEY && POSTHOG_PROJECT_ID
		? [
				posthog({
					personalApiKey: POSTHOG_PERSONAL_API_KEY,
					projectId: POSTHOG_PROJECT_ID,
					host: 'https://eu.i.posthog.com',
					sourcemaps: { releaseName: 'spikonado.com', releaseVersion: GITHUB_SHA }
				})
			]
		: [];

// https://astro.build/config
export default defineConfig({
	site: 'https://spikonado.com',
	// Server output makes the adapter bundle the Worker that serves Markdown copies. Pages still prerender.
	output: 'server',
	trailingSlash: 'never',
	session: false,
	integrations: [sitemap(), markdownPages()],
	// Prerendering runs in Node because og.png and apple-touch-icon.png render with sharp.
	adapter: cloudflare({ imageService: 'compile', prerenderEnvironment: 'node' }),

	vite: {
		plugins: [tailwindcss(), ...posthogSourceMaps]
	}
});
