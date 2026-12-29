import { defineConfig } from 'cf/config';

export default defineConfig({
	accountId: '4c278214f8252ac246945256364c2f39',
	worker: {
		name: 'spikonado-com',
		compatibilityDate: '2026-12-29',
		domains: ['spikonado.com'],
		previewUrls: true,
		assets: { htmlHandling: 'drop-trailing-slash' }
	}
});
