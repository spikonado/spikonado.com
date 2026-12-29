import { handle } from '@astrojs/cloudflare/handler';
import { markdownPath, prefersMarkdown } from './lib/seo';

function withVaryAccept(response: Response): Response {
	const varied = new Response(response.body, response);

	varied.headers.append('Vary', 'Accept');

	return varied;
}

// The adapter fetches static assets by URL alone, which drops conditional headers and so never
// answers 304. Serving them from the original request keeps revalidation working.
async function serve(request: Request, env: Env, context: ExecutionContext) {
	const asset = await env.ASSETS.fetch(request);

	return asset.status === 404 ? handle(request, env, context) : asset;
}

// `_headers` sets the Markdown copies' content type and canonical link, so this only picks the copy.
export default {
	async fetch(request, env, context) {
		const { pathname } = new URL(request.url);

		const isPage =
			(request.method === 'GET' || request.method === 'HEAD') && !/\.[^/]+$/.test(pathname);

		if (!isPage) return serve(request, env, context);

		if (prefersMarkdown(request.headers.get('Accept') ?? '')) {
			const markdown = await serve(
				new Request(new URL(markdownPath(pathname), request.url), request),
				env,
				context
			);

			if (markdown.status !== 404) return withVaryAccept(markdown);
		}

		return withVaryAccept(await serve(request, env, context));
	}
} satisfies ExportedHandler<Env>;
