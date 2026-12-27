/** Every custom PostHog event and its properties. Autocapture covers plain clicks. */
export type AnalyticsEvents = {
	section_viewed: { section: string };
	storm_product_picked: { product: string };
};

export type AnalyticsEvent = keyof AnalyticsEvents;
