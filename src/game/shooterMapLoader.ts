import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ArenaColliderBox, ArenaSlopeSurface } from './shooterArena';

export const KASBAH_MAP_URL = '/models/maps/kasbah_arena_v4_godot.glb';

export type MapNodeKind = 'floor' | 'ramp' | 'spawn_blue' | 'spawn_red' | 'decor' | 'collider';

/** Pure classifier for auto-detecting roles inside kasbah_arena_v4_godot.glb or similar Godot/Blender arena exports. */
export function classifyMapNodeName(name: string): MapNodeKind {
  const n = (name || '').toLowerCase();
  if (/(spawn.*blue|blue.*spawn|team_?a|t_?blue|start_?1)/.test(n)) return 'spawn_blue';
  if (/(spawn.*red|red.*spawn|team_?b|t_?red|start_?2)/.test(n)) return 'spawn_red';
  if (/(stair|step|ramp|slope|bridge|arch_?walk|lad|climb)/.test(n)) return 'ramp';
  if (/(ground|floor|terrain|sand|plaza|courtyard|road|tile|pave|deck|balcony|roof_?walk|terrace)/.test(n)) {
    return 'floor';
  }
  if (/(sky|cloud|sun|fog|light|cam|palm|leaf|foliage|banner|cloth|flag|lantern|lamp|bird|dec|grass)/.test(n)) {
    return 'decor';
  }
  return 'collider';
}

export interface KasbahSkyHandle {
  group: THREE.Group;
  dispose: () => void;
}

/** Sunlit Moroccan desert sky dome + warm atmospheric golden haze. */
export function buildKasbahSkyAndLighting(scene: THREE.Scene): KasbahSkyHandle {
  const group = new THREE.Group();
  group.name = 'kasbah_sky_rig';

  const skyGeo = new THREE.SphereGeometry(280, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x2867a8) },
      uMid: { value: new THREE.Color(0x88b8d9) },
      uHorizon: { value: new THREE.Color(0xf2d1a0) },
      uSunDir: { value: new THREE.Vector3(0.48, 0.56, -0.66).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1c9) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.32, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.92, h));
        float sunAmt = max(dot(normalize(vWorldDir), uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.28;
        col += uSunColor * pow(sunAmt, 180.0) * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  // Subtle warm distant dune ridge ring outside the compound walls
  const duneMat = new THREE.MeshStandardMaterial({ color: 0xd4a472, roughness: 0.96, metalness: 0.0 });
  const duneGeo = new THREE.RingGeometry(52, 240, 36, 2);
  duneGeo.rotateX(-Math.PI / 2);
  const posAttr = duneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist > 64) {
      const wave =
        Math.sin(x * 0.032) * Math.cos(z * 0.028) * 6.5 +
        Math.sin(dist * 0.05) * 4.0 +
        (dist - 64) * 0.05;
      posAttr.setY(i, Math.max(-0.15, wave));
    }
  }
  duneGeo.computeVertexNormals();
  const dunes = new THREE.Mesh(duneGeo, duneMat);
  dunes.position.y = -0.1;
  dunes.receiveShadow = true;
  group.add(dunes);

  scene.background = new THREE.Color(0xe5c393);
  scene.fog = new THREE.FogExp2(0xe6c79c, 0.0056);

  scene.add(group);
  return {
    group,
    dispose() {
      scene.remove(group);
      skyGeo.dispose();
      skyMat.dispose();
      duneGeo.dispose();
      duneMat.dispose();
    },
  };
}

export interface KasbahMapLoadResult {
  source: 'glb' | 'procedural';
  root: THREE.Group;
  colliders: ArenaColliderBox[];
  slopes: ArenaSlopeSurface[];
  blueSpawns: Array<[number, number]>;
  redSpawns: Array<[number, number]>;
  dispose: () => void;
}

/**
 * Procedural Moroccan Kasbah architectural accents & walkable upper courtyard terraces
 * used immediately (and as a rich fallback whenever /models/maps/kasbah_arena_v4_godot.glb
 * hasn't been synced into public/models/maps/ yet).
 */
