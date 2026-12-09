import type { SprocketDesktopPlatform, SprocketOsFamily } from '@/lib/sprocket-releases';

/**
 * Property values are closed unions so a renamed or one-off value fails type checking instead of
 * splitting a PostHog report. Add a new value here before sending it.
 */
export type NewsletterFailureReason =
	'invalid_email' | 'timeout' | 'network_error' | 'resend_not_configured' | 'resend_error';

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
	newsletter_subscribe_submitted: Record<string, never>;
	newsletter_subscribed: Record<string, never>;
	newsletter_subscribe_failed: { reason: NewsletterFailureReason; source: 'client' | 'server' };
};

export type AnalyticsEvent = keyof AnalyticsEvents;
