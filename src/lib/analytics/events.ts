import type { Product } from '@/components/storm/scene';

/** Every custom PostHog event and its properties. Autocapture covers plain clicks. */
export type AnalyticsEvents = {
	section_viewed: { section: string };
	storm_product_picked: { product: Product };
};

export type AnalyticsEvent = keyof AnalyticsEvents;
