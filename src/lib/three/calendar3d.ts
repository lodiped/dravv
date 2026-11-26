import * as THREE from 'three';

export type CameraView = 'perspective' | 'front' | 'back' | 'side' | 'free';

const W = 1.7;
const L = 1.7;
const BOARD = 0.022;
const PAPER = 0.002;
const TAU = Math.PI * 2;
const FLIP_STEPS = 22;

export function buildTextureKeys(totalSheets: number): string[] {
	return [
		'base-front',
		'base-bottom',
		'base-back',
		...Array.from({ length: totalSheets * 2 }, (_, i) => `page-${String(i + 1).padStart(2, '0')}`)
	];
}

// Backward-compat export used by the edit panel for the default 13-sheet calendar
export const TEXTURE_KEYS = buildTextureKeys(13);

export interface CalendarState {
	turned: number;
	total: number;
	isFlipping: boolean;
	isBackView: boolean;
	view: CameraView;
	zoom: number;
	opening: number;
	ready: boolean;
	error: string | null;
	hoverTarget: 'leaf' | 'orbit';
}

export interface CalendarController {
	setView: (view: Exclude<CameraView, 'free'>) => void;
	setZoom: (zoom: number) => void;
	setOpening: (opening: number) => void;
	flipNext: () => void;
	flipPrev: () => void;
	reset: () => void;
	replaceTexture: (key: string, url: string) => Promise<void>;
	restoreOriginalTextures: () => void;
	exportImage: () => Promise<Blob | null>;
	dispose: () => void;
}

export interface CreateCalendarOptions {
	canvas: HTMLCanvasElement;
	assetBasePath?: string;
	/** Number of wire-O sheets (default 13). Must match the number of textures in assetBasePath. */
	totalSheets?: number;
	onStateChange: (state: CalendarState) => void;
}

const VIEW_ANGLES: Record<Exclude<CameraView, 'free'>, [number, number]> = {
	front: [0, 0.07],
	back: [Math.PI, 0.07],
	side: [Math.PI / 2, 0.14],
	perspective: [0.38, 0.2]
};

type Vec3 = [number, number, number];
type Vec2 = [number, number];

interface FlipState {
	i: number;
	t: number;
	from: number;
	to: number;
	start: number;
	duration: number;
	manual: boolean;
	dir: 1 | -1;
}

interface PageRow {
	p: Vec3;
	n: Vec3;
	v: number;
}

interface SheetGroup {
	frontMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
	backMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
	edgeMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0]
];
const unit = (a: Vec3): Vec3 => {
	const len = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / len, a[1] / len, a[2] / len];
};

function getDims(opening: number) {
	const d = 0.075 + 0.925 * opening;
	const h = Math.sqrt(L * L - (d * d) / 4);
	return { d, h, a: Math.asin(d / (2 * L)), top: h + 0.035 };
}

function appendQuad(
	pos: number[],
	norm: number[],
	uvs: number[],
	ps: [Vec3, Vec3, Vec3, Vec3],
	ns: [Vec3, Vec3, Vec3, Vec3] | Vec3,
	uv: [Vec2, Vec2, Vec2, Vec2]
) {
	const n0 = Array.isArray(ns[0]) ? (ns as [Vec3, Vec3, Vec3, Vec3])[0] : (ns as Vec3);
	const n1 = Array.isArray(ns[0]) ? (ns as [Vec3, Vec3, Vec3, Vec3])[1] : (ns as Vec3);
	const n2 = Array.isArray(ns[0]) ? (ns as [Vec3, Vec3, Vec3, Vec3])[2] : (ns as Vec3);
	const n3 = Array.isArray(ns[0]) ? (ns as [Vec3, Vec3, Vec3, Vec3])[3] : (ns as Vec3);
	const normals: [Vec3, Vec3, Vec3, Vec3] = [n0, n1, n2, n3];

	const e1 = sub(ps[1], ps[0]);
	const e2 = sub(ps[2], ps[0]);
	const ccw = dot(cross(e1, e2), n0) >= 0;
	const indices = ccw ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];

	for (const idx of indices) {
		pos.push(ps[idx][0], ps[idx][1], ps[idx][2]);
		norm.push(normals[idx][0], normals[idx][1], normals[idx][2]);
		uvs.push(uv[idx][0], uv[idx][1]);
	}
}

function buildBufferGeometry(pos: number[], norm: number[], uvs: number[]): THREE.BufferGeometry {
	const geom = new THREE.BufferGeometry();
	geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	geom.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
	geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
	geom.computeBoundingSphere();
	return geom;
}

function applyPunchHoles(material: THREE.MeshStandardMaterial) {
	material.customProgramCacheKey = () => 'calendar-punch-holes-v1';
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec2 vHoleUv;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHoleUv = uv;');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying vec2 vHoleUv;')
			.replace(
				'#include <clipping_planes_fragment>',
				`#include <clipping_planes_fragment>
				float hx = (vHoleUv.x - 0.5) * 1.7;
				float hk = abs(hx - floor(hx / 0.085 + 0.5) * 0.085);
				if (abs(hx) < 0.79 && hk < 0.021 && abs(vHoleUv.y - 0.034) < 0.012) discard;`
			);
	};
}