export function buildProceduralKasbahProps(
  scene: THREE.Scene,
  targetHalf = 48
): {
  group: THREE.Group;
  colliders: ArenaColliderBox[];
  slopes: ArenaSlopeSurface[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'kasbah_procedural_props';
  const colliders: ArenaColliderBox[] = [];
  const slopes: ArenaSlopeSurface[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const terracottaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc27a4d, roughness: 0.9 }));
  const sandstoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.88 }));
  const archDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.92 }));
  const zelligeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a7f86, roughness: 0.42, metalness: 0.14 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8a33a, roughness: 0.35, metalness: 0.72 }));
  const timberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.86 }));
  const palmLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.8, side: THREE.DoubleSide }));
  const bannerBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.75, side: THREE.DoubleSide }));
  const bannerOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75, side: THREE.DoubleSide }));

  // Central Kasbah Zellige Fountain Base (low cover + clear landmark)
  const plazaRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.4, 4.7, 0.18, 8)), zelligeMat);
  plazaRing.position.set(0, 0.09, 0);
  plazaRing.receiveShadow = true;
  group.add(plazaRing);

  const plazaRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.6, 3.85, 0.24, 8)), sandstoneMat);
  plazaRim.position.set(0, 0.12, 0);
  plazaRim.receiveShadow = true;
  group.add(plazaRim);

  // Corner Crenellated Bastion Towers (visual skyline silhouette)
  const towerGeo = trackGeo(new THREE.BoxGeometry(7.2, 11.5, 7.2));
  const merlonGeo = trackGeo(new THREE.BoxGeometry(1.2, 1.35, 1.2));
  const corners: Array<[number, number]> = [
    [-targetHalf + 1.5, -targetHalf + 1.5],
    [targetHalf - 1.5, -targetHalf + 1.5],
    [-targetHalf + 1.5, targetHalf - 1.5],
    [targetHalf - 1.5, targetHalf - 1.5],
  ];
  for (const [tx, tz] of corners) {
    const tower = new THREE.Mesh(towerGeo, terracottaMat);
    tower.position.set(tx, 5.75, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    for (let mx = -2.6; mx <= 2.6; mx += 2.6) {
      for (let mz = -2.6; mz <= 2.6; mz += 2.6) {
        if (mx === 0 && mz === 0) continue;
        const m = new THREE.Mesh(merlonGeo, sandstoneMat);
        m.position.set(tx + mx, 12.15, tz + mz);
        group.add(m);
      }
    }
    const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.2, 8)), brassMat);
    finial.position.set(tx, 12.1, tz);
    group.add(finial);
  }

  // Team Arched Gateways on Blue (South) and Red (North) sides
  const buildGateArch = (zPos: number, bannerMat: THREE.Material) => {
    const archGrp = new THREE.Group();
    const pillarGeo = trackGeo(new THREE.BoxGeometry(2.2, 6.2, 2.2));
    const lp = new THREE.Mesh(pillarGeo, sandstoneMat);
    lp.position.set(-5.8, 3.1, zPos);
    const rp = new THREE.Mesh(pillarGeo, sandstoneMat);
    rp.position.set(5.8, 3.1, zPos);
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.8, 1.6, 2.4)), terracottaMat);
    lintel.position.set(0, 6.6, zPos);
    const crest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.2, 0.45, 2.6)), zelligeMat);
    crest.position.set(0, 7.6, zPos);
    const bGeo = trackGeo(new THREE.PlaneGeometry(2.0, 3.4));
    const bl = new THREE.Mesh(bGeo, bannerMat);
    bl.position.set(-5.8, 3.9, zPos + (zPos > 0 ? -1.16 : 1.16));
    const br = new THREE.Mesh(bGeo, bannerMat);
    br.position.set(5.8, 3.9, zPos + (zPos > 0 ? -1.16 : 1.16));
    archGrp.add(lp, rp, lintel, crest, bl, br);
    group.add(archGrp);
    colliders.push(
      { x: -5.8, y: 3.1, z: zPos, hw: 1.1, hh: 3.1, hd: 1.1 },
      { x: 5.8, y: 3.1, z: zPos, hw: 1.1, hh: 3.1, hd: 1.1 }
    );
  };
  buildGateArch(29.5, bannerBlueMat);
  buildGateArch(-29.5, bannerOrangeMat);

  // Two Walkable Elevated Kasbah Side Terraces with Smooth Sloped Stone Ramps (East & West flanks)
  const buildFlankTerrace = (xSign: 1 | -1) => {
    const platX = xSign * 28.0;
    const platZ = 0;
    const platW = 7.4;
    const platD = 12.0;
    const platH = 2.6;

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(platW, platH, platD)), sandstoneMat);
    deck.position.set(platX, platH / 2, platZ);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Low parapet cover along the courtyard-facing edge (allows shooting down!)
    const railX = platX - xSign * (platW / 2 - 0.35);
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 1.05, platD - 0.6)), terracottaMat);
    rail.position.set(railX, platH + 0.52, platZ);
    group.add(rail);

    // Register flat elevated deck as climbable box collider
    colliders.push({ x: platX, y: platH / 2, z: platZ, hw: platW / 2, hh: platH / 2, hd: platD / 2 });
    colliders.push({ x: railX, y: platH + 0.52, z: platZ, hw: 0.32, hh: 0.52, hd: (platD - 0.6) / 2 });

    // North & South smooth stone ramps leading onto the terrace
    const rampLen = 7.5;
    for (const zDir of [-1, 1] as const) {
      const rampCenterZ = platZ + zDir * (platD / 2 + rampLen / 2);
      const rGeo = trackGeo(new THREE.BoxGeometry(platW - 1.2, 0.35, Math.hypot(rampLen, platH)));
      const rMesh = new THREE.Mesh(rGeo, archDarkMat);
      rMesh.position.set(platX, platH / 2 - 0.14, rampCenterZ);
      rMesh.rotation.x = zDir > 0 ? Math.atan2(platH, rampLen) : -Math.atan2(platH, rampLen);
      rMesh.receiveShadow = true;
      group.add(rMesh);

      slopes.push({
        minX: platX - (platW - 1.2) / 2,
        maxX: platX + (platW - 1.2) / 2,
        minZ: Math.min(platZ + zDir * (platD / 2), platZ + zDir * (platD / 2 + rampLen)),
        maxZ: Math.max(platZ + zDir * (platD / 2), platZ + zDir * (platD / 2 + rampLen)),
        axis: 'z',
        yAtMin: zDir > 0 ? platH : 0,
        yAtMax: zDir > 0 ? 0 : platH,
      });
    }
  };
  buildFlankTerrace(-1);
  buildFlankTerrace(1);

  // Moroccan Courtyard Date Palms (decorative around perimeter)
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 7.6, 7));
  const frondGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.08, 3.8));
  const palms: Array<[number, number]> = [
    [-40, -24],
    [40, -24],
    [-40, 24],
    [40, 24],
    [-19, -40],
    [19, -40],
    [-19, 40],
    [19, 40],
  ];
  for (const [px, pz] of palms) {
    const trunk = new THREE.Mesh(trunkGeo, timberMat);
    trunk.position.set(px, 3.8, pz);
    trunk.castShadow = true;
    group.add(trunk);
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(frondGeo, palmLeafMat);
      const ang = (i / 6) * Math.PI * 2;
      frond.position.set(px + Math.cos(ang) * 1.5, 7.55, pz + Math.sin(ang) * 1.5);
      frond.rotation.y = -ang + Math.PI / 2;
      frond.rotation.x = 0.28;
      group.add(frond);
    }
  }

  scene.add(group);
  return {
    group,
    colliders,
    slopes,
    dispose() {
      scene.remove(group);
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Attempts to load `/models/maps/kasbah_arena_v4_godot.glb`.
 * If present, normalizes scale/bounds, auto-classifies walkable floors/ramps/colliders/spawns,
 * and calls `onLoaded(result)`. If missing (404) or invalid, fails silently so the procedural
 * Moroccan Kasbah compound stays active seamlessly.
 */
export function tryLoadKasbahGlb(
  scene: THREE.Scene,
  onLoaded: (res: KasbahMapLoadResult) => void,
  signal?: AbortSignal
): void {
  const loader = new GLTFLoader();
  loader.load(
    KASBAH_MAP_URL,
    (gltf) => {
      if (signal?.aborted) return;
      const root = gltf.scene;
      root.name = 'kasbah_arena_glb';

      // Normalize footprint to ~94m across centered at origin with floor y=0
      const rawBox = new THREE.Box3().setFromObject(root);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const maxHoriz = Math.max(rawSize.x, rawSize.z, 1);
      const scale = 94 / maxHoriz;
      root.scale.setScalar(scale);
      root.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(root);
      const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
      root.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
      root.updateMatrixWorld(true);

      const colliders: ArenaColliderBox[] = [];
      const slopes: ArenaSlopeSurface[] = [];
      const blueSpawns: Array<[number, number]> = [];
      const redSpawns: Array<[number, number]> = [];

      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const kind = classifyMapNodeName(obj.name || '');

        if (kind === 'spawn_blue') {
          const p = new THREE.Vector3();
          obj.getWorldPosition(p);
          blueSpawns.push([p.x, p.z]);
          obj.visible = false;
          return;
        }
        if (kind === 'spawn_red') {
          const p = new THREE.Vector3();
          obj.getWorldPosition(p);
          redSpawns.push([p.x, p.z]);
          obj.visible = false;
          return;
        }

        if (!mesh.isMesh) return;
        mesh.castShadow = kind === 'collider';
        mesh.receiveShadow = true;

        if (kind === 'decor' || kind === 'floor') return;

        const b = new THREE.Box3().setFromObject(mesh);
        const s = b.getSize(new THREE.Vector3());
        const c = b.getCenter(new THREE.Vector3());
        if (s.x < 0.25 || s.y < 0.2 || s.z < 0.25) return;

        if (kind === 'ramp') {
          const axis: 'x' | 'z' = s.x > s.z ? 'x' : 'z';
          slopes.push({
            minX: b.min.x,
            maxX: b.max.x,
            minZ: b.min.z,
            maxZ: b.max.z,
            axis,
            yAtMin: b.min.y,
            yAtMax: b.max.y,
          });
          return;
        }

        // Skip giant outer terrain bounding boxes that would trap players inside
        if (s.x > 65 && s.z > 65) return;
        colliders.push({
          x: c.x,
          y: c.y,
          z: c.z,
          hw: s.x / 2,
          hh: s.y / 2,
          hd: s.z / 2,
        });
      });

      scene.add(root);
      onLoaded({
        source: 'glb',
        root,
        colliders,
        slopes,
        blueSpawns,
        redSpawns,
        dispose() {
          scene.remove(root);
          root.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (m.geometry) m.geometry.dispose();
            if (m.material) {
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) => mat.dispose());
            }
          });
        },
      });
    },
    undefined,
    () => {
      // Expected while kasbah_arena_v4_godot.glb isn't synced locally yet — procedural Kasbah stays active.
    }
  );
}
