import { track } from '@/lib/analytics/client';
import { windRibbons, type Wind } from './wind';

const FULL_TURN = Math.PI * 2;
const NEXT_PRODUCT_SECONDS = 5;
const SPRING = 3.4;
const MAX_SPIN = 26;
const DRAG_THRESHOLD = 6;
const MAX_DENSITY = 1.5;

export function startProductStorm(stage: HTMLElement) {
	const products = [...stage.querySelectorAll<HTMLAnchorElement>('[data-product]')];
	const [back, front] = stage.querySelectorAll('canvas');
	const toggle = stage.querySelector<HTMLButtonElement>('[data-storm-toggle]')!;
	const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const step = FULL_TURN / products.length;

	const pointer = { x: 0, y: 0, strength: 0, inside: false };
	const wind: Wind = { width: 0, height: 0, turn: 0, gust: 0, pointer };
	let playing = !reducedMotion;
	// Each product's angle is `spin` plus its share of the ring, and the front of the ring is 0.
	// One whole turn ahead looks the same, so the products whirl once on arrival.
	let spin = reducedMotion ? 0 : FULL_TURN;
	let target = 0;
	let velocity = 0;
	let waited = 0;
	let drag: { id: number; startX: number; x: number; time: number; moved: boolean } | undefined;
	let visible = false;
	let frame = 0;
	let lastFrame = 0;

	const paint = (canvas: HTMLCanvasElement, isFront: boolean) => {
		const context = canvas.getContext('2d');

		if (!context) return;
		context.clearRect(0, 0, wind.width, wind.height);
		context.fillStyle = isFront ? '#ffffff' : 'rgb(255 255 255 / 0.6)';

		for (const outline of windRibbons(wind, isFront)) {
			context.beginPath();
			outline.forEach(({ x, y }) => context.lineTo(x, y));
			context.fill();
		}
	};

	const draw = (now: number) => {
		frame = 0;
		const elapsed = Math.min(now - lastFrame, 50) / 1000;
		lastFrame = now;
		const before = spin;

		if (!drag) {
			velocity += (SPRING ** 2 * (target - spin) - 2 * SPRING * velocity) * elapsed;
			spin += velocity * elapsed;
		}

		const settled = !drag && Math.abs(target - spin) < 0.002 && Math.abs(velocity) < 0.01;

		if (settled || (reducedMotion && !drag)) {
			spin = target;
			velocity = 0;
		}

		if (playing) {
			wind.turn += elapsed;
			const focused = products.some((product) => product.matches(':focus-visible'));
			waited = settled && !focused ? waited + elapsed : 0;

			if (waited > NEXT_PRODUCT_SECONDS) target -= step;
		}

		if (!reducedMotion) wind.turn -= spin - before;
		wind.gust += (Math.min(1, Math.abs(velocity) / 12) - wind.gust) * Math.min(1, elapsed * 5);
		pointer.strength +=
			(Number(pointer.inside && playing) - pointer.strength) * Math.min(1, elapsed * 5);

		stage.style.setProperty('--spin', `${spin}rad`);
		paint(back, false);
		paint(front, true);

		if (playing || drag || spin !== target) schedule();
	};

	function schedule() {
		if (visible && !frame) frame = requestAnimationFrame(draw);
	}

	const pick = (next: number) => {
		target = next;
		const count = products.length;
		const product = products[((-Math.round(next / step) % count) + count) % count];
		track('storm_product_picked', { product: product.hash.slice(1) }, product);
		schedule();
	};

	/** Turns the shorter way round. Returns false when the product is already in front. */
	const bringForward = (index: number) => {
		const turned = Math.round(target / step);
		const away = turned + index;
		const steps = away - products.length * Math.round(away / products.length);

		if (steps) pick((turned - steps) * step);

		return steps !== 0;
	};

	products.forEach((product, index) => {
		product.addEventListener('click', (event) => {
			const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

			if (!opensElsewhere && bringForward(index)) event.preventDefault();
		});
		product.addEventListener('focus', () => {
			if (product.matches(':focus-visible')) bringForward(index);
		});
	});

	stage.addEventListener('pointerdown', (event) => {
		if (event.button !== 0 || !event.isPrimary || event.target === toggle) return;
		const { pointerId: id, clientX: x, timeStamp: time } = event;
		drag = { id, startX: x, x, time, moved: false };
		velocity = 0;
	});

	stage.addEventListener('pointermove', (event) => {
		const box = back.getBoundingClientRect();
		pointer.x = event.clientX - box.left;
		pointer.y = event.clientY - box.top;
		pointer.inside = event.pointerType === 'mouse';

		if (!drag || event.pointerId !== drag.id) return;

		if (!drag.moved) {
			if (Math.abs(event.clientX - drag.startX) < DRAG_THRESHOLD) return;
			drag.moved = true;
			drag.x = event.clientX;
			// Capturing only now leaves plain clicks on the links.
			stage.setPointerCapture(event.pointerId);
			stage.dataset.dragging = '';
		}

		const turned = (event.clientX - drag.x) / (products[0].parentElement!.clientWidth * 0.3);
		const seconds = Math.max(event.timeStamp - drag.time, 1) / 1000;
		spin += turned;
		velocity = velocity * 0.6 + (turned / seconds) * 0.4;
		drag.x = event.clientX;
		drag.time = event.timeStamp;
		schedule();
	});

	const release = (event: PointerEvent) => {
		if (!drag || event.pointerId !== drag.id) return;
		const { moved, time } = drag;
		drag = undefined;
		delete stage.dataset.dragging;

		if (moved) {
			const held = event.timeStamp - time > 80;
			velocity = held ? 0 : Math.max(-MAX_SPIN, Math.min(MAX_SPIN, velocity));
			pick(Math.round((spin + (velocity * 2) / SPRING) / step) * step);
		} else schedule();
	};

	// A press can end outside the stage before the drag captures the pointer.
	window.addEventListener('pointerup', release);
	window.addEventListener('pointercancel', release);
	stage.addEventListener('pointerleave', () => {
		pointer.inside = false;
	});

	const showPlaying = () => {
		toggle.ariaLabel = playing ? 'Pause animation' : 'Play animation';
		toggle
			.querySelector('path')
			?.setAttribute('d', playing ? 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z' : 'M4 2v12l10-6z');
		schedule();
	};

	toggle.addEventListener('click', () => {
		playing = !playing;

		if (!playing) {
			spin = target;
			velocity = 0;
		}

		showPlaying();
	});
	toggle.hidden = false;
	showPlaying();

	new ResizeObserver(() => {
		const density = Math.min(window.devicePixelRatio, MAX_DENSITY);
		wind.width = back.clientWidth;
		wind.height = back.clientHeight;

		for (const canvas of [back, front]) {
			canvas.width = wind.width * density;
			canvas.height = wind.height * density;
			canvas.getContext('2d')?.scale(density, density);
		}

		schedule();
	}).observe(back);

	new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		schedule();
	}).observe(stage);
}
