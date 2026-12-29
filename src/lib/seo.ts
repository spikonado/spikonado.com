export const SITE_NAME = 'Spikonado';
export const SITE_URL = 'https://spikonado.com';
export const SPROCKET_SITE_URL = 'https://usesprocket.dev';

/** Matches the SoftwareApplication `@id` on usesprocket.dev so search engines merge the two. */
export const SPROCKET_SOFTWARE_ID = `${SPROCKET_SITE_URL}/#software`;

export const TWITTER_HANDLE = '@spikonado';

/** Stable social preview image generated at build time (`src/pages/og.png.ts`). */
export const DEFAULT_OG_IMAGE = '/og.png';

export const DEFAULT_TITLE = 'Spikonado | Build more tech, faster';

export const DEFAULT_DESCRIPTION =
	'Spikonado makes tools that let anyone turn an idea into a working robot, circuit board or app, then change it and build it again.';

export const SPROCKET_DESCRIPTION =
	'Sprocket is the best AI agent for hardware and software. Create schematics, write and test code, use rich web and file context, and buy anything your project needs within approved limits.';

export const ORGANIZATION_SOCIALS = [
	{ label: 'GitHub', href: 'https://github.com/spikonado' },
	{ label: 'X', href: 'https://x.com/spikonado' },
	{ label: 'YouTube', href: 'https://youtube.com/spikonado' },
	{ label: 'Instagram', href: 'https://instagram.com/spikonado' },
	{ label: 'Facebook', href: 'https://facebook.com/spikonado' }
] as const;

export function absoluteUrl(pathnameOrUrl: string, site: URL | string = SITE_URL): string {
	return new URL(pathnameOrUrl, site).href;
}

export function titleWithBrand(pageTitle: string): string {
	if (pageTitle.includes(SITE_NAME)) {
		return pageTitle;
	}

	return `${pageTitle} | ${SITE_NAME}`;
}

/** Markdown copy of a page for AI agents, such as `/index.md` for `/` and `/privacy.md` for `/privacy`. */
export function markdownPath(pathname: string): string {
	const route = pathname.replace(/^\/|\/$/g, '');

	return `/${route || 'index'}.md`;
}

/** Quality the `Accept` header gives the first of `ranges` it lists. Pass `ranges` most specific first. */
function quality(accept: string, ranges: string[]): number {
	const listed = accept.split(',').map((range) => {
		const [name = '', ...parameters] = range.split(';').map((part) => part.trim().toLowerCase());
		const q = parameters.find((parameter) => parameter.startsWith('q='));

		return { name, q: q ? Number(q.slice(2)) || 0 : 1 };
	});

	for (const range of ranges) {
		const match = listed.find(({ name }) => name === range);

		if (match) return match.q;
	}

	return 0;
}

/** Agents that name Markdown and rank it at least as high as HTML get the page's Markdown copy. */
export function prefersMarkdown(accept: string): boolean {
	const markdown = quality(accept, ['text/markdown']);

	return markdown > 0 && markdown >= quality(accept, ['text/html', 'text/*', '*/*']);
}
