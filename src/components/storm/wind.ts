const FLATTEN = 0.17;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const RIBBONS = 19;
const RIBBON_STEPS = 56;
const PUSH_REACH = 130;
const PUSH_DISTANCE = 46;

export interface Wind {
	width: number;
	height: number;
	turn: number;
	/** 0 in a calm storm, 1 in the fastest one. */
	gust: number;
	/** Ribbons bend away from here. */
	pointer?: { x: number; y: number; strength: number };
}

type Outline = { x: number; y: number }[];

function funnelPoint({ width, height, pointer }: Wind, rise: number, angle: number) {
	const rim = Math.min(width * 0.46, 740);
	const radius = 8 + rim * rise ** 1.35;
	const rimHeight = rim * FLATTEN + 20;
	const x = width / 2 + Math.cos(angle) * radius;
	const y = height - (height - rimHeight) * rise + Math.sin(angle) * radius * FLATTEN;

	if (!pointer) return { x, y };

	const [dx, dy] = [x - pointer.x, y - pointer.y];
	const distance = Math.hypot(dx, dy) || 1;

	const push =
		(PUSH_DISTANCE * pointer.strength * Math.exp(-((distance / PUSH_REACH) ** 2))) / distance;

	return { x: x + dx * push, y: y + dy * push };
}

/** The outlines of the ribbons on the near or far side of the funnel. */
export function windRibbons(wind: Wind, front: boolean): Outline[] {
	const outlines: Outline[] = [];

	for (let ribbon = 0; ribbon < RIBBONS; ribbon++) {
		const base = 0.95 * ((ribbon + 0.5) / RIBBONS) ** 1.3;
		const start = ribbon * GOLDEN_ANGLE + wind.turn * (1.5 - 0.9 * base);
		const sweep = 2 + (ribbon % 4) * 0.45 + wind.gust * 1.2;
		const thickness = (6 + 7 * base) * Math.min(1, wind.width / 900 + 0.3);
		let run: { x: number; y: number; half: number }[] = [];

		const endRun = () => {
			if (run.length > 1) {
				outlines.push([
					...run.map(({ x, y, half }) => ({ x, y: y - half })),
					...run.toReversed().map(({ x, y, half }) => ({ x, y: y + half }))
				]);
			}

			run = [];
		};

		for (let step = 0; step <= RIBBON_STEPS; step++) {
			const along = step / RIBBON_STEPS;
			const angle = start + sweep * along;

			if (Math.sin(angle) >= 0 === front) {
				const half = (thickness * Math.sin(Math.PI * along) ** 0.7) / 2;
				run.push({ ...funnelPoint(wind, base + 0.05 * along, angle), half });
			} else endRun();
		}

		endRun();
	}

	return outlines;
}
