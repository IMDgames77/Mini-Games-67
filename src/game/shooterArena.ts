export interface ArenaColliderBox {
  x: number;
  y: number;
  z: number;
  hw: number;
  hh: number;
  hd: number;
}

export interface ArenaSlopeSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  yAtMin: number;
  yAtMax: number;
}

export interface JumpPadDef {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
  boostHoriz: number;
  dirX: number;
  dirZ: number;
}

export interface ShooterWaypoint {
  id: number;
  x: number;
  y: number;
  z: number;
  tag: 'plaza' | 'tower' | 'bunker' | 'cargo' | 'flank';
  neighbors: number[];
}

export interface KillstreakTierInfo {
  radar: boolean;
  overdrive: boolean;
  scoreMult: number;
  label: string | null;
}

export const SHOOTER_ARENA_HALF = 48.0;

export const SHOOTER_JUMP_PADS: JumpPadDef[] = [
  { id: 0, x: -17.5, y: 0, z: -16.5, radius: 1.65, boostY: 17.5, boostHoriz: 9.5, dirX: 0.72, dirZ: 0.68 },
  { id: 1, x: 18.5, y: 0, z: -17.0, radius: 1.65, boostY: 17.5, boostHoriz: 9.5, dirX: -0.72, dirZ: 0.68 },
  { id: 2, x: -19.0, y: 0, z: 18.5, radius: 1.65, boostY: 17.0, boostHoriz: 9.8, dirX: 0.7, dirZ: -0.7 },
  { id: 3, x: 19.5, y: 0, z: 18.0, radius: 1.65, boostY: 17.0, boostHoriz: 9.8, dirX: -0.7, dirZ: -0.7 },
];

export const SHOOTER_WAYPOINTS: ShooterWaypoint[] = [
  // Central Tent Bunker Ring (0..3)
  { id: 0, x: -7.5, y: 0, z: -7.5, tag: 'plaza', neighbors: [1, 3, 4, 16, 22] },
  { id: 1, x: 7.5, y: 0, z: -7.5, tag: 'plaza', neighbors: [0, 2, 5, 10, 22] },
  { id: 2, x: 7.5, y: 0, z: 7.5, tag: 'plaza', neighbors: [1, 3, 12, 19, 23] },
  { id: 3, x: -7.5, y: 0, z: 7.5, tag: 'plaza', neighbors: [0, 2, 15, 18, 23] },

  // North Compound Courtyard & Overlook (4..7)
  { id: 4, x: -13.5, y: 0, z: -22.5, tag: 'tower', neighbors: [0, 5, 6, 16, 24] },
  { id: 5, x: 13.5, y: 0, z: -22.5, tag: 'tower', neighbors: [1, 4, 7, 10, 24] },
  { id: 6, x: -34.0, y: 0, z: -32.0, tag: 'flank', neighbors: [4, 7, 14] },
  { id: 7, x: 34.0, y: 0, z: -32.0, tag: 'flank', neighbors: [5, 6, 8] },

  // East Fuel Silos & Oil Alley (8..11)
  { id: 8, x: 36.0, y: 0, z: -13.0, tag: 'bunker', neighbors: [7, 9, 10] },
  { id: 9, x: 36.0, y: 0, z: 13.0, tag: 'bunker', neighbors: [8, 11, 12, 20] },
  { id: 10, x: 21.5, y: 0, z: -10.0, tag: 'bunker', neighbors: [1, 5, 8, 11] },
  { id: 11, x: 21.5, y: 0, z: 10.0, tag: 'bunker', neighbors: [2, 9, 10, 12] },

  // South Courtyard & Spawn Gate (12..13, 25)
  { id: 12, x: 14.5, y: 0, z: 29.0, tag: 'flank', neighbors: [2, 9, 11, 13, 20, 25] },
  { id: 13, x: -14.5, y: 0, z: 29.0, tag: 'flank', neighbors: [3, 12, 15, 18, 21, 25] },

  // West Corrugated Cargo Depot (14..17)
  { id: 14, x: -36.5, y: 0, z: -14.0, tag: 'cargo', neighbors: [6, 15, 16] },
  { id: 15, x: -36.5, y: 0, z: 14.0, tag: 'cargo', neighbors: [3, 13, 14, 17, 21] },
  { id: 16, x: -21.5, y: 0, z: -9.5, tag: 'cargo', neighbors: [0, 4, 14, 17] },
  { id: 17, x: -21.5, y: 0, z: 9.5, tag: 'cargo', neighbors: [3, 15, 16, 18] },

  // Mid-Ring Tactical Cover Connectors & Outer Corners (18..25)
  { id: 18, x: -11.5, y: 0, z: 19.0, tag: 'plaza', neighbors: [3, 13, 17, 19] },
  { id: 19, x: 11.5, y: 0, z: 19.0, tag: 'plaza', neighbors: [2, 12, 18] },
  { id: 20, x: 34.0, y: 0, z: 32.0, tag: 'flank', neighbors: [9, 12, 25] },
  { id: 21, x: -34.0, y: 0, z: 32.0, tag: 'flank', neighbors: [13, 15, 25] },
  { id: 22, x: 0, y: 0, z: -15.5, tag: 'plaza', neighbors: [0, 1, 24] },
  { id: 23, x: 0, y: 0, z: 15.5, tag: 'plaza', neighbors: [2, 3, 25] },
  { id: 24, x: 0, y: 0, z: -33.5, tag: 'flank', neighbors: [4, 5, 22] },
  { id: 25, x: 0, y: 0, z: 34.5, tag: 'flank', neighbors: [12, 13, 20, 21, 23] },
];

