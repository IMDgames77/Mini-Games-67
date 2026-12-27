import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const RACE_MAP_HD_URL = '/models/maps/map_hd.glb';

export type MapMeshBucket =
  | 'miniMap'
  | 'sky'
  | 'zeroAlpha'
  | 'pickupTrigger'
  | 'ramp'
  | 'pickupVisual'
  | 'wall'
  | 'track'
  | 'ignoreOutlier';

export interface MapMaterialAlphaInfo {
  name?: string;
  transparent?: boolean;
  opacity?: number;
}

/** Pure helper detecting the zero-alpha Sketchfab materials inside `map_hd.glb` */
export function isZeroAlphaMaterialMeta(info: MapMaterialAlphaInfo): boolean {
  const matName = (info.name || '').toLowerCase();
  if (matName.includes('road_hd_001__6') || matName.includes('hd_04_1')) return true;
  if (info.transparent && (info.opacity ?? 1) <= 0.01) return true;
  return false;
}

/** Pure helper detecting non-drivable decorative props inside `map_hd.glb` */
export function isDecorativePropName(meshName: string): boolean {
  const n = (meshName || '').toLowerCase();
  return /water|whale|palm|tree|ship|pirate|crab|arch|flower|grass|chair|umbrella|hut|house|boat|flag|cloud|bird/.test(n);
}

/** Pure helper classifying every node/mesh inside `map_hd.glb` into collision vs visual buckets */
export function classifyMapMeshName(
  meshName: string,
  matInfo: MapMaterialAlphaInfo,
  isFarOutlier = false
): MapMeshBucket {
  const n = (meshName || '').toLowerCase();
  const isZeroAlpha = isZeroAlphaMaterialMeta(matInfo);

  if (n.includes('mini_map_road')) return 'miniMap';
  if (n.includes('sky')) return 'sky';
  if (n.includes('daoju_02_1')) return 'pickupTrigger';
  if (isZeroAlpha) return 'zeroAlpha';
  if (n.includes('tiaotai_pz') || n.includes('tiaotai')) return 'ramp';
  if (n.includes('daoju_02')) return 'pickupVisual';
  if (isFarOutlier && n.includes('barrier_item_ht_fc')) return 'ignoreOutlier';
  if (n.includes('barrier')) return 'wall';
  if (isDecorativePropName(n)) return 'ignoreOutlier';
  if (n.includes('road') || n.includes('hd_01') || n.includes('hd_05')) return 'track';
  if (n.includes('hd_')) return 'track';
  return 'wall';
}

export interface SplineClampResult {
  x: number;
  z: number;
  vx: number;
  vz: number;
  hit: boolean;
  lateralOffset: number;
  nearestIdx: number;
}

/**
 * Unconditional invisible guardrail along the closed road spline so karts can never drive
 * into water, whale, palm trees, or escape past the outer shoulder.
 */
export function clampToRoadSpline(
  x: number,
  z: number,
  vx: number,
  vz: number,
  waypoints: ReadonlyArray<{ x: number; z: number }>,
  halfWidths: ReadonlyArray<number>,
  kartMargin = 0.72
): SplineClampResult {
  const n = waypoints.length;
  if (n < 3) {
    return { x, z, vx, vz, hit: false, lateralOffset: 0, nearestIdx: 0 };
  }

  let bestIdx = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < n; i++) {
    const dx = x - waypoints[i].x;
    const dz = z - waypoints[i].z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }

  // Project onto the best adjacent segment for smooth continuous lateral clamping
  const prev = waypoints[(bestIdx - 1 + n) % n];
  const cur = waypoints[bestIdx];
  const next = waypoints[(bestIdx + 1) % n];

  const evalSeg = (a: { x: number; z: number }, b: { x: number; z: number }) => {
    const sx = b.x - a.x;
    const sz = b.z - a.z;
    const len2 = Math.max(1e-6, sx * sx + sz * sz);
    const t = Math.max(0, Math.min(1, ((x - a.x) * sx + (z - a.z) * sz) / len2));
    const px = a.x + sx * t;
    const pz = a.z + sz * t;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    return { px, pz, sx, sz, len: Math.sqrt(len2), t, d2 };
  };

  const sPrev = evalSeg(prev, cur);
  const sNext = evalSeg(cur, next);
  const seg = sNext.d2 <= sPrev.d2 ? sNext : sPrev;

  const hwA = halfWidths[sNext.d2 <= sPrev.d2 ? bestIdx : (bestIdx - 1 + n) % n] ?? 7.5;
  const hwB = halfWidths[sNext.d2 <= sPrev.d2 ? (bestIdx + 1) % n : bestIdx] ?? 7.5;
  const rawHw = hwA * (1 - seg.t) + hwB * seg.t;
  const maxAllowed = Math.max(3.4, Math.min(10.5, rawHw) - kartMargin);

  const tx = seg.sx / seg.len;
  const tz = seg.sz / seg.len;
  // Right-hand perpendicular normal in XZ plane
  const nx = tz;
  const nz = -tx;
  const lat = (x - seg.px) * nx + (z - seg.pz) * nz;
  const absLat = Math.abs(lat);

  if (absLat <= maxAllowed) {
    return { x, z, vx, vz, hit: false, lateralOffset: lat, nearestIdx: bestIdx };
  }

  const sign = lat >= 0 ? 1 : -1;
  const clampedX = seg.px + nx * sign * maxAllowed;
  const clampedZ = seg.pz + nz * sign * maxAllowed;

  // Strip outward velocity component while keeping smooth tangential slide
  const vOut = (vx * nx + vz * nz) * sign;
  let nvx = vx;
  let nvz = vz;
  if (vOut > 0) {
    nvx -= nx * sign * vOut * 1.15;
    nvz -= nz * sign * vOut * 1.15;
  }
  nvx *= 0.94;
  nvz *= 0.94;

  return {
    x: clampedX,
    z: clampedZ,
    vx: nvx,
    vz: nvz,
    hit: true,
    lateralOffset: sign * maxAllowed,
    nearestIdx: bestIdx,
  };
}