function createFaceGeometry(
	top: Vec3,
	bottom: Vec3,
	normal: Vec3,
	depth: number,
	mirror: boolean,
	u0 = 0,
	u1 = 1,
	v0 = 0,
	v1 = 1
): { geom: THREE.BufferGeometry; corners: [Vec3, Vec3, Vec3, Vec3] } {
	const t = add(top, mul(normal, depth));
	const b = add(bottom, mul(normal, depth));
	const ps: [Vec3, Vec3, Vec3, Vec3] = [
		add(t, [-W / 2, 0, 0]),
		add(t, [W / 2, 0, 0]),
		add(b, [W / 2, 0, 0]),
		add(b, [-W / 2, 0, 0])
	];
	const us = mirror ? [u1, u0] : [u0, u1];
	const pos: number[] = [];
	const norm: number[] = [];
	const uvs: number[] = [];
	appendQuad(pos, norm, uvs, ps, normal, [
		[us[0], v0],
		[us[1], v0],
		[us[1], v1],
		[us[0], v1]
	]);
	return { geom: buildBufferGeometry(pos, norm, uvs), corners: ps };
}

function createEdgesGeometry(pairs: Array<[Vec3[], Vec3[]]>): THREE.BufferGeometry {
	const pos: number[] = [];
	const norm: number[] = [];
	const uvs: number[] = [];
	const defaultUv: [Vec2, Vec2, Vec2, Vec2] = [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1]
	];
	for (const [a, b] of pairs) {
		for (let i = 0; i < 4; i++) {
			const j = (i + 1) % 4;
			const n = unit(cross(sub(a[j], a[i]), sub(b[i], a[i])));
			appendQuad(pos, norm, uvs, [a[i], a[j], b[j], b[i]], n, defaultUv);
		}
	}
	return buildBufferGeometry(pos, norm, uvs);
}

function createWireGeometry(): THREE.BufferGeometry {
	const pos: number[] = [];
	const norm: number[] = [];
	const uvs: number[] = [];
	const R = 0.068;
	const r = 0.0058;
	const J = 28;
	const K = 7;

	const pointAt = (x: number, t: number, s: number): Vec3 => {
		const rr = R + r * Math.cos(s);
		return [x + r * Math.sin(s), rr * Math.cos(t), rr * Math.sin(t)];
	};
	const normalAt = (t: number, s: number): Vec3 => [
		Math.sin(s),
		Math.cos(s) * Math.cos(t),
		Math.cos(s) * Math.sin(t)
	];
	const defaultUv: [Vec2, Vec2, Vec2, Vec2] = [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1]
	];

	for (let i = -9; i <= 9; i++) {
		for (const x of [i * 0.085 - 0.012, i * 0.085 + 0.012]) {
			for (let j = 0; j < J; j++) {
				for (let k = 0; k < K; k++) {
					const t0 = (TAU * j) / J;
					const t1 = (TAU * (j + 1)) / J;
					const s0 = (TAU * k) / K;
					const s1 = (TAU * (k + 1)) / K;
					appendQuad(
						pos,
						norm,
						uvs,
						[pointAt(x, t0, s0), pointAt(x, t1, s0), pointAt(x, t1, s1), pointAt(x, t0, s1)],
						[normalAt(t0, s0), normalAt(t1, s0), normalAt(t1, s1), normalAt(t0, s1)],
						defaultUv
					);
				}
			}
		}

		// Paired wire bottom bridge
		const cx = i * 0.085;
		const a: Vec3 = [cx - 0.012, -R, 0];
		const b: Vec3 = [cx + 0.012, -R, 0];
		appendQuad(
			pos,
			norm,
			uvs,
			[add(a, [0, 0, -r]), add(b, [0, 0, -r]), add(b, [0, 0, r]), add(a, [0, 0, r])],
			[0, -1, 0],
			defaultUv
		);
	}

	return buildBufferGeometry(pos, norm, uvs);
}

function createStudioFloorMaterial(): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: {},
		vertexShader: `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			varying vec2 vUv;
			void main() {
				vec2 p = (vUv - 0.5) * 2.0;
				float dist = length(p);
				// Subtle studio pool light on dark surface
				float halo = 0.085 * exp(-dist * dist * 2.4) * (1.0 - smoothstep(0.65, 1.0, dist));
				// Contact shadow directly beneath the calendar stand
				vec2 footprint = p / vec2(0.56, 0.42);
				float contact = 0.55 * exp(-dot(footprint, footprint) * 2.6);
				vec3 col = vec3(0.88, 0.92, 0.89) * halo * (1.0 - contact);
				float alpha = clamp(halo + contact * 0.35, 0.0, 1.0) * (1.0 - smoothstep(0.75, 1.0, dist));
				gl_FragColor = vec4(col, alpha);
			}
		`
	});
}