export class SpatialColliderGrid {
  readonly cellSize: number;
  readonly boxes: ArenaColliderBox[];
  private readonly buckets: Map<number, number[]>;
  private readonly seenEpoch: Int32Array;
  private epoch = 1;

  constructor(boxes: ArenaColliderBox[], cellSize = 4.5) {
    this.boxes = boxes;
    this.cellSize = cellSize;
    this.buckets = new Map();
    this.seenEpoch = new Int32Array(boxes.length);

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const minCx = Math.floor((b.x - b.hw) / cellSize);
      const maxCx = Math.floor((b.x + b.hw) / cellSize);
      const minCz = Math.floor((b.z - b.hd) / cellSize);
      const maxCz = Math.floor((b.z + b.hd) / cellSize);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = (cx + 128) * 256 + (cz + 128);
          let arr = this.buckets.get(key);
          if (!arr) {
            arr = [];
            this.buckets.set(key, arr);
          }
          arr.push(i);
        }
      }
    }
  }

  pushCircleOut(
    pos: { x: number; y: number; z: number },
    radius: number,
    arenaLimit = SHOOTER_ARENA_HALF
  ): boolean {
    let hitAny = false;
    const minCx = Math.floor((pos.x - radius - 0.15) / this.cellSize);
    const maxCx = Math.floor((pos.x + radius + 0.15) / this.cellSize);
    const minCz = Math.floor((pos.z - radius - 0.15) / this.cellSize);
    const maxCz = Math.floor((pos.z + radius + 0.15) / this.cellSize);

    // Collect candidate boxes once across up to 2 relaxation passes for glitch-free corner sliding
    for (let pass = 0; pass < 2; pass++) {
      this.epoch = (this.epoch + 1) & 0x3fffffff;
      if (this.epoch === 0) {
        this.seenEpoch.fill(0);
        this.epoch = 1;
      }
      const ep = this.epoch;
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const arr = this.buckets.get((cx + 128) * 256 + (cz + 128));
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const idx = arr[k];
            if (this.seenEpoch[idx] === ep) continue;
            this.seenEpoch[idx] = ep;

            const c = this.boxes[idx];
            // Allow smoothly stepping up onto low boxes/ledges/ramps without snagging horizontally
            if (pos.y > c.y + c.hh + 0.28 || pos.y + 0.56 >= c.y + c.hh || pos.y + 1.55 < c.y - c.hh) continue;

            const nx = Math.max(c.x - c.hw, Math.min(pos.x, c.x + c.hw));
            const nz = Math.max(c.z - c.hd, Math.min(pos.z, c.z + c.hd));
            const dx = pos.x - nx;
            const dz = pos.z - nz;
            const d2 = dx * dx + dz * dz;

            if (d2 >= radius * radius) continue;
            hitAny = true;

            if (d2 > 1e-6) {
              const d = Math.sqrt(d2);
              const overlap = radius - d;
              pos.x += (dx / d) * overlap;
              pos.z += (dz / d) * overlap;
            } else {
              // Center slipped inside box (e.g. spawn edge) -> eject along shortest exit axis
              const pxL = pos.x - (c.x - c.hw);
              const pxR = c.x + c.hw - pos.x;
              const pzD = pos.z - (c.z - c.hd);
              const pzU = c.z + c.hd - pos.z;
              const minExit = Math.min(pxL, pxR, pzD, pzU);
              if (minExit === pxL) pos.x = c.x - c.hw - radius;
              else if (minExit === pxR) pos.x = c.x + c.hw + radius;
              else if (minExit === pzD) pos.z = c.z - c.hd - radius;
              else pos.z = c.z + c.hd + radius;
            }
          }
        }
      }
    }

    const lim = arenaLimit - radius;
    if (pos.x < -lim) {
      pos.x = -lim;
      hitAny = true;
    } else if (pos.x > lim) {
      pos.x = lim;
      hitAny = true;
    }
    if (pos.z < -lim) {
      pos.z = -lim;
      hitAny = true;
    } else if (pos.z > lim) {
      pos.z = lim;
      hitAny = true;
    }
    return hitAny;
  }

  raycastBoxes(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT = 95,
    outNormal?: { x: number; y: number; z: number }
  ): number {
    let bestT = maxT;
    let nx = 0;
    let ny = 1;
    let nz = 0;

    // 2D grid DDA traversal over cells intersected by the ray
    const invDx = Math.abs(dx) > 1e-7 ? 1 / dx : 1e7;
    const invDy = Math.abs(dy) > 1e-7 ? 1 / dy : 1e7;
    const invDz = Math.abs(dz) > 1e-7 ? 1 / dz : 1e7;

    const cs = this.cellSize;
    let cx = Math.floor(ox / cs);
    let cz = Math.floor(oz / cs);
    const stepX = dx >= 0 ? 1 : -1;
    const stepZ = dz >= 0 ? 1 : -1;

    const nextBoundaryX = (cx + (stepX > 0 ? 1 : 0)) * cs;
    const nextBoundaryZ = (cz + (stepZ > 0 ? 1 : 0)) * cs;
    let tMaxX = Math.abs(dx) > 1e-7 ? (nextBoundaryX - ox) * invDx : 1e9;
    let tMaxZ = Math.abs(dz) > 1e-7 ? (nextBoundaryZ - oz) * invDz : 1e9;
    const tDeltaX = Math.abs(dx) > 1e-7 ? Math.abs(cs * invDx) : 1e9;
    const tDeltaZ = Math.abs(dz) > 1e-7 ? Math.abs(cs * invDz) : 1e9;

    this.epoch = (this.epoch + 1) & 0x3fffffff;
    if (this.epoch === 0) {
      this.seenEpoch.fill(0);
      this.epoch = 1;
    }
    const ep = this.epoch;

    let currentCellStartT = 0;
    for (let step = 0; step < 48; step++) {
      if (currentCellStartT > bestT) break;
      const arr = this.buckets.get((cx + 128) * 256 + (cz + 128));
      if (arr) {
        for (let k = 0; k < arr.length; k++) {
          const idx = arr[k];
          if (this.seenEpoch[idx] === ep) continue;
          this.seenEpoch[idx] = ep;

          const c = this.boxes[idx];
          let t1 = (c.x - c.hw - ox) * invDx;
          let t2 = (c.x + c.hw - ox) * invDx;
          let hitAxis = 0;
          let sign = dx >= 0 ? -1 : 1;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          let tMin = t1;
          let tMax = t2;

          let ty1 = (c.y - c.hh - oy) * invDy;
          let ty2 = (c.y + c.hh - oy) * invDy;
          if (ty1 > ty2) {
            const tmp = ty1;
            ty1 = ty2;
            ty2 = tmp;
          }
          if (ty1 > tMin) {
            tMin = ty1;
            hitAxis = 1;
            sign = dy >= 0 ? -1 : 1;
          }
          if (ty2 < tMax) tMax = ty2;

          let tz1 = (c.z - c.hd - oz) * invDz;
          let tz2 = (c.z + c.hd - oz) * invDz;
          if (tz1 > tz2) {
            const tmp = tz1;
            tz1 = tz2;
            tz2 = tmp;
          }
          if (tz1 > tMin) {
            tMin = tz1;
            hitAxis = 2;
            sign = dz >= 0 ? -1 : 1;
          }
          if (tz2 < tMax) tMax = tz2;

          if (tMax >= Math.max(0.01, tMin) && tMin > 0.01 && tMin < bestT) {
            bestT = tMin;
            nx = hitAxis === 0 ? sign : 0;
            ny = hitAxis === 1 ? sign : 0;
            nz = hitAxis === 2 ? sign : 0;
          }
        }
      }

      if (tMaxX < tMaxZ) {
        currentCellStartT = tMaxX;
        tMaxX += tDeltaX;
        cx += stepX;
      } else {
        currentCellStartT = tMaxZ;
        tMaxZ += tDeltaZ;
        cz += stepZ;
      }
    }

    // Floor intersection (y = 0)
    if (dy < -1e-4) {
      const tf = -oy / dy;
      if (tf > 0.02 && tf < bestT) {
        bestT = tf;
        nx = 0;
        ny = 1;
        nz = 0;
      }
    }

    if (outNormal) {
      outNormal.x = nx;
      outNormal.y = ny;
      outNormal.z = nz;
    }
    return bestT;
  }
}

