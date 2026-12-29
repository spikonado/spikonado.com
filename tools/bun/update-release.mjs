// Pins the newest Bun release at least as old as bunfig.toml's minimumReleaseAge (or the version
// passed as the first argument) in releases.json for the Nix shell, and in package.json's
// packageManager for tools outside it, so every environment shares one Bun.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Baseline x64 builds run on CPUs without AVX2.
const PACKAGES = {
	'darwin-arm64': 'bun-darwin-aarch64',
	'linux-arm64': 'bun-linux-aarch64',
	'linux-x64': 'bun-linux-x64-baseline'
};

const toolDir = dirname(fileURLToPath(import.meta.url));
const releasesPath = join(toolDir, 'releases.json');
const packageJsonPath = join(toolDir, '../../package.json');
const MINIMUM_RELEASE_AGE_MS = 7 * 24 * 60 * 60 * 1000;

async function fetchOk(url) {
	const response = await fetch(url);

	if (!response.ok) {
		throw new Error(`Request failed for ${url}: ${response.status}`);
	}

	return response;
}

async function newestAgedVersion() {
	const { time } = await (
		await fetchOk('https://registry.npmjs.org/@oven/bun-linux-x64-baseline')
	).json();

	const cutoff = Date.now() - MINIMUM_RELEASE_AGE_MS;

	const [newest] = Object.entries(time)
		.filter(
			([version, published]) => /^\d+\.\d+\.\d+$/.test(version) && Date.parse(published) <= cutoff
		)
		.sort(([, a], [, b]) => Date.parse(b) - Date.parse(a));

	if (!newest) {
		throw new Error('No Bun release is old enough to pin');
	}

	return newest[0];
}

const version = process.argv[2] ?? (await newestAgedVersion());

const platforms = {};

for (const [platform, name] of Object.entries(PACKAGES)) {
	const metadata = await (
		await fetchOk(`https://registry.npmjs.org/@oven/${name}/${version}`)
	).json();

	const url = metadata.dist.tarball;
	const bytes = Buffer.from(await (await fetchOk(url)).arrayBuffer());
	const [algorithm, digest] = metadata.dist.integrity.split('-');

	if (createHash(algorithm).update(bytes).digest('base64') !== digest) {
		throw new Error(`${url} does not match its npm integrity`);
	}

	platforms[platform] = { url, sha256: createHash('sha256').update(bytes).digest('hex') };
}

const packageManager = `"packageManager": "bun@${version}"`;

const packageJson = (await readFile(packageJsonPath, 'utf8')).replace(
	/"packageManager": "bun@[^"]*"/,
	packageManager
);

if (!packageJson.includes(packageManager)) {
	throw new Error(`${packageJsonPath} has no "packageManager": "bun@..." field to pin`);
}

await writeFile(releasesPath, `${JSON.stringify({ version, platforms }, null, '\t')}\n`);

await writeFile(packageJsonPath, packageJson);

console.log(`Pinned Bun ${version}.`);