export interface RaceMapSpawnPoint {
  position: THREE.Vector3;
  heading: number;
}

export interface RaceMapLayout {
  waypoints: THREE.Vector3[];
  halfWidths: number[];
  loopLength: number;
  startLine: { point: THREE.Vector3; radius: number };
  finishLine: { point: THREE.Vector3; radius: number };
  spawnPoints: RaceMapSpawnPoint[];
  bounds: THREE.Box3;
}

interface Pt2 {
  x: number;
  z: number;
}

function loopArcLength(pts: ReadonlyArray<Pt2>): number {
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    len += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return len;
}

function loopSignedArea(pts: ReadonlyArray<Pt2>): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.z - b.x * a.z;
  }
  return area * 0.5;
}

function resampleClosedLoop(pts: ReadonlyArray<Pt2>, sampleCount: number): Pt2[] {
  if (pts.length === 0 || sampleCount <= 0) return [];
  const cum: number[] = [0];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    total += Math.hypot(b.x - a.x, b.z - a.z);
    cum.push(total);
  }
  if (total < 1e-5) {
    return Array.from({ length: sampleCount }, () => ({ x: pts[0].x, z: pts[0].z }));
  }
  const out: Pt2[] = [];
  let seg = 0;
  for (let s = 0; s < sampleCount; s++) {
    const target = (s / sampleCount) * total;
    while (seg < pts.length - 1 && cum[seg + 1] < target) seg++;
    const segStart = cum[seg];
    const segLen = Math.max(1e-6, cum[seg + 1] - segStart);
    const t = Math.max(0, Math.min(1, (target - segStart) / segLen));
    const a = pts[seg];
    const b = pts[(seg + 1) % pts.length];
    out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  }
  return out;
}

/**
 * Pure helper extracting an ordered closed centerline loop and per-sample half-widths from
 * a triangulated flat road ribbon (`mini_map_road_MiniMap_0`).
 * Uses boundary-edge loop tracing so it works accurately regardless of vertex ordering.
 */
