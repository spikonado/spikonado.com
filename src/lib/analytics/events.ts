import type { SprocketDesktopPlatform, SprocketOsFamily } from '@/lib/sprocket-releases';

/** Every custom PostHog event and its properties. Autocapture covers plain clicks. */
export type AnalyticsEvents = {
	section_viewed: { section: string };
	sprocket_download_clicked: {
		variant: 'primary' | 'alternate' | 'all_releases';
		/** The exact build when known, else only the OS family. */
		platform: SprocketDesktopPlatform | SprocketOsFamily | 'unknown';
		filename?: string;
		release_tag?: string;
	};
	install_command_copied: { command: string };
	product_media_opened: { media: 'sprocket_screenshot' };
};

export type AnalyticsEvent = keyof AnalyticsEvents;
