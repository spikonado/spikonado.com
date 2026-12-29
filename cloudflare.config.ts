import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	accountId: '4c278214f8252ac246945256364c2f39',
	worker: {
		name: 'spikonado-com',
		entrypoint: './src/worker.ts',
		compatibilityDate: '2026-12-29',
		domains: ['spikonado.com'],
		previewUrls: true,
		// The Worker serves pages' Markdown copies to agents that ask for them. Hashed build assets skip it.
		assets: { htmlHandling: 'drop-trailing-slash', runWorkerFirst: ['/*', '!/_astro/*'] },
		env: { ASSETS: bindings.assets() }
	}
});