export function extractCenterlineFromRibbon(
  vertsXZ: ReadonlyArray<Pt2>,
  indices: ReadonlyArray<number>,
  sampleCount = 64
): { points: Pt2[]; halfWidths: number[] } | null {
  if (vertsXZ.length < 6 || indices.length < 9) return null;

  const quant = (v: Pt2) => `${Math.round(v.x * 20)},${Math.round(v.z * 20)}`;
  const keyToPt = new Map<string, Pt2>();
  const edgeCount = new Map<string, number>();
  const edgePair = new Map<string, [string, string]>();

  const triCount = Math.floor(indices.length / 3);
  for (let i = 0; i < triCount; i++) {
    const ia = indices[i * 3];
    const ib = indices[i * 3 + 1];
    const ic = indices[i * 3 + 2];
    const pa = vertsXZ[ia];
    const pb = vertsXZ[ib];
    const pc = vertsXZ[ic];
    if (!pa || !pb || !pc) continue;
    const ka = quant(pa);
    const kb = quant(pb);
    const kc = quant(pc);
    if (!keyToPt.has(ka)) keyToPt.set(ka, pa);
    if (!keyToPt.has(kb)) keyToPt.set(kb, pb);
    if (!keyToPt.has(kc)) keyToPt.set(kc, pc);

    const edges: Array<[string, string]> = [
      [ka, kb],
      [kb, kc],
      [kc, ka],
    ];
    for (const [u, v] of edges) {
      if (u === v) continue;
      const ek = u < v ? `${u}|${v}` : `${v}|${u}`;
      edgeCount.set(ek, (edgeCount.get(ek) ?? 0) + 1);
      if (!edgePair.has(ek)) edgePair.set(ek, [u, v]);
    }
  }

  const adj = new Map<string, string[]>();
  for (const [ek, cnt] of edgeCount.entries()) {
    if (cnt !== 1) continue;
    const pair = edgePair.get(ek);
    if (!pair) continue;
    const [u, v] = pair;
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u)!.push(v);
    adj.get(v)!.push(u);
  }

  const visited = new Set<string>();
  const loops: Pt2[][] = [];
  for (const start of adj.keys()) {
    if (visited.has(start)) continue;
    const loop: Pt2[] = [];
    let cur: string | undefined = start;
    let prev: string | null = null;
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const pt = keyToPt.get(cur);
      if (pt) loop.push(pt);
      const nbs: string[] = adj.get(cur) ?? [];
      const next: string | undefined = nbs.find((n: string) => n !== prev && !visited.has(n));
      prev = cur;
      cur = next;
    }
    if (loop.length >= 8) loops.push(loop);
  }

  if (loops.length < 2) return null;
  loops.sort((a, b) => loopArcLength(b) - loopArcLength(a));
  const rawA = loops[0];
  const rawB = loops[1];

  const aSampled = resampleClosedLoop(rawA, sampleCount);
  const bOrdered = loopSignedArea(rawA) * loopSignedArea(rawB) < 0 ? [...rawB].reverse() : rawB;
  const bSampledRaw = resampleClosedLoop(bOrdered, sampleCount);

  // Align loop B start index to minimize total paired distance to loop A
  let bestShift = 0;
  let bestScore = Infinity;
  for (let shift = 0; shift < sampleCount; shift += 1) {
    let score = 0;
    for (let i = 0; i < sampleCount; i += 4) {
      const pa = aSampled[i];
      const pb = bSampledRaw[(i + shift) % sampleCount];
      score += (pa.x - pb.x) ** 2 + (pa.z - pb.z) ** 2;
    }
    if (score < bestScore) {
      bestScore = score;
      bestShift = shift;
    }
  }

  const points: Pt2[] = [];
  const halfWidths: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const pa = aSampled[i];
    const pb = bSampledRaw[(i + bestShift) % sampleCount];
    points.push({ x: (pa.x + pb.x) * 0.5, z: (pa.z + pb.z) * 0.5 });
    halfWidths.push(Math.max(3.5, Math.hypot(pa.x - pb.x, pa.z - pb.z) * 0.5));
  }

  // Light smoothing pass (2 iterations) to remove minor ribbon triangulation kinks
  for (let pass = 0; pass < 2; pass++) {
    const smoothed = points.map((p, i) => {
      const prev = points[(i - 1 + sampleCount) % sampleCount];
      const next = points[(i + 1) % sampleCount];
      return {
        x: prev.x * 0.2 + p.x * 0.6 + next.x * 0.2,
        z: prev.z * 0.2 + p.z * 0.6 + next.z * 0.2,
      };
    });
    for (let i = 0; i < sampleCount; i++) {
      points[i] = smoothed[i];
    }
  }

  // Pick the straightest flat stretch as index 0 (ideal starting grid!)
  let bestStart = 0;
  let bestStraightScore = Infinity;
  for (let i = 0; i < sampleCount; i++) {
    const prev = points[(i - 2 + sampleCount) % sampleCount];
    const cur = points[i];
    const next = points[(i + 2) % sampleCount];
    const v1x = cur.x - prev.x;
    const v1z = cur.z - prev.z;
    const v2x = next.x - cur.x;
    const v2z = next.z - cur.z;
    const l1 = Math.max(1e-5, Math.hypot(v1x, v1z));
    const l2 = Math.max(1e-5, Math.hypot(v2x, v2z));
    const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
    const turn = 1 - dot; // 0 = perfectly straight
    if (turn < bestStraightScore) {
      bestStraightScore = turn;
      bestStart = i;
    }
  }

  const rotatedPts = [...points.slice(bestStart), ...points.slice(0, bestStart)];
  const rotatedWidths = [...halfWidths.slice(bestStart), ...halfWidths.slice(0, bestStart)];
  return { points: rotatedPts, halfWidths: rotatedWidths };
}

