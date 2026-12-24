import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

const INK = '#0b1d30';

const read = (path: string) => readFile(join(process.cwd(), path));

export async function renderOgImagePng(): Promise<Buffer> {
	const [serif, lockup, storm] = await Promise.all([
		read('node_modules/@fontsource/geist-serif/files/geist-serif-latin-400-normal.woff'),
		read('src/assets/spikonado-lockup.svg'),
		sharp(join(process.cwd(), 'src/assets/storm/poster.webp')).png().toBuffer()
	]);

	const whiteLogo = lockup
		.toString()
		.replace('currentColor', INK)
		.replace(/fill="#[0-9a-f]+"/i, 'fill="#ffffff"');

	const svg = await satori(
		<div
			style={{
				width: '100%',
				height: '100%',
				boxSizing: 'border-box',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
				padding: '56px 64px 64px',
				backgroundImage: 'linear-gradient(#7db7e3, #8cc0e7 35%, #cfe5f5)',
				color: INK,
				fontFamily: 'Geist Serif'
			}}
		>
			<img
				src={`data:image/png;base64,${storm.toString('base64')}`}
				width={600}
				height={586}
				style={{ position: 'absolute', right: 24, top: 22 }}
				alt=""
			/>
			<img
				src={`data:image/svg+xml;base64,${Buffer.from(whiteLogo).toString('base64')}`}
				height={56}
				style={{ alignSelf: 'flex-start' }}
				alt=""
			/>
			<div style={{ width: 560, fontSize: 116, letterSpacing: '-0.03em', lineHeight: 0.94 }}>
				Build more tech, faster.
			</div>
		</div>,
		{
			width: OG_IMAGE_WIDTH,
			height: OG_IMAGE_HEIGHT,
			fonts: [{ name: 'Geist Serif', data: serif, weight: 400, style: 'normal' }]
		}
	);

	return sharp(Buffer.from(svg)).png().toBuffer();
}
