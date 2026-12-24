import { useEffect, useRef, useState } from 'react';
import poster from '@/assets/storm/poster.webp';
import type { Product, Storm } from '@/components/storm/scene';
import { captureException, track } from '@/lib/analytics/client';
import { VARIOBOT_GITHUB_URL } from '@/lib/links';

const products: { id: Product; label: string; credit: string; by: string; href: string }[] = [
	{
		id: 'robot',
		label: 'Robot',
		credit: 'VarioBot',
		by: 'our open source robot',
		href: VARIOBOT_GITHUB_URL
	},
	{
		id: 'board',
		label: 'Circuit board',
		credit: 'RP2350 dev board',
		by: 'designed by Sprocket',
		href: 'https://pcb-bench.vercel.app/runs/rp2350-devboard/sprocket--opus-5.5'
	},
	{
		id: 'app',
		label: 'App',
		credit: 'RCJ Line Studio',
		by: 'a robot simulator',
		href: 'https://github.com/kermitsgonnakermicide/rcj-line-sim'
	}
];

const NEXT_PRODUCT_MS = 6000;

export default function StormHero() {
	const canvas = useRef<HTMLCanvasElement>(null);
	const storm = useRef<Storm>(undefined);
	const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
	const [product, setProduct] = useState<Product>('robot');
	const [playing, setPlaying] = useState(true);
	const [picked, setPicked] = useState(false);
	const shown = products.find(({ id }) => id === product)!;

	useEffect(() => {
		let cancelled = false;
		const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

		void import('@/components/storm/scene')
			.then(({ createStorm }) => createStorm(canvas.current!, { reducedMotion }))
			.then((created) => {
				if (cancelled) return created.dispose();
				storm.current = created;
				if (reducedMotion) setPlaying(false);
				setStatus('ready');
			})
			.catch((error: unknown) => {
				if (cancelled) return;
				setStatus('failed');
				captureException(error, { context: 'storm_scene' });
			});

		return () => {
			cancelled = true;
			storm.current?.dispose();
		};
	}, []);

	useEffect(() => {
		if (status === 'ready') storm.current?.show(product);
	}, [status, product]);

	useEffect(() => {
		if (status === 'ready') storm.current?.setPlaying(playing);
	}, [status, playing]);

	useEffect(() => {
		if (status !== 'ready' || !playing || picked) return;
		const timer = setTimeout(() => {
			const next = products.findIndex(({ id }) => id === product) + 1;
			setProduct(products[next % products.length].id);
		}, NEXT_PRODUCT_MS);
		return () => clearTimeout(timer);
	}, [status, playing, picked, product]);

	return (
		<div className="storm" data-status={status}>
			{status === 'failed' ? (
				<img src={poster.src} width={poster.width} height={poster.height} alt="" />
			) : (
				<canvas ref={canvas} aria-hidden="true" />
			)}
			{status !== 'failed' && (
				<div className="storm-controls">
					<div className="flex items-center gap-2">
						<fieldset className="flex rounded-full bg-white p-1">
							<legend className="sr-only">Build a</legend>
							{products.map(({ id, label }) => (
								<label key={id} className="cursor-pointer">
									<input
										type="radio"
										name="storm-product"
										value={id}
										checked={product === id}
										onChange={(event) => {
											setPicked(true);
											setProduct(id);
											track('storm_product_picked', { product: id }, event.currentTarget);
										}}
										className="peer sr-only"
									/>
									<span className="block rounded-full px-3 py-2 text-[0.9375rem] font-medium text-ink transition-colors peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink sm:px-4">
										{label}
									</span>
								</label>
							))}
						</fieldset>
						<button
							type="button"
							onClick={() => setPlaying(!playing)}
							aria-label={playing ? 'Pause animation' : 'Play animation'}
							className="grid size-11 place-items-center rounded-full bg-white text-ink"
						>
							<svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
								<path d={playing ? 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z' : 'M4 2v12l10-6z'} />
							</svg>
						</button>
					</div>
					<p className="text-[0.9375rem] text-ink/80">
						<a href={shown.href} className="link">
							{shown.credit}
						</a>
						, {shown.by}
					</p>
				</div>
			)}
		</div>
	);
}
