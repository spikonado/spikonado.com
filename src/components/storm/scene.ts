import {
	Box3,
	BoxGeometry,
	BufferGeometry,
	Color,
	DirectionalLight,
	DoubleSide,
	Euler,
	Float32BufferAttribute,
	Group,
	MathUtils,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	NeutralToneMapping,
	PerspectiveCamera,
	PlaneGeometry,
	PMREMGenerator,
	Quaternion,
	Scene,
	ShadowMaterial,
	SRGBColorSpace,
	TextureLoader,
	Vector3,
	WebGLRenderer,
	type Object3D,
	type Texture
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import simulator from '@/assets/projects/rcj.webp';
import controllerTop from '@/assets/storm/controller-top.webp';
import devboardTop from '@/assets/storm/devboard-top.webp';
import partsUrl from '@/assets/storm/parts.glb?url';

export type Product = 'robot' | 'board' | 'app';

export interface Storm {
	show: (product: Product) => void;
	setPlaying: (playing: boolean) => void;
	dispose: () => void;
}

interface Part {
	object: Object3D;
	product: Product;
	home: Vector3;
	storm: { height: number; angle: number; scale: number; tumble: Vector3 };
	/** 0 in the storm, 1 in the finished product. */
	landed: number;
	move?: { from: number; to: number; start: number };
}

const POSES: Record<Product, { scale: number; y: number; tilt: Euler; yaw: number }> = {
	robot: { scale: 1, y: 0.2, tilt: new Euler(), yaw: 0.55 },
	board: { scale: 1.06, y: 1.08, tilt: new Euler(1.02, 0, -0.42, 'ZXY'), yaw: -0.2 },
	app: { scale: 0.76, y: 1.05, tilt: new Euler(), yaw: -0.42 }
};

const MOVE_MS = 850;
const LIFT_STAGGER_MS = 22;
const LAND_STAGGER_MS = 60;
const LAND_DELAY_MS = 380;
const WIDE_SCREEN = 1024;
const VIEW_HEIGHT = 6;
const CAMERA_DISTANCE = 13;

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const funnelRadius = (height: number) => 0.6 + 1.75 * height ** 1.3;
const funnelY = (height: number) => 2.3 + 1.75 * height;
const funnelSpeed = (height: number) => 1 - 0.55 * height;

function seededRandom(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;

		return seed / 2147483647;
	};
}

function texturedBox(size: [number, number, number], face: number, map: Texture, sides: string) {
	const plain = new MeshStandardMaterial({ color: sides, roughness: 0.6 });
	const materials = Array.from({ length: 6 }, () => plain);
	materials[face] = new MeshStandardMaterial({ map, roughness: 0.55 });

	return new Mesh(new BoxGeometry(...size), materials);
}

/** VarioBot's outer walls are see-through so its wheels, board and battery stay visible. */
const SHELLS = new Set(['robotmobility', 'robotcontroller', 'robotpower']);

const TOP = 2;
const FRONT = 4;

/** The RCJ Line Studio screenshot, cut into the panels its interface is made of. */
function appPanels(screenshot: Texture): { object: Mesh; home: Vector3 }[] {
	const size = 2.5;
	const pixels = 720;

	const crop = (left: number, top: number, right: number, bottom: number, z: number) => {
		const map = screenshot.clone();
		map.repeat.set((right - left) / pixels, (bottom - top) / pixels);
		map.offset.set(left / pixels, 1 - bottom / pixels);

		return {
			object: texturedBox(
				[((right - left) / pixels) * size, ((bottom - top) / pixels) * size, 0.05],
				FRONT,
				map,
				'#f4f7f9'
			),
			home: new Vector3(
				((left + right) / 2 / pixels - 0.5) * size,
				(0.5 - (top + bottom) / 2 / pixels) * size,
				z
			)
		};
	};

	const backing = new Mesh(
		new BoxGeometry(size + 0.14, size + 0.14, 0.07),
		new MeshStandardMaterial({ color: '#0e1416', roughness: 0.5 })
	);

	return [
		{ object: backing, home: new Vector3() },
		crop(0, 0, 317, 720, 0.1),
		crop(330, 40, 700, 160, 0.14),
		crop(340, 225, 696, 498, 0.26),
		crop(340, 520, 696, 590, 0.18),
		crop(340, 600, 696, 668, 0.18)
	];
}