function computePageRows(
	i: number,
	turned: number,
	flip: FlipState | null,
	d: ReturnType<typeof getDims>,
	totalSheets: number
): PageRow[] {
	let angle: number;
	let offset: number;
	let bend = 0;

	const isBack = i < turned;
	angle = isBack ? TAU - d.a : d.a;
	offset = isBack ? -(BOARD + (i + 1) * PAPER) : BOARD + (totalSheets - i) * PAPER;

	if (flip && i === flip.i) {
		const t = flip.t;
		angle = d.a + (TAU - 2 * d.a) * t;
		offset = (1 - t) * (BOARD + (totalSheets - i) * PAPER) - t * (BOARD + (i + 1) * PAPER);
		bend = 0.26 * Math.sin(Math.PI * t);
	}

	const pivot: Vec3 = [0, d.top, 0];
	const steps = bend ? FLIP_STEPS : 1;
	const rows: PageRow[] = [];
	let pos = add(pivot, mul([0, -Math.cos(angle), Math.sin(angle)], 0.025));

	for (let j = 0; j <= steps; j++) {
		const v = j / steps;
		const ang = angle + bend * Math.sin(Math.PI * v);
		const norm: Vec3 = [0, Math.sin(ang), Math.cos(ang)];
		if (j > 0) {
			const prev = (j - 0.5) / steps;
			const aa = angle + bend * Math.sin(Math.PI * prev);
			pos = add(pos, mul([0, -Math.cos(aa), Math.sin(aa)], L / steps));
		}
		rows.push({ p: add(pos, mul(norm, offset)), n: norm, v });
	}
	return rows;
}

function buildSheetGeometries(rows: PageRow[]) {
	const posF: number[] = [];
	const normF: number[] = [];
	const uvF: number[] = [];

	const posB: number[] = [];
	const normB: number[] = [];
	const uvB: number[] = [];

	const posE: number[] = [];
	const normE: number[] = [];
	const uvE: number[] = [];

	const pt = (row: PageRow, x: number, sign: number): Vec3 =>
		add(add(row.p, [x, 0, 0]), mul(row.n, (sign * PAPER) / 2));

	const edgeUv: [Vec2, Vec2, Vec2, Vec2] = [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1]
	];

	for (let j = 0; j < rows.length - 1; j++) {
		const r = rows[j];
		const s = rows[j + 1];

		// Front face (sign = 1)
		appendQuad(
			posF,
			normF,
			uvF,
			[pt(r, -W / 2, 1), pt(r, W / 2, 1), pt(s, W / 2, 1), pt(s, -W / 2, 1)],
			[r.n, r.n, s.n, s.n],
			[
				[0, r.v],
				[1, r.v],
				[1, s.v],
				[0, s.v]
			]
		);

		// Back face (sign = -1)
		appendQuad(
			posB,
			normB,
			uvB,
			[pt(r, -W / 2, -1), pt(r, W / 2, -1), pt(s, W / 2, -1), pt(s, -W / 2, -1)],
			[mul(r.n, -1), mul(r.n, -1), mul(s.n, -1), mul(s.n, -1)],
			[
				[1, r.v],
				[0, r.v],
				[0, s.v],
				[1, s.v]
			]
		);

		// Left and right paper edges
		for (const x of [-W / 2, W / 2]) {
			appendQuad(
				posE,
				normE,
				uvE,
				[pt(r, x, 1), pt(s, x, 1), pt(s, x, -1), pt(r, x, -1)],
				[Math.sign(x), 0, 0],
				edgeUv
			);
		}
	}

	// Top and bottom paper edges
	const first = rows[0];
	const last = rows[rows.length - 1];
	appendQuad(
		posE,
		normE,
		uvE,
		[pt(first, -W / 2, 1), pt(first, W / 2, 1), pt(first, W / 2, -1), pt(first, -W / 2, -1)],
		[0, 1, 0],
		edgeUv
	);
	appendQuad(
		posE,
		normE,
		uvE,
		[pt(last, -W / 2, 1), pt(last, W / 2, 1), pt(last, W / 2, -1), pt(last, -W / 2, -1)],
		[0, -1, 0],
		edgeUv
	);

	return {
		front: buildBufferGeometry(posF, normF, uvF),
		back: buildBufferGeometry(posB, normB, uvB),
		edge: buildBufferGeometry(posE, normE, uvE)
	};
}

function shortestAngleDiff(from: number, to: number): number {
	return ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}