export function findNearestWaypointId(
  x: number,
  z: number,
  waypoints: ShooterWaypoint[] = SHOOTER_WAYPOINTS
): number {
  let bestId = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const d2 = (wp.x - x) * (wp.x - x) + (wp.z - z) * (wp.z - z);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestId = wp.id;
    }
  }
  return bestId;
}

export function findNextNavTarget(
  fromX: number,
  fromZ: number,
  goalX: number,
  goalZ: number,
  waypoints: ShooterWaypoint[] = SHOOTER_WAYPOINTS
): { x: number; z: number; viaId: number } {
  const startId = findNearestWaypointId(fromX, fromZ, waypoints);
  const goalId = findNearestWaypointId(goalX, goalZ, waypoints);
  if (startId === goalId) {
    return { x: goalX, z: goalZ, viaId: goalId };
  }

  const visited = new Uint8Array(waypoints.length);
  const parent = new Int16Array(waypoints.length).fill(-1);
  const queue: number[] = [startId];
  visited[startId] = 1;

  let head = 0;
  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goalId) {
      found = true;
      break;
    }
    const nbrs = waypoints[cur].neighbors;
    for (let i = 0; i < nbrs.length; i++) {
      const nb = nbrs[i];
      if (!visited[nb]) {
        visited[nb] = 1;
        parent[nb] = cur;
        queue.push(nb);
      }
    }
  }

  if (!found) {
    return { x: waypoints[startId].x, z: waypoints[startId].z, viaId: startId };
  }

  let step = goalId;
  while (parent[step] !== -1 && parent[step] !== startId) {
    step = parent[step];
  }
  const distToStartSq = (waypoints[startId].x - fromX) ** 2 + (waypoints[startId].z - fromZ) ** 2;
  const chosenId = distToStartSq > 16 ? startId : step;
  const wp = waypoints[chosenId];
  return { x: wp.x, z: wp.z, viaId: wp.id };
}

