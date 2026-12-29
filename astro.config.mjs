// @ts-check

import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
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
	trailingSlash: 'never',
	integrations: [sitemap(), markdownPages()],

	vite: {
		plugins: [tailwindcss(), ...posthogSourceMaps]
	}
});
