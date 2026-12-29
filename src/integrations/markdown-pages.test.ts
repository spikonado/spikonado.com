import { expect, test } from 'bun:test';
import { htmlToMarkdown } from './markdown-pages';

const page = (head: string, main: string) =>
	`<html><head><title>Robots | Spikonado</title><meta name="description" content="Build robots.">${head}</head><body><nav><a href="/">Home</a></nav><main>${main}</main></body></html>`;

test('converts the main content to Markdown with absolute links', () => {
	const markdown = htmlToMarkdown(
		page(
			'',
			'<h1>Robots</h1><script>track()</script><img src="/logo.svg" alt=""><p><a href="/privacy">Privacy</a><span>Next</span></p>'
		),
		new URL('https://spikonado.com/robots')
	);

	expect(markdown).toBe(
		'---\ntitle: "Robots | Spikonado"\ndescription: "Build robots."\nurl: https://spikonado.com/robots\n---\n\n# Robots\n\n[Privacy](https://spikonado.com/privacy) Next\n'
	);
});

test('skips pages that ask not to be indexed', () => {
	expect(
		htmlToMarkdown(
			page('<meta name="robots" content="noindex, nofollow">', '<h1>Hidden</h1>'),
			new URL('https://spikonado.com/hidden')
		)
	).toBeUndefined();
});
