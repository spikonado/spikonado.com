import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import { windRibbons } from '@/components/storm/wind';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

const INK = '#0b1d30';
const WIND_HEIGHT = 400;

const PRODUCTS = [
	{ image: 'vario/controller', left: 70, top: 330, width: 270 },
	{ image: 'vario/variobot', left: 885, top: 320, width: 220 },
	{ image: 'sprocket-dark', left: 375, top: 310, width: 450 }
];

const read = (path: string) => readFile(join(process.cwd(), path));

const dataUrl = (type: string, data: Buffer | string) =>
	`data:image/${type};base64,${Buffer.from(data).toString('base64')}`;

function windSvg() {
	const wind = { width: OG_IMAGE_WIDTH, height: WIND_HEIGHT, turn: 3.6, gust: 0 };

	const ribbons = [false, true].flatMap((front) =>
		windRibbons(wind, front).map(
			(outline) =>
				`<polygon opacity="${front ? 1 : 0.6}" points="${outline.map(({ x, y }) => `${x},${y}`).join(' ')}"/>`
		)
	);

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${wind.width}" height="${wind.height}" fill="#fff">${ribbons.join('')}</svg>`;
}

export async function renderOgImagePng(): Promise<Buffer> {
	const [serif, lockup, ...products] = await Promise.all([
		read('node_modules/@fontsource/geist-serif/files/geist-serif-latin-400-normal.woff'),
		read('src/assets/spikonado-lockup.svg'),
		...PRODUCTS.map(({ image, width }) =>
			sharp(join(process.cwd(), `src/assets/${image}.webp`))
				.resize(width * 2)
				.png()
				.toBuffer()
		)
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
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
				paddingTop: 44,
				backgroundImage: 'linear-gradient(#7db7e3, #8cc0e7 55%, #cfe5f5)',
				color: INK,
				fontFamily: 'Geist Serif'
			}}
		>
			<img
				src={dataUrl('svg+xml', windSvg())}
				width={OG_IMAGE_WIDTH}
				height={WIND_HEIGHT}
				style={{ position: 'absolute', left: 0, top: 225 }}
				alt=""
			/>
			{PRODUCTS.map(({ image, left, top, width }, index) => (
				<img
					key={image}
					src={dataUrl('png', products[index])}
					width={width}
					style={{ position: 'absolute', left, top, borderRadius: 10 }}
					alt=""
				/>
			))}
			<img src={dataUrl('svg+xml', whiteLogo)} height={52} alt="" />
			<div style={{ marginTop: 24, fontSize: 104, letterSpacing: '-0.03em', lineHeight: 1 }}>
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