export function createCalendar3D({
	canvas,
	assetBasePath = '/3d/assets',
	totalSheets: TOTAL_SHEETS = 13,
	onStateChange
}: CreateCalendarOptions): CalendarController {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		alpha: true,
		antialias: true,
		preserveDrawingBuffer: true
	});
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.setClearColor(0x000000, 0);
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.05;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);

	// Studio lighting tuned for dark background
	const hemiLight = new THREE.HemisphereLight(0xf6f8f6, 0x262b28, 1.35);
	scene.add(hemiLight);

	const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
	keyLight.position.set(-2.5, 4.5, 3.8);
	scene.add(keyLight);

	const fillLight = new THREE.DirectionalLight(0xdce5df, 0.85);
	fillLight.position.set(3.2, 2.2, -3.5);
	scene.add(fillLight);

	const rimLight = new THREE.DirectionalLight(0xffffff, 0.45);
	rimLight.position.set(0, 3.0, -4.0);
	scene.add(rimLight);

	// Soft studio floor pool + contact shadow
	const floorGeo = new THREE.PlaneGeometry(4.8, 4.2);
	floorGeo.rotateX(-Math.PI / 2);
	const floorMat = createStudioFloorMaterial();
	const floorMesh = new THREE.Mesh(floorGeo, floorMat);
	floorMesh.position.y = 0.001;
	scene.add(floorMesh);

	// Mutable calendar state
	let opening = 1;
	let yaw = VIEW_ANGLES.perspective[0];
	let pitch = VIEW_ANGLES.perspective[1];
	let targetYaw: number | null = null;
	let targetPitch: number | null = null;
	let zoom = 1;
	let targetZoom: number | null = null;
	let turned = 0;
	let flip: FlipState | null = null;
	let view: CameraView = 'perspective';
	let ready = false;
	let error: string | null = null;
	let hoverTarget: 'leaf' | 'orbit' = 'orbit';
	let disposed = false;

	const textures: Record<string, THREE.Texture> = {};
	const originalTextures: Record<string, THREE.Texture> = {};
	const disposableMaterials: THREE.Material[] = [floorMat];
	const disposableGeometries: THREE.BufferGeometry[] = [floorGeo];

	const baseGroup = new THREE.Group();
	const sheetsGroup = new THREE.Group();
	scene.add(baseGroup);
	scene.add(sheetsGroup);

	// Wire-O rings
	const wireGeom = createWireGeometry();
	const wireMat = new THREE.MeshStandardMaterial({
		color: new THREE.Color(0.95, 0.96, 0.95),
		roughness: 0.25,
		metalness: 0.22
	});
	disposableGeometries.push(wireGeom);
	disposableMaterials.push(wireMat);
	const wireMesh = new THREE.Mesh(wireGeom, wireMat);
	scene.add(wireMesh);

	const sheetGroups: SheetGroup[] = [];
	const textureMaterials: Partial<Record<string, THREE.MeshStandardMaterial>> = {};

	let baseMaterials: {
		insideBoardMat: THREE.MeshStandardMaterial;
		edgeBoardMat: THREE.MeshStandardMaterial;
		insideBottomMat: THREE.MeshStandardMaterial;
		edgeBottomMat: THREE.MeshStandardMaterial;
		frontMat: THREE.MeshStandardMaterial;
		backMat: THREE.MeshStandardMaterial;
		bottomMat: THREE.MeshStandardMaterial;
	} | null = null;

	function emitState() {
		onStateChange({
			turned,
			total: TOTAL_SHEETS,
			isFlipping: !!flip,
			isBackView: Math.cos(yaw) < 0,
			view,
			zoom,
			opening,
			ready,
			error,
			hoverTarget
		});
	}

	function updateCamera() {
		const width = Math.max(1, canvas.clientWidth);
		const height = Math.max(1, canvas.clientHeight);
		const aspect = width / height;
		const d = getDims(opening);

		camera.aspect = aspect;
		camera.updateProjectionMatrix();

		const dist = (4.35 / zoom) * Math.max(1, 0.78 / aspect);
		const target = new THREE.Vector3(0, d.h * 0.51, 0);
		camera.position.set(
			target.x + dist * Math.cos(pitch) * Math.sin(yaw),
			target.y + dist * Math.sin(pitch),
			target.z + dist * Math.cos(pitch) * Math.cos(yaw)
		);
		camera.lookAt(target);
	}

	function initBaseMaterials() {
		const insideBoardMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(0.55, 0.57, 0.53),
			roughness: 0.88,
			metalness: 0
		});
		applyPunchHoles(insideBoardMat);

		const edgeBoardMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(0.16, 0.3, 0.21),
			roughness: 0.75,
			metalness: 0.02
		});

		const insideBottomMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(0.53, 0.56, 0.51),
			roughness: 0.88,
			metalness: 0
		});

		const edgeBottomMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(0.18, 0.29, 0.2),
			roughness: 0.75,
			metalness: 0.02
		});

		const frontMat = new THREE.MeshStandardMaterial({
			map: textures['base-front'],
			roughness: 0.68,
			metalness: 0.02
		});
		applyPunchHoles(frontMat);

		const backMat = new THREE.MeshStandardMaterial({
			map: textures['base-back'],
			roughness: 0.68,
			metalness: 0.02
		});
		applyPunchHoles(backMat);

		const bottomMat = new THREE.MeshStandardMaterial({
			map: textures['base-bottom'],
			roughness: 0.72,
			metalness: 0.02
		});

		textureMaterials['base-front'] = frontMat;
		textureMaterials['base-back'] = backMat;
		textureMaterials['base-bottom'] = bottomMat;

		disposableMaterials.push(
			insideBoardMat,
			edgeBoardMat,
			insideBottomMat,
			edgeBottomMat,
			frontMat,
			backMat,
			bottomMat
		);

		baseMaterials = {
			insideBoardMat,
			edgeBoardMat,
			insideBottomMat,
			edgeBottomMat,
			frontMat,
			backMat,
			bottomMat
		};
	}

	function rebuildBase() {
		if (!baseMaterials) return;
		const {
			insideBoardMat,
			edgeBoardMat,
			insideBottomMat,
			edgeBottomMat,
			frontMat,
			backMat,
			bottomMat
		} = baseMaterials;

		while (baseGroup.children.length > 0) {
			const child = baseGroup.children[0] as THREE.Mesh;
			baseGroup.remove(child);
			child.geometry.dispose();
		}

		const d = getDims(opening);
		const top: Vec3 = [0, d.h, 0];
		const frontBottom: Vec3 = [0, 0.017, d.d / 2];
		const backBottom: Vec3 = [0, 0.017, -d.d / 2];

		const addBoardPanel = (
			t: Vec3,
			b: Vec3,
			n: Vec3,
			mat: THREE.MeshStandardMaterial,
			mirror: boolean
		) => {
			const out = createFaceGeometry(t, b, n, BOARD / 2, mirror);
			const ins = createFaceGeometry(t, b, mul(n, -1), BOARD / 2, !mirror);
			const edgeGeo = createEdgesGeometry([[out.corners, ins.corners]]);

			baseGroup.add(new THREE.Mesh(out.geom, mat));
			baseGroup.add(new THREE.Mesh(ins.geom, insideBoardMat));
			baseGroup.add(new THREE.Mesh(edgeGeo, edgeBoardMat));
		};

		addBoardPanel(top, frontBottom, [0, Math.sin(d.a), Math.cos(d.a)], frontMat, false);
		addBoardPanel(top, backBottom, [0, Math.sin(d.a), -Math.cos(d.a)], backMat, true);

		const mid: Vec3 = [0, 0.017 + Math.sqrt(Math.max(0, 0.25 - (d.d * d.d) / 4)), 0];
		const bottomEdgePairs: Array<[Vec3[], Vec3[]]> = [];

		for (const [t, q, v0, v1] of [
			[frontBottom, mid, 0, 0.5],
			[mid, backBottom, 0.5, 1]
		] as Array<[Vec3, Vec3, number, number]>) {
			const v = unit(sub(q, t));
			const n = unit(cross([1, 0, 0], v));
			const out = createFaceGeometry(t, q, mul(n, -1), BOARD / 2, false, 0, 1, v0, v1);
			const ins = createFaceGeometry(t, q, n, BOARD / 2, false);
			baseGroup.add(new THREE.Mesh(out.geom, bottomMat));
			baseGroup.add(new THREE.Mesh(ins.geom, insideBottomMat));
			bottomEdgePairs.push([out.corners, ins.corners]);
		}
		baseGroup.add(new THREE.Mesh(createEdgesGeometry(bottomEdgePairs), edgeBottomMat));

		wireMesh.position.y = d.top - 0.022;
	}

	function initSheets() {
		const paperEdgeMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(0.87, 0.87, 0.83),
			roughness: 0.85,
			metalness: 0
		});
		disposableMaterials.push(paperEdgeMat);

		const d = getDims(opening);

		for (let i = 0; i < TOTAL_SHEETS; i++) {
			const frontKey = `page-${String(i * 2 + 1).padStart(2, '0')}`;
			const backKey = `page-${String(i * 2 + 2).padStart(2, '0')}`;

			const frontMat = new THREE.MeshStandardMaterial({
				map: textures[frontKey],
				roughness: 0.42,
				metalness: 0.04
			});
			applyPunchHoles(frontMat);

			const backMat = new THREE.MeshStandardMaterial({
				map: textures[backKey],
				roughness: 0.42,
				metalness: 0.04
			});
			applyPunchHoles(backMat);

			textureMaterials[frontKey] = frontMat;
			textureMaterials[backKey] = backMat;
			disposableMaterials.push(frontMat, backMat);

			const geos = buildSheetGeometries(computePageRows(i, turned, flip, d, TOTAL_SHEETS));
			const frontMesh = new THREE.Mesh(geos.front, frontMat);
			const backMesh = new THREE.Mesh(geos.back, backMat);
			const edgeMesh = new THREE.Mesh(geos.edge, paperEdgeMat);

			sheetsGroup.add(frontMesh, backMesh, edgeMesh);
			sheetGroups.push({ frontMesh, backMesh, edgeMesh });
		}
	}

	function updateSheetGeometry(i: number) {
		const group = sheetGroups[i];
		if (!group) return;
		const d = getDims(opening);
		const geos = buildSheetGeometries(computePageRows(i, turned, flip, d, TOTAL_SHEETS));

		group.frontMesh.geometry.dispose();
		group.backMesh.geometry.dispose();
		group.edgeMesh.geometry.dispose();

		group.frontMesh.geometry = geos.front;
		group.backMesh.geometry = geos.back;
		group.edgeMesh.geometry = geos.edge;
	}

	function updateAllSheets() {
		for (let i = 0; i < TOTAL_SHEETS; i++) {
			updateSheetGeometry(i);
		}
	}

	function startFlip(dir: 1 | -1) {
		if (!ready || flip || (dir > 0 && turned === TOTAL_SHEETS) || (dir < 0 && turned === 0)) {
			return;
		}
		flip = {
			i: dir > 0 ? turned : turned - 1,
			t: dir > 0 ? 0 : 1,
			from: dir > 0 ? 0 : 1,
			to: dir > 0 ? 1 : 0,
			start: performance.now(),
			duration: 750,
			manual: false,
			dir
		};
		emitState();
	}

	function setView(v: Exclude<CameraView, 'free'>) {
		view = v;
		const [ty, tp] = VIEW_ANGLES[v];
		targetYaw = yaw + shortestAngleDiff(yaw, ty);
		targetPitch = tp;
		emitState();
	}

	function setZoom(v: number) {
		zoom = Math.max(0.65, Math.min(2.2, v));
		targetZoom = null;
		updateCamera();
		emitState();
	}

	function setOpening(v: number) {
		if (!ready || flip) return;
		opening = Math.max(0, Math.min(1, v));
		rebuildBase();
		updateAllSheets();
		updateCamera();
		emitState();
	}

	function reset() {
		view = 'perspective';
		const [ty, tp] = VIEW_ANGLES.perspective;
		targetYaw = yaw + shortestAngleDiff(yaw, ty);
		targetPitch = tp;
		targetZoom = 1;
		if (ready && !flip && opening !== 1) {
			opening = 1;
			rebuildBase();
			updateAllSheets();
			updateCamera();
		}
		emitState();
	}

	// Raycasting & pointer gesture state
	const raycaster = new THREE.Raycaster();
	const pointerNdc = new THREE.Vector2();
	const pointers = new Map<number, Vec2>();
	let pinchDist = 0;

	interface Gesture {
		x: number;
		y: number;
		lx: number;
		ly: number;
		moved: boolean;
		hitDir: (1 | -1) | null;
		mode: 'leaf' | 'orbit';
	}
	let gesture: Gesture | null = null;

	function getCanvasLocal(e: PointerEvent): Vec2 {
		const rect = canvas.getBoundingClientRect();
		return [e.clientX - rect.left, e.clientY - rect.top];
	}

	function hitActiveSheet(x: number, y: number): { dir: 1 | -1; corner: boolean } | null {
		if (!ready || flip) return null;
		const back = Math.cos(yaw) < 0;
		const i = back ? turned - 1 : turned;
		if (i < 0 || i >= TOTAL_SHEETS) return null;

		const group = sheetGroups[i];
		if (!group) return null;

		const width = Math.max(1, canvas.clientWidth);
		const height = Math.max(1, canvas.clientHeight);
		pointerNdc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
		raycaster.setFromCamera(pointerNdc, camera);

		const targetMesh = back ? group.backMesh : group.frontMesh;
		const hits = raycaster.intersectObject(targetMesh, false);
		if (hits.length === 0) return null;

		// Check proximity to bottom corners in screen space
		const d = getDims(opening);
		const rows = computePageRows(i, turned, null, d, TOTAL_SHEETS);
		const bottom = rows[rows.length - 1];
		const cornerPoints = [
			new THREE.Vector3(bottom.p[0] - W / 2, bottom.p[1], bottom.p[2]),
			new THREE.Vector3(bottom.p[0] + W / 2, bottom.p[1], bottom.p[2])
		];
		const minCornerDist = Math.min(
			...cornerPoints.map((pt) => {
				const proj = pt.project(camera);
				const sx = ((proj.x + 1) * width) / 2;
				const sy = ((1 - proj.y) * height) / 2;
				return Math.hypot(x - sx, y - sy);
			})
		);

		return {
			dir: back ? -1 : 1,
			corner: minCornerDist < 70
		};
	}

	function finishGesture(e: PointerEvent, cancel = false) {
		pointers.delete(e.pointerId);
		if (pointers.size > 0) {
			gesture = null;
			return;
		}
		if (flip?.manual) {
			const f = flip;
			const commit = !cancel && (f.dir > 0 ? f.t > 0.22 : f.t < 0.78);
			f.from = f.t;
			f.to = commit ? (f.dir > 0 ? 1 : 0) : f.dir > 0 ? 0 : 1;
			f.manual = false;
			f.start = performance.now();
			f.duration = 400;
			emitState();
		} else if (!cancel && gesture && !gesture.moved && gesture.hitDir) {
			startFlip(gesture.hitDir);
		}
		gesture = null;
		pinchDist = 0;
	}

	const onPointerDown = (e: PointerEvent) => {
		canvas.setPointerCapture(e.pointerId);
		const [x, y] = getCanvasLocal(e);
		pointers.set(e.pointerId, [x, y]);

		if (pointers.size === 2) {
			if (flip?.manual) {
				const idx = flip.i;
				flip = null;
				updateSheetGeometry(idx);
			}
			gesture = null;
			const pts = Array.from(pointers.values());
			pinchDist = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
			return;
		}

		const hit = hitActiveSheet(x, y);
		gesture = {
			x,
			y,
			lx: x,
			ly: y,
			moved: false,
			hitDir: hit ? hit.dir : null,
			mode: hit?.corner ? 'leaf' : 'orbit'
		};
	};

	const onPointerMove = (e: PointerEvent) => {
		const [x, y] = getCanvasLocal(e);

		if (!pointers.has(e.pointerId)) {
			if (pointers.size === 0 && ready) {
				const nextHover = hitActiveSheet(x, y) ? 'leaf' : 'orbit';
				if (nextHover !== hoverTarget) {
					hoverTarget = nextHover;
					emitState();
				}
			}
			return;
		}

		pointers.set(e.pointerId, [x, y]);

		if (pointers.size === 2) {
			const pts = Array.from(pointers.values());
			const nextPinch = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
			if (pinchDist > 0) {
				setZoom((zoom * nextPinch) / pinchDist);
			}
			pinchDist = nextPinch;
			return;
		}

		if (!gesture) return;
		const dx = x - gesture.lx;
		const dy = y - gesture.ly;
		gesture.lx = x;
		gesture.ly = y;

		const distance = Math.hypot(x - gesture.x, y - gesture.y);
		if (distance > 6) gesture.moved = true;
		if (!gesture.moved) return;

		if (gesture.mode === 'leaf' && gesture.hitDir) {
			if (!flip) {
				const dir = gesture.hitDir;
				flip = {
					i: dir > 0 ? turned : turned - 1,
					t: dir > 0 ? 0 : 1,
					from: dir > 0 ? 0 : 1,
					to: dir > 0 ? 1 : 0,
					start: performance.now(),
					duration: 400,
					manual: true,
					dir
				};
				emitState();
			}
			const progress = Math.min(0.99, distance / 220);
			flip.t = flip.dir > 0 ? progress : 1 - progress;
			updateSheetGeometry(flip.i);
		} else {
			targetYaw = null;
			targetPitch = null;
			const prevBack = Math.cos(yaw) < 0;
			yaw -= dx * 0.008;
			pitch = Math.max(-1.2, Math.min(1.35, pitch + dy * 0.007));
			const nextBack = Math.cos(yaw) < 0;
			if (view !== 'free' || prevBack !== nextBack) {
				view = 'free';
				emitState();
			} else {
				view = 'free';
			}
			updateCamera();
		}
	};

	const onPointerUp = (e: PointerEvent) => finishGesture(e);
	const onPointerCancel = (e: PointerEvent) => finishGesture(e, true);
	const onPointerLeave = () => {
		if (hoverTarget !== 'orbit') {
			hoverTarget = 'orbit';
			emitState();
		}
	};

	const onWheel = (e: WheelEvent) => {
		e.preventDefault();
		setZoom(zoom * Math.exp(-e.deltaY * 0.001));
	};

	const onKeyDown = (e: KeyboardEvent) => {
		const activeTag = document.activeElement?.tagName;
		if (activeTag && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(activeTag)) return;
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			startFlip(1);
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			startFlip(-1);
		}
	};

	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerCancel);
	canvas.addEventListener('pointerleave', onPointerLeave);
	canvas.addEventListener('wheel', onWheel, { passive: false });
	document.addEventListener('keydown', onKeyDown);

	function resize() {
		const width = Math.max(1, canvas.clientWidth);
		const height = Math.max(1, canvas.clientHeight);
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		renderer.setSize(width, height, false);
		updateCamera();
	}

	const resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(canvas);
	resize();

	// Animation loop
	let rafId = 0;
	const tick = (now: number) => {
		if (disposed) return;

		// Smooth preset camera transitions
		if (targetYaw !== null && targetPitch !== null) {
			const dy = targetYaw - yaw;
			const dp = targetPitch - pitch;
			const dz = targetZoom !== null ? targetZoom - zoom : 0;
			if (Math.abs(dy) < 0.001 && Math.abs(dp) < 0.001 && Math.abs(dz) < 0.001) {
				yaw = targetYaw;
				pitch = targetPitch;
				if (targetZoom !== null) zoom = targetZoom;
				targetYaw = null;
				targetPitch = null;
				targetZoom = null;
				emitState();
			} else {
				const prevBack = Math.cos(yaw) < 0;
				yaw += dy * 0.14;
				pitch += dp * 0.14;
				if (targetZoom !== null) zoom += dz * 0.14;
				if (prevBack !== Math.cos(yaw) < 0) emitState();
			}
			updateCamera();
		}

		// Page flip animation
		if (flip && !flip.manual) {
			const p = Math.min(1, (now - flip.start) / flip.duration);
			const eased = p * p * (3 - 2 * p);
			flip.t = flip.from + (flip.to - flip.from) * eased;
			updateSheetGeometry(flip.i);
			if (p === 1) {
				const completedIndex = flip.i;
				turned = flip.to === 1 ? flip.i + 1 : flip.i;
				flip = null;
				updateSheetGeometry(completedIndex);
				emitState();
			}
		}

		if (ready) {
			renderer.render(scene, camera);
		}
		rafId = requestAnimationFrame(tick);
	};
	rafId = requestAnimationFrame(tick);

	// Load all textures
	const textureKeys = buildTextureKeys(TOTAL_SHEETS);
	const loader = new THREE.TextureLoader();
	const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

	async function loadConfiguredTexture(url: string): Promise<THREE.Texture> {
		let tex: THREE.Texture;
		try {
			tex = await loader.loadAsync(url);
		} catch (err) {
			console.error('[calendar3d] Failed to load texture:', url, err);
			throw new Error(`Falha ao carregar: ${url}`, { cause: err });
		}
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.flipY = false;
		tex.anisotropy = maxAniso;
		tex.wrapS = THREE.ClampToEdgeWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		return tex;
	}

	async function replaceTexture(key: string, url: string) {
		const nextTex = await loadConfiguredTexture(url);
		if (disposed) {
			nextTex.dispose();
			return;
		}
		const prev = textures[key];
		if (prev && prev !== originalTextures[key]) {
			prev.dispose();
		}
		textures[key] = nextTex;
		const mat = textureMaterials[key];
		if (mat) {
			mat.map = nextTex;
			mat.needsUpdate = true;
		}
	}

	function restoreOriginalTextures() {
		for (const key of textureKeys) {
			const prev = textures[key];
			const orig = originalTextures[key];
			if (prev && prev !== orig) {
				prev.dispose();
			}
			if (orig) {
				textures[key] = orig;
				const mat = textureMaterials[key];
				if (mat) {
					mat.map = orig;
					mat.needsUpdate = true;
				}
			}
		}
	}

	async function exportImage(): Promise<Blob | null> {
		if (!ready || disposed) return null;
		renderer.render(scene, camera);
		const glCanvas = renderer.domElement;
		const out = document.createElement('canvas');
		out.width = glCanvas.width;
		out.height = glCanvas.height;
		const ctx = out.getContext('2d');
		if (!ctx) return null;

		const cx = out.width * 0.5;
		const cy = out.height * 0.4;
		const r = Math.max(out.width, out.height) * 0.78;
		const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
		grad.addColorStop(0, '#161c18');
		grad.addColorStop(0.55, '#080a08');
		grad.addColorStop(1, '#000000');
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, out.width, out.height);
		ctx.drawImage(glCanvas, 0, 0);

		return new Promise((resolve) => {
			out.toBlob((blob) => resolve(blob), 'image/png');
		});
	}

	Promise.all(
		textureKeys.map(async (key) => {
			const tex = await loadConfiguredTexture(`${assetBasePath}/${key}.jpg`);
			if (disposed) {
				tex.dispose();
				return;
			}
			textures[key] = originalTextures[key] = tex;
		})
	)
		.then(() => {
			if (disposed) return;
			initBaseMaterials();
			rebuildBase();
			initSheets();
			updateAllSheets();
			updateCamera();
			ready = true;
			emitState();
		})
		.catch((err) => {
			if (disposed) return;
			const detail = err instanceof Error ? ` (${err.message})` : '';
			error = `Não foi possível carregar as texturas do calendário.${detail}`;
			emitState();
		});

	return {
		setView,
		setZoom,
		setOpening,
		flipNext: () => startFlip(1),
		flipPrev: () => startFlip(-1),
		reset,
		replaceTexture,
		restoreOriginalTextures,
		exportImage,
		dispose: () => {
			disposed = true;
			cancelAnimationFrame(rafId);
			resizeObserver.disconnect();
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerUp);
			canvas.removeEventListener('pointercancel', onPointerCancel);
			canvas.removeEventListener('pointerleave', onPointerLeave);
			canvas.removeEventListener('wheel', onWheel);
			document.removeEventListener('keydown', onKeyDown);

			for (const g of sheetGroups) {
				g.frontMesh.geometry.dispose();
				g.backMesh.geometry.dispose();
				g.edgeMesh.geometry.dispose();
			}
			while (baseGroup.children.length > 0) {
				const child = baseGroup.children[0] as THREE.Mesh;
				baseGroup.remove(child);
				child.geometry.dispose();
			}
			for (const geom of disposableGeometries) geom.dispose();
			for (const mat of disposableMaterials) mat.dispose();
			for (const tex of new Set([...Object.values(textures), ...Object.values(originalTextures)])) {
				tex.dispose();
			}
			renderer.dispose();
		}
	};
}