export function resolveJumpPadHit(
  pos: { x: number; y: number; z: number },
  pads: JumpPadDef[] = SHOOTER_JUMP_PADS
): JumpPadDef | null {
  if (pos.y > 0.9) return null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    const d2 = (pos.x - p.x) * (pos.x - p.x) + (pos.z - p.z) * (pos.z - p.z);
    if (d2 <= p.radius * p.radius) {
      return p;
    }
  }
  return null;
}

export function computeKillstreakBonus(streak: number): KillstreakTierInfo {
  if (streak >= 5) {
    return {
      radar: true,
      overdrive: true,
      scoreMult: 1.5,
      label: 'طاقة خارقة! +50% سرعة',
    };
  }
  if (streak >= 3) {
    return {
      radar: true,
      overdrive: false,
      scoreMult: 1.25,
      label: 'رادار كشف الأعداء مفعل!',
    };
  }
  return {
    radar: false,
    overdrive: false,
    scoreMult: 1,
    label: null,
  };
}

/**
 * Pure walkable floor height query supporting flat elevated boxes (with stepOffset climbing)
 * and smooth linear ramps/stairs.
 */
export function sampleWalkableGroundY(
  x: number,
  z: number,
  curY: number,
  boxes: ArenaColliderBox[],
  slopes: ArenaSlopeSurface[] = [],
  stepOffset = 0.62
): number {
  let bestY = 0;

  for (let i = 0; i < slopes.length; i++) {
    const s = slopes[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const span = s.axis === 'x' ? s.maxX - s.minX : s.maxZ - s.minZ;
    if (span <= 1e-4) continue;
    const t = Math.max(
      0,
      Math.min(1, s.axis === 'x' ? (x - s.minX) / span : (z - s.minZ) / span)
    );
    const sy = s.yAtMin + (s.yAtMax - s.yAtMin) * t;
    if (sy <= curY + stepOffset + 0.35 && sy > bestY) {
      bestY = sy;
    }
  }

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (Math.abs(x - b.x) > b.hw + 0.08 || Math.abs(z - b.z) > b.hd + 0.08) continue;
    const topY = b.y + b.hh;
    if (topY <= curY + stepOffset && topY > bestY) {
      bestY = topY;
    }
  }

  return bestY;
}