function windRibbon(height: number, start: number, sweep: number, width: number) {
	const steps = 48;
	const positions: number[] = [];
	const indices: number[] = [];

	for (let i = 0; i <= steps; i++) {
		const along = i / steps;
		const angle = start + sweep * along;
		const h = height + 0.07 * along;
		const half = (width * Math.sin(Math.PI * along) ** 0.7) / 2;
		const r = funnelRadius(h) + 0.12;
		const [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
		positions.push(x, funnelY(h) - half, z, x, funnelY(h) + half, z);

		if (i < steps) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
	}

	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setIndex(indices);

	return geometry;
}

export async function createStorm(
	canvas: HTMLCanvasElement,
	{ reducedMotion }: { reducedMotion: boolean }
): Promise<Storm> {
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	renderer.toneMapping = NeutralToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.shadowMap.enabled = true;

	const textures = new TextureLoader();

	const loadTexture = async (url: string) => {
		const texture = await textures.loadAsync(url);
		texture.colorSpace = SRGBColorSpace;
		texture.anisotropy = 8;

		return texture;
	};

	const [model, controllerMap, devboardMap, simulatorMap] = await Promise.all([
		new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(partsUrl),
		loadTexture(controllerTop.src),
		loadTexture(devboardTop.src),
		loadTexture(simulator.src)
	]).catch((cause: unknown) => {
		renderer.dispose();
		throw cause;
	});

	const scene = new Scene();
	const environment = new PMREMGenerator(renderer);
	scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
	scene.environmentIntensity = 0.62;
	environment.dispose();

	const sun = new DirectionalLight('#fff6e6', 2.1);
	sun.position.set(-4, 9, 5);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.radius = 5;
	sun.shadow.normalBias = 0.02;
	Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -4, near: 1, far: 20 });
	scene.add(sun);

	const ground = new Mesh(
		new PlaneGeometry(14, 14),
		new ShadowMaterial({ color: new Color('#17466b'), opacity: 0.24 })
	);

	ground.rotation.x = -Math.PI / 2;
	ground.receiveShadow = true;
	scene.add(ground);

	const random = seededRandom(11);
	const parts: Part[] = [];

	const addPart = (object: Object3D, product: Product, home: Vector3) => {
		const extent = new Box3().setFromObject(object).getSize(new Vector3());
		const size = 0.4 + random() * 0.3;
		parts.push({
			object,
			product,
			home,
			landed: 0,
			storm: {
				height: 0.08 + 0.92 * random(),
				angle: random() * Math.PI * 2,
				scale: Math.min(size / Math.max(...extent), 2.4),
				tumble: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2.4)
			}
		});
		object.traverse((child) => {
			child.castShadow = child.receiveShadow = true;
		});
		scene.add(object);
	};

	const partMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.48 });

	const shellMaterial = new MeshStandardMaterial({
		vertexColors: true,
		roughness: 0.3,
		transparent: true,
		opacity: 0.3,
		depthWrite: false
	});

	for (const node of model.scene.children.filter((child) => child instanceof Mesh)) {
		// GLTFLoader strips the dot from node names, so "robot.urc" arrives as "roboturc".
		const product: Product = node.name.startsWith('robot') ? 'robot' : 'board';
		node.material = SHELLS.has(node.name) ? shellMaterial : partMaterial;
		// Meshopt quantization leaves its dequantizing scale on the node, so wrap it.
		const holder = new Group();
		const home = node.position.clone();
		node.position.set(0, 0, 0);
		holder.add(node);

		if (node.name === 'roboturc') {
			const substrate = texturedBox([1.1, 0.016, 0.9], TOP, controllerMap, '#b3201a');
			substrate.position.set(-0.15, 0.488, 0).sub(home);
			holder.add(substrate);
		}

		addPart(holder, product, home);
	}

	addPart(
		texturedBox([0.728, 0.04, 2.041], TOP, devboardMap, '#2f6b4a'),
		'board',
		new Vector3(0, 0.02, 0)
	);

	for (const { object, home } of appPanels(simulatorMap)) addPart(object, 'app', home);

	const wind = new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide, toneMapped: false });

	const ribbons = Array.from({ length: 13 }, (_, i) => {
		const height = i / 13;

		const ribbon = new Mesh(
			windRibbon(height, random() * 6.3, 1.5 + random() * 1.6, 0.035 + 0.06 * height),
			wind
		);

		scene.add(ribbon);

		return { ribbon, speed: funnelSpeed(height) * 1.7 };
	});

	const camera = new PerspectiveCamera(
		MathUtils.radToDeg(2 * Math.atan(VIEW_HEIGHT / 2 / CAMERA_DISTANCE)),
		1,
		1,
		40
	);

	const target = new Vector3(0, 1.85, 0);
	camera.position.set(0, target.y + CAMERA_DISTANCE * 0.27, CAMERA_DISTANCE * 0.963);
	camera.lookAt(target);

	let current: Product | undefined;
	let playing = !reducedMotion;
	let visible = true;
	let frame = 0;
	let lastFrame = 0;
	let stormTime = 0;
	let pointer = 0;
	let lean = 0;

	const poseRotation = new Quaternion();
	const tiltRotation = new Quaternion();
	const stormRotation = new Quaternion();
	const upright = new Vector3(0, 1, 0);
	const landing = new Vector3();
	const spin = new Euler();

	function place(part: Part) {
		const { object, storm, landed, product, home } = part;
		const pose = POSES[product];
		const yaw = pose.yaw + Math.sin(stormTime * 0.45) * 0.22 + lean;
		poseRotation.setFromAxisAngle(upright, yaw).multiply(tiltRotation.setFromEuler(pose.tilt));
		landing.copy(home).multiplyScalar(pose.scale).applyQuaternion(poseRotation);
		landing.y += pose.y;

		const angle = storm.angle + stormTime * funnelSpeed(storm.height);
		const radius = funnelRadius(storm.height);
		const across = ease(Math.min(1, landed * 1.4));
		const down = ease(landed);
		object.position.set(
			MathUtils.lerp(Math.cos(angle) * radius, landing.x, across),
			MathUtils.lerp(funnelY(storm.height), landing.y, down),
			MathUtils.lerp(Math.sin(angle) * radius, landing.z, across)
		);
		spin.set(
			storm.angle + storm.tumble.x * stormTime,
			storm.tumble.y * stormTime,
			storm.angle * 2 + storm.tumble.z * stormTime
		);
		object.quaternion.copy(stormRotation.setFromEuler(spin)).slerp(poseRotation, across);
		object.scale.setScalar(MathUtils.lerp(storm.scale, pose.scale, across));
	}

	function draw(now: number) {
		frame = 0;
		const elapsed = Math.min(now - lastFrame, 50) / 1000;
		lastFrame = now;

		if (playing) {
			stormTime += elapsed;
			lean += (pointer * 0.35 - lean) * Math.min(1, elapsed * 4);
		}

		let moving = false;

		for (const part of parts) {
			if (part.move) {
				const progress = MathUtils.clamp((now - part.move.start) / MOVE_MS, 0, 1);
				part.landed = MathUtils.lerp(part.move.from, part.move.to, progress);

				if (progress === 1) part.move = undefined;
				else moving = true;
			}

			place(part);
		}

		for (const { ribbon, speed } of ribbons) ribbon.rotation.y = -stormTime * speed;
		renderer.render(scene, camera);

		if (playing || moving) schedule();
	}

	function schedule() {
		if (frame || !visible) return;
		frame = requestAnimationFrame(draw);
	}

	function resize() {
		const { clientWidth: width, clientHeight: height } = canvas;

		if (!width || !height) return;
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		const shift = window.innerWidth >= WIDE_SCREEN ? width * 0.215 : 0;
		camera.setViewOffset(width, height, -shift, 0, width, height);
		schedule();
	}

	const resizing = new ResizeObserver(resize);
	resizing.observe(canvas);

	const seeing = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		schedule();
	});

	seeing.observe(canvas);

	const followPointer = (event: PointerEvent) => {
		pointer = (event.clientX / window.innerWidth) * 2 - 1;
	};

	window.addEventListener('pointermove', followPointer, { passive: true });

	return {
		show(product) {
			if (product === current) return;
			const now = performance.now();
			const leaving = parts.filter((part) => part.product === current);

			const arriving = parts
				.filter((part) => part.product === product)
				.sort((a, b) => a.home.y - b.home.y || a.home.z - b.home.z);

			for (const [group, to, delay, stagger] of [
				[leaving.reverse(), 0, 0, LIFT_STAGGER_MS],
				[arriving, 1, current ? LAND_DELAY_MS : 0, LAND_STAGGER_MS]
			] as const) {
				group.forEach((part, index) => {
					if (reducedMotion) part.landed = to;
					else part.move = { from: part.landed, to, start: now + delay + index * stagger };
				});
			}

			current = product;
			schedule();
		},
		setPlaying(next) {
			playing = next;
			schedule();
		},
		dispose() {
			cancelAnimationFrame(frame);
			resizing.disconnect();
			seeing.disconnect();
			window.removeEventListener('pointermove', followPointer);
			renderer.dispose();
		}
	};
}
