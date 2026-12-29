import { expect, test } from 'bun:test';
import { prefersMarkdown } from './seo';

test('serves Markdown only to clients that rank it at least as high as HTML', () => {
	expect(prefersMarkdown('text/markdown')).toBe(true);
	expect(prefersMarkdown('text/markdown, text/html;q=0.9')).toBe(true);
	expect(prefersMarkdown('text/html,application/xhtml+xml,*/*;q=0.8')).toBe(false);
	expect(prefersMarkdown('*/*')).toBe(false);
	expect(prefersMarkdown('text/markdown;q=0.5, text/*')).toBe(false);
});