export function buildRaceLayoutFromBounds(
  box: THREE.Box3,
  racerCount = 6,
  waypointCount = 16
): RaceMapLayout {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  if (!box.isEmpty()) {
    box.getCenter(center);
    box.getSize(size);
  } else {
    size.set(120, 4, 120);
  }

  const rx = Math.max(12, size.x * 0.4);
  const rz = Math.max(12, size.z * 0.4);
  const baseY = box.isEmpty() ? 0.5 : box.min.y + 0.5;
  const waypoints: THREE.Vector3[] = [];
  const halfWidths: number[] = [];
  for (let i = 0; i < waypointCount; i++) {
    const a = (i / waypointCount) * Math.PI * 2;
    waypoints.push(new THREE.Vector3(center.x + Math.cos(a) * rx, baseY, center.z + Math.sin(a) * rz));
    halfWidths.push(8.5);
  }

  const startPoint = waypoints[0].clone();
  const startLine = { point: startPoint, radius: Math.max(12, Math.min(rx, rz) * 0.35) };
  const finishLine = { point: startPoint.clone(), radius: startLine.radius };

  const forward = waypoints[1].clone().sub(waypoints[0]).setY(0).normalize();
  if (forward.lengthSq() < 1e-4) forward.set(0, 0, 1);
  const right = new THREE.Vector3(-forward.z, 0, forward.x);

  const spawnPoints: RaceMapSpawnPoint[] = [];
  for (let i = 0; i < racerCount; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const position = startPoint
      .clone()
      .addScaledVector(forward, -3.5 - row * 4.5)
      .addScaledVector(right, col * 2.6);
    spawnPoints.push({ position, heading: Math.atan2(forward.x, forward.z) });
  }

  return {
    waypoints,
    halfWidths,
    loopLength: Math.max(1, waypoints.length * 10),
    startLine,
    finishLine,
    spawnPoints,
    bounds: box.clone(),
  };
}

export interface RaceProgressState {
  checkpoint: number;
  lap: number;
}

/** Pure checkpoint/lap progression helper */
export function stepRacerProgress(
  state: RaceProgressState,
  pos: { x: number; y: number; z: number },
  waypoints: ReadonlyArray<{ x: number; y: number; z: number }>,
  triggerRadius = 22
): { state: RaceProgressState; lapCompleted: boolean } {
  if (waypoints.length === 0) return { state, lapCompleted: false };
  const cp = Math.max(0, Math.min(waypoints.length - 1, state.checkpoint));
  const target = waypoints[cp];
  const dx = pos.x - target.x;
  const dz = pos.z - target.z;
  if (dx * dx + dz * dz <= triggerRadius * triggerRadius) {
    const nextCp = cp + 1;
    if (nextCp >= waypoints.length) {
      return {
        state: { checkpoint: 0, lap: state.lap + 1 },
        lapCompleted: true,
      };
    }
    return {
      state: { checkpoint: nextCp, lap: state.lap },
      lapCompleted: false,
    };
  }
  return { state, lapCompleted: false };
}

export interface LoadedRaceMap {
  root: THREE.Group;
  buckets: {
    trackMeshes: THREE.Mesh[];
    rampColliders: THREE.Mesh[];
    wallColliders: THREE.Mesh[];
    itemPickups: THREE.Mesh[];
    ignoreRaycast: THREE.Mesh[];
    miniMapMesh: THREE.Mesh | null;
  };
  layout: RaceMapLayout;
  sampleRoadAt: (idx: number, outPos?: THREE.Vector3) => { point: THREE.Vector3; forward: THREE.Vector3; right: THREE.Vector3; heading: number; halfWidth: number };
  sampleRoadAtFraction: (frac: number, outPos?: THREE.Vector3) => { point: THREE.Vector3; forward: THREE.Vector3; right: THREE.Vector3; heading: number; halfWidth: number };
  groundYAt: (x: number, z: number, approxY?: number) => number | null;
  nearestWaypointIndex: (x: number, z: number, hintIdx?: number) => number;
  updateRacerPhysics: (
    racer: {
      pos: THREE.Vector3;
      prevPos: THREE.Vector3;
      vel: THREE.Vector3;
      radius: number;
      grounded: boolean;
      lap: number;
      checkpoint: number;
    },
    dt: number,
    callbacks?: {
      gravity?: number;
      onRampBoost?: () => void;
      onItemPickup?: (item: THREE.Mesh) => void;
      onLapComplete?: () => void;
    }
  ) => void;
  dispose: () => void;
}

// Pre-allocated zero-GC scratch helpers for 60 FPS mobile physics
const _downRay = new THREE.Raycaster();
const _wallRay = new THREE.Raycaster();
const _downDir = new THREE.Vector3(0, -1, 0);
const _wallDirs = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];
const _stepPos = new THREE.Vector3();
const _deltaStep = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _tmpBox = new THREE.Box3();
const _tmpCenter = new THREE.Vector3();
const _tmpV = new THREE.Vector3();

let sharedMapLoader: GLTFLoader | null = null;
function getLoader(): GLTFLoader {
  if (!sharedMapLoader) {
    sharedMapLoader = new GLTFLoader();
    try {
      sharedMapLoader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      // Optional decoder fallback
    }
  }
  return sharedMapLoader;
}

/**
 * Loads `map_hd.glb` cleanly as the sole race world: isolates zero-alpha Sketchfab materials,
 * classifies ramps (`tiaotai_pz`), pickups (`daoju_02`), minimap (`mini_map_road`), and sky (`hd_sky`),
 * extracts an exact ordered closed centerline loop from `mini_map_road`, raycasts every waypoint
 * onto the actual asphalt (`hd_01_*`, `hd_05_*`), and exposes zero-GC collision physics.
 */
export async function setupRaceMapHd(
  scene: THREE.Scene,
  mapUrl = RACE_MAP_HD_URL,
  options: { racerCount?: number; targetWorldSpan?: number } = {}
): Promise<LoadedRaceMap> {
  const res = await fetch(mapUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading race map`);
  const buf = await res.arrayBuffer();
  const gltf = await new Promise<GLTF>((resolve, reject) => {
    getLoader().parse(buf, '', resolve, reject);
  });

  const root = gltf.scene || new THREE.Group();
  root.name = 'RaceMapHD_Root';
  root.updateMatrixWorld(true);

  // Measure road footprint to normalize scale cleanly for kart physics
  const roadBox = new THREE.Box3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const n = (mesh.name || '').toLowerCase();
    if (n.includes('mini_map_road') || n.includes('hd_01_')) {
      roadBox.expandByObject(mesh);
    }
  });
  if (roadBox.isEmpty()) {
    roadBox.setFromObject(root);
  }
  const roadSize = new THREE.Vector3();
  const roadCenter = new THREE.Vector3();
  roadBox.getSize(roadSize);
  roadBox.getCenter(roadCenter);

  const rawSpan = Math.max(1, roadSize.x, roadSize.z);
  const targetSpan = options.targetWorldSpan ?? 245;
  const worldScale = targetSpan / rawSpan;
  root.scale.setScalar(worldScale);
  root.position.set(-roadCenter.x * worldScale, -roadBox.min.y * worldScale, -roadCenter.z * worldScale);
  root.updateMatrixWorld(true);

  const trackMeshes: THREE.Mesh[] = [];
  const primaryRoadMeshes: THREE.Mesh[] = [];
  const rampColliders: THREE.Mesh[] = [];
  const wallColliders: THREE.Mesh[] = [];
  const itemPickups: THREE.Mesh[] = [];
  const ignoreRaycast: THREE.Mesh[] = [];
  let miniMapMesh: THREE.Mesh | null = null;

  const pickupCenters: Array<{ mesh: THREE.Mesh; center: THREE.Vector3; respawnAt: number }> = [];
  const maxSaneRadius = targetSpan * 1.8;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matInfo: MapMaterialAlphaInfo = {
      name: mat?.name,
      transparent: Boolean(mat?.transparent),
      opacity: mat && 'opacity' in mat ? Number((mat as THREE.Material & { opacity: number }).opacity) : 1,
    };

    const isZeroAlpha = isZeroAlphaMaterialMeta(matInfo);
    if (mat) {
      mat.depthWrite = !isZeroAlpha;
      if (isZeroAlpha) {
        mesh.renderOrder = 2;
        mesh.visible = false;
      }
    }

    _tmpBox.setFromObject(mesh);
    _tmpBox.getCenter(_tmpCenter);
    const isFarOutlier = Math.hypot(_tmpCenter.x, _tmpCenter.z) > maxSaneRadius;
    const bucket = classifyMapMeshName(mesh.name, matInfo, isFarOutlier);
    const lowerName = (mesh.name || '').toLowerCase();

    switch (bucket) {
      case 'miniMap':
        miniMapMesh = mesh;
        mesh.visible = false; // used solely for exact centerline & minimap layout
        ignoreRaycast.push(mesh);
        break;
      case 'sky':
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
          if (m) {
            m.side = THREE.DoubleSide;
            if ('fog' in m) {
              (m as THREE.Material & { fog: boolean }).fog = false;
            }
            m.depthWrite = false;
          }
        });
        ignoreRaycast.push(mesh);
        break;
      case 'zeroAlpha':
        mesh.visible = false;
        ignoreRaycast.push(mesh);
        break;
      case 'pickupTrigger':
        ignoreRaycast.push(mesh);
        mesh.visible = false;
        itemPickups.push(mesh);
        pickupCenters.push({ mesh, center: _tmpCenter.clone(), respawnAt: 0 });
        break;
      case 'ramp':
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
          if (m) m.side = THREE.DoubleSide;
        });
        rampColliders.push(mesh);
        trackMeshes.push(mesh);
        break;
      case 'pickupVisual':
        itemPickups.push(mesh);
        pickupCenters.push({ mesh, center: _tmpCenter.clone(), respawnAt: 0 });
        break;
      case 'ignoreOutlier':
        // Keep decorative island props visible unless they are far outlier barriers
        if (lowerName.includes('barrier_item_ht_fc')) {
          mesh.visible = false;
        } else {
          mesh.frustumCulled = true;
          mesh.castShadow = false;
        }
        ignoreRaycast.push(mesh);
        break;
      case 'track':
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
          if (m) m.side = THREE.DoubleSide;
        });
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;
        trackMeshes.push(mesh);
        if (lowerName.includes('hd_01_') || lowerName.includes('hd_05_') || lowerName.includes('road_hd')) {
          primaryRoadMeshes.push(mesh);
        }
        break;
      case 'wall':
        mesh.frustumCulled = true;
        wallColliders.push(mesh);
        break;
    }
  });

  scene.add(root);
  root.updateMatrixWorld(true);

  const groundTargetMeshes = primaryRoadMeshes.length > 0 ? primaryRoadMeshes : trackMeshes;
  const fallbackGroundBox = new THREE.Box3();
  if (groundTargetMeshes.length > 0) {
    groundTargetMeshes.forEach((m) => fallbackGroundBox.expandByObject(m));
  } else {
    fallbackGroundBox.copy(roadBox);
  }
  const topCastY = Math.max(200, fallbackGroundBox.max.y + 80);

  const groundYAt = (x: number, z: number, approxY?: number): number | null => {
    const startY = approxY !== undefined ? approxY + 18 : topCastY;
    const farDist = approxY !== undefined ? 40 : Math.max(400, startY - fallbackGroundBox.min.y + 80);
    _rayOrigin.set(x, startY, z);
    _downRay.set(_rayOrigin, _downDir);
    _downRay.near = 0;
    _downRay.far = farDist;

    const hits = _downRay.intersectObjects(groundTargetMeshes, false);
    if (hits.length > 0) {
      if (approxY !== undefined) {
        let best = hits[0];
        let bestDelta = Math.abs(hits[0].point.y - approxY);
        for (let i = 1; i < hits.length; i++) {
          const d = Math.abs(hits[i].point.y - approxY);
          if (d < bestDelta) {
            bestDelta = d;
            best = hits[i];
          }
        }
        return best.point.y;
      }
      return hits[0].point.y;
    }
    // Secondary fallback across all trackMeshes (handles bridges / aprons)
    if (groundTargetMeshes !== trackMeshes && trackMeshes.length > 0) {
      const hitsAll = _downRay.intersectObjects(trackMeshes, false);
      if (hitsAll.length > 0) return hitsAll[0].point.y;
    }
    return null;
  };

  // Extract ordered centerline loop directly from mini_map_road_MiniMap_0
  let extracted: { points: Pt2[]; halfWidths: number[] } | null = null;
  if (miniMapMesh) {
    const mm = miniMapMesh as THREE.Mesh;
    const posAttr = mm.geometry.getAttribute('position');
    const idxAttr = mm.geometry.getIndex();
    if (posAttr && idxAttr) {
      const vertsXZ: Pt2[] = [];
      for (let i = 0; i < posAttr.count; i++) {
        _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mm.matrixWorld);
        vertsXZ.push({ x: _tmpV.x, z: _tmpV.z });
      }
      const indices: number[] = [];
      for (let i = 0; i < idxAttr.count; i++) indices.push(idxAttr.getX(i));
      extracted = extractCenterlineFromRibbon(vertsXZ, indices, 64);
    }
  }

  let layout: RaceMapLayout;
  if (extracted && extracted.points.length >= 16) {
    const waypoints: THREE.Vector3[] = [];
    const halfWidths = extracted.halfWidths;
    const bounds = new THREE.Box3();

    // Sample road surface elevation at every centerline point, smoothing missing casts
    const rawYs: Array<number | null> = extracted.points.map((p) => groundYAt(p.x, p.z));
    let lastValidY = fallbackGroundBox.min.y + 0.5;
    for (let i = 0; i < rawYs.length; i++) {
      if (rawYs[i] !== null) {
        lastValidY = rawYs[i]!;
        break;
      }
    }
    for (let i = 0; i < extracted.points.length; i++) {
      const p = extracted.points[i];
      const ry = rawYs[i];
      const y = ry !== null ? ry : lastValidY;
      lastValidY = y;
      const wp = new THREE.Vector3(p.x, y, p.z);
      waypoints.push(wp);
      bounds.expandByPoint(wp);
    }

    // Re-check loop length
    let loopLength = 0;
    for (let i = 0; i < waypoints.length; i++) {
      loopLength += waypoints[i].distanceTo(waypoints[(i + 1) % waypoints.length]);
    }

    const n = waypoints.length;
    const startPoint = waypoints[0].clone();
    const forward = waypoints[1].clone().sub(waypoints[n - 1]).setY(0).normalize();
    if (forward.lengthSq() < 1e-4) forward.set(0, 0, 1);
    const right = new THREE.Vector3(forward.z, 0, -forward.x).normalize();
    const startHw = Math.max(4.5, Math.min(12, halfWidths[0] ?? 8));
    const racerCount = options.racerCount ?? 6;
    const spawnPoints: RaceMapSpawnPoint[] = [];
    const colSpread = Math.min(2.6, startHw * 0.42);
    for (let i = 0; i < racerCount; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -1 : 1;
      const sx = startPoint.x - forward.x * (2.5 + row * 4.4) + right.x * col * colSpread;
      const sz = startPoint.z - forward.z * (2.5 + row * 4.4) + right.z * col * colSpread;
      const hitY = groundYAt(sx, sz, startPoint.y);
      spawnPoints.push({
        position: new THREE.Vector3(sx, (hitY !== null ? hitY : startPoint.y) + 0.14, sz),
        heading: Math.atan2(forward.x, forward.z),
      });
    }

    layout = {
      waypoints,
      halfWidths,
      loopLength: Math.max(1, loopLength),
      startLine: { point: startPoint, radius: Math.max(12, startHw * 1.6) },
      finishLine: { point: startPoint.clone(), radius: Math.max(12, startHw * 1.6) },
      spawnPoints,
      bounds,
    };
  } else {
    const layoutSourceBox = new THREE.Box3();
    if (miniMapMesh) layoutSourceBox.setFromObject(miniMapMesh);
    else if (trackMeshes[0]) layoutSourceBox.setFromObject(trackMeshes[0]);
    layout = buildRaceLayoutFromBounds(layoutSourceBox, options.racerCount ?? 6);
  }

  const solidColliders: THREE.Mesh[] = [...trackMeshes, ...wallColliders];

  const sampleRoadAt = (idx: number, outPos = new THREE.Vector3()) => {
    const wps = layout.waypoints;
    const n = wps.length;
    const i = ((Math.round(idx) % n) + n) % n;
    const prev = wps[(i - 1 + n) % n];
    const cur = wps[i];
    const next = wps[(i + 1) % n];
    outPos.copy(cur);
    const forward = new THREE.Vector3(next.x - prev.x, 0, next.z - prev.z);
    if (forward.lengthSq() < 1e-5) forward.set(0, 0, 1);
    forward.normalize();
    const right = new THREE.Vector3(forward.z, 0, -forward.x).normalize();
    return {
      point: outPos,
      forward,
      right,
      heading: Math.atan2(forward.x, forward.z),
      halfWidth: layout.halfWidths[i] ?? 8,
    };
  };

  const sampleRoadAtFraction = (frac: number, outPos = new THREE.Vector3()) => {
    const wps = layout.waypoints;
    const n = wps.length;
    const wrapped = ((frac % 1) + 1) % 1;
    const fIdx = wrapped * n;
    const i0 = Math.floor(fIdx) % n;
    const i1 = (i0 + 1) % n;
    const t = fIdx - Math.floor(fIdx);
    const a = wps[i0];
    const b = wps[i1];
    outPos.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
    const forward = new THREE.Vector3(b.x - a.x, 0, b.z - a.z);
    if (forward.lengthSq() < 1e-5) forward.set(0, 0, 1);
    forward.normalize();
    const right = new THREE.Vector3(forward.z, 0, -forward.x).normalize();
    return {
      point: outPos,
      forward,
      right,
      heading: Math.atan2(forward.x, forward.z),
      halfWidth: (layout.halfWidths[i0] ?? 8) * (1 - t) + (layout.halfWidths[i1] ?? 8) * t,
    };
  };

  const nearestWaypointIndex = (x: number, z: number, hintIdx?: number): number => {
    const wps = layout.waypoints;
    const n = wps.length;
    let bestIdx = 0;
    let bestD2 = Infinity;
    if (hintIdx !== undefined && hintIdx >= 0) {
      const span = 10;
      for (let off = -span; off <= span; off++) {
        const i = ((hintIdx + off) % n + n) % n;
        const dx = wps[i].x - x;
        const dz = wps[i].z - z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = i;
        }
      }
      if (bestD2 < 24 * 24) return bestIdx;
    }
    for (let i = 0; i < n; i++) {
      const dx = wps[i].x - x;
      const dz = wps[i].z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const updateRacerPhysics: LoadedRaceMap['updateRacerPhysics'] = (racer, dt, cbs) => {
    racer.prevPos.copy(racer.pos);
    racer.pos.addScaledVector(racer.vel, dt);

    const moveDist = racer.pos.distanceTo(racer.prevPos);
    const steps = Math.max(1, Math.min(6, Math.ceil(moveDist / Math.max(0.5, racer.radius * 0.5))));
    _stepPos.copy(racer.prevPos);
    _deltaStep.copy(racer.pos).sub(racer.prevPos).divideScalar(steps);

    for (let s = 0; s < steps; s++) {
      _stepPos.add(_deltaStep);
      for (let di = 0; di < _wallDirs.length; di++) {
        const d = _wallDirs[di];
        _rayOrigin.set(_stepPos.x, _stepPos.y + racer.radius * 0.8, _stepPos.z);
        _wallRay.set(_rayOrigin, d);
        _wallRay.near = 0;
        _wallRay.far = racer.radius * 1.25;
        const hits = _wallRay.intersectObjects(wallColliders, false);
        if (hits.length > 0) {
          const push = racer.radius * 1.25 - hits[0].distance;
          _stepPos.addScaledVector(d, -push);
          const vn = racer.vel.dot(d);
          if (vn > 0) racer.vel.addScaledVector(d, -vn * 1.15);
        }
      }
    }
    racer.pos.copy(_stepPos);

    // Ground snap & ramp boost detection
    _rayOrigin.set(racer.pos.x, racer.pos.y + 6.0, racer.pos.z);
    _downRay.set(_rayOrigin, _downDir);
    _downRay.near = 0;
    _downRay.far = 20.0;
    const rampHits = rampColliders.length > 0 ? _downRay.intersectObjects(rampColliders, false) : [];
    const groundHits = solidColliders.length > 0 ? _downRay.intersectObjects(solidColliders, false) : [];
    const bestHit = rampHits[0] || groundHits[0];

    if (bestHit && racer.pos.y <= bestHit.point.y + 0.85) {
      racer.pos.y = bestHit.point.y;
      if (racer.vel.y < 0) racer.vel.y = 0;
      racer.grounded = true;
      if (rampHits[0] && cbs?.onRampBoost) {
        cbs.onRampBoost();
      }
    } else {
      racer.grounded = false;
      racer.vel.y -= (cbs?.gravity ?? 24) * dt;
    }

    // Check pickups (daoju_02 / daoju_02_1)
    const now = performance.now();
    for (let i = 0; i < pickupCenters.length; i++) {
      const p = pickupCenters[i];
      if (!p.mesh.visible) {
        if (now >= p.respawnAt) p.mesh.visible = true;
        continue;
      }
      if (racer.pos.distanceTo(p.center) < racer.radius + 3.2) {
        p.mesh.visible = false;
        p.respawnAt = now + 8000;
        cbs?.onItemPickup?.(p.mesh);
      }
    }

    const prog = stepRacerProgress(
      { checkpoint: racer.checkpoint, lap: racer.lap },
      racer.pos,
      layout.waypoints,
      24
    );
    racer.checkpoint = prog.state.checkpoint;
    racer.lap = prog.state.lap;
    if (prog.lapCompleted) cbs?.onLapComplete?.();
  };

  const dispose = () => {
    scene.remove(root);
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.dispose();
      });
    });
  };

  return {
    root,
    buckets: { trackMeshes, rampColliders, wallColliders, itemPickups, ignoreRaycast, miniMapMesh },
    layout,
    sampleRoadAt,
    sampleRoadAtFraction,
    groundYAt,
    nearestWaypointIndex,
    updateRacerPhysics,
    dispose,
  };
}
