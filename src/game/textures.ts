import * as THREE from 'three';
import { AS } from './data/rawAssets';

let maxAnisotropy = 4;
export function setTextureMaxAnisotropy(val: number): void {
  maxAnisotropy = Math.min(8, Math.max(1, val));
}

export function getTextureMaxAnisotropy(): number {
  return maxAnisotropy;
}

export function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, w: number) => void,
  repeat: [number, number] = [1, 1],
  srgb = true
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = maxAnisotropy;
  return t;
}

const speckle = (
  ctx: CanvasRenderingContext2D,
  w: number,
  n: number,
  r: number,
  g: number,
  b: number,
  a: number
) => {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(${r},${g},${b},${Math.random() * a})`;
    ctx.fillRect(Math.random() * w, Math.random() * w, 2, 2);
  }
};

let cachedAsphaltTex: THREE.CanvasTexture | null = null;
export function createAsphaltTexture(): THREE.CanvasTexture {
  if (!cachedAsphaltTex) {
    cachedAsphaltTex = makeCanvasTexture(
      512,
      (x, w) => {
        x.fillStyle = '#161b2c';
        x.fillRect(0, 0, w, w);
        speckle(x, w, 3400, 255, 255, 255, 0.065);
        speckle(x, w, 2200, 8, 10, 18, 0.14);
        // Subtle dark rubber tire skid marks along track racing lines
        x.strokeStyle = 'rgba(7, 9, 16, 0.48)';
        x.lineWidth = 10;
        [-118, -78, 78, 118].forEach((offset, idx) => {
          x.beginPath();
          x.moveTo(w / 2 + offset, 0);
          x.bezierCurveTo(
            w / 2 + offset + (idx % 2 === 0 ? 18 : -16),
            w * 0.35,
            w / 2 + offset - (idx % 2 === 0 ? 14 : -14),
            w * 0.7,
            w / 2 + offset,
            w
          );
          x.stroke();
        });
        // Dashed gold-yellow center line
        x.fillStyle = '#ffd600';
        for (let y = 16; y < w; y += 128) {
          x.fillRect(w / 2 - 5, y, 10, 74);
        }
        // Crisp outer edge white lines
        x.fillStyle = '#f8fafc';
        x.fillRect(10, 0, 10, w);
        x.fillRect(w - 20, 0, 10, w);
      },
      [1, 1]
    );
    cachedAsphaltTex.userData.shared = true;
  }
  return cachedAsphaltTex;
}

let cachedAsphaltBumpTex: THREE.CanvasTexture | null = null;
export function createAsphaltBumpTexture(): THREE.CanvasTexture {
  if (!cachedAsphaltBumpTex) {
    cachedAsphaltBumpTex = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#808080';
        x.fillRect(0, 0, w, w);
        speckle(x, w, 4200, 225, 225, 225, 0.38);
        speckle(x, w, 3400, 35, 35, 35, 0.42);
        // Subtle longitudinal tire grooves
        x.strokeStyle = 'rgba(40,40,40,0.35)';
        x.lineWidth = 6;
        [-58, -38, 38, 58].forEach((off) => {
          x.beginPath();
          x.moveTo(w / 2 + off, 0);
          x.lineTo(w / 2 + off, w);
          x.stroke();
        });
      },
      [1, 1],
      false
    );
    cachedAsphaltBumpTex.userData.shared = true;
  }
  return cachedAsphaltBumpTex;
}

let cachedAsphaltRoughnessTex: THREE.CanvasTexture | null = null;
export function createAsphaltRoughnessTexture(): THREE.CanvasTexture {
  if (!cachedAsphaltRoughnessTex) {
    cachedAsphaltRoughnessTex = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#d4d4d4';
        x.fillRect(0, 0, w, w);
        // Slightly smoother specular sheen along worn racing tire paths
        const trackGrad = x.createLinearGradient(0, 0, w, 0);
        trackGrad.addColorStop(0, '#dcdcdc');
        trackGrad.addColorStop(0.26, '#8f8f8f');
        trackGrad.addColorStop(0.5, '#c2c2c2');
        trackGrad.addColorStop(0.74, '#8f8f8f');
        trackGrad.addColorStop(1, '#dcdcdc');
        x.fillStyle = trackGrad;
        x.fillRect(0, 0, w, w);
        speckle(x, w, 2400, 255, 255, 255, 0.16);
      },
      [1, 1],
      false
    );
    cachedAsphaltRoughnessTex.userData.shared = true;
  }
  return cachedAsphaltRoughnessTex;
}

let cachedDesertSandBumpTex: THREE.CanvasTexture | null = null;
export function createDesertSandBumpTexture(repeat: [number, number] = [14, 14]): THREE.CanvasTexture {
  if (!cachedDesertSandBumpTex) {
    cachedDesertSandBumpTex = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#808080';
        x.fillRect(0, 0, w, w);
        // Wind-blown sand ripples
        for (let y = 0; y < w; y += 8) {
          const v = 112 + Math.round(Math.sin((y / w) * Math.PI * 16) * 28);
          x.fillStyle = `rgb(${v},${v},${v})`;
          x.fillRect(0, y, w, 5);
        }
        // Faint crossing tire/boot tracks
        x.strokeStyle = 'rgba(48,48,48,0.28)';
        x.lineWidth = 7;
        x.setLineDash([6, 4]);
        x.beginPath();
        x.moveTo(0, w * 0.35);
        x.bezierCurveTo(w * 0.35, w * 0.25, w * 0.7, w * 0.55, w, w * 0.42);
        x.stroke();
        x.setLineDash([]);
        speckle(x, w, 2200, 210, 210, 210, 0.22);
      },
      repeat,
      false
    );
    cachedDesertSandBumpTex.userData.shared = true;
  }
  return cachedDesertSandBumpTex;
}

const cachedTurfBumpTex: Record<string, THREE.CanvasTexture> = {};
export function createTurfBumpTexture(repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  const key = `${repeat[0]}x${repeat[1]}`;
  if (!cachedTurfBumpTex[key]) {
    const tex = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#828282';
        x.fillRect(0, 0, w, w);
        speckle(x, w, 4600, 220, 220, 220, 0.34);
        speckle(x, w, 4200, 38, 38, 38, 0.34);
      },
      repeat,
      false
    );
    tex.userData.shared = true;
    cachedTurfBumpTex[key] = tex;
  }
  return cachedTurfBumpTex[key];
}

let cachedBrushedMetalBumpTex: THREE.CanvasTexture | null = null;
export function createBrushedMetalBumpTexture(): THREE.CanvasTexture {
  if (!cachedBrushedMetalBumpTex) {
    cachedBrushedMetalBumpTex = makeCanvasTexture(
      128,
      (x, w) => {
        x.fillStyle = '#808080';
        x.fillRect(0, 0, w, w);
        for (let y = 0; y < w; y += 2) {
          const g = 108 + ((y * 37) % 44);
          x.fillStyle = `rgb(${g},${g},${g})`;
          x.fillRect(0, y, w, 1);
        }
      },
      [2, 2],
      false
    );
    cachedBrushedMetalBumpTex.userData.shared = true;
  }
  return cachedBrushedMetalBumpTex;
}

const cachedStripedGrass: Record<string, THREE.CanvasTexture> = {};
export function createStripedGrassTexture(
  c1 = '#4ade80',
  c2 = '#22c55e',
  repeat: [number, number] = [1, 1]
): THREE.CanvasTexture {
  const key = `${c1}|${c2}|${repeat[0]}x${repeat[1]}`;
  if (!cachedStripedGrass[key]) {
    const tex = makeCanvasTexture(
      512,
      (x, w) => {
        const stripes = 12;
        const sw = w / stripes;
        for (let i = 0; i < stripes; i++) {
          x.fillStyle = i % 2 === 0 ? c1 : c2;
          x.fillRect(i * sw, 0, sw + 0.5, w);
        }
        speckle(x, w, 3600, 255, 255, 255, 0.06);
        speckle(x, w, 3200, 10, 48, 20, 0.08);
      },
      repeat
    );
    tex.userData.shared = true;
    cachedStripedGrass[key] = tex;
  }
  return cachedStripedGrass[key];
}

let cachedLobbyPitchTex: THREE.CanvasTexture | null = null;
export function createLobbyPitchTexture(): THREE.CanvasTexture {
  if (!cachedLobbyPitchTex) {
    cachedLobbyPitchTex = makeCanvasTexture(
      1024,
      (x, w) => {
        // Bright sunlit emerald mowed vertical stripes for crisp contrast with chalk lines
        const stripes = 14;
        const sw = w / stripes;
        for (let i = 0; i < stripes; i++) {
          x.fillStyle = i % 2 === 0 ? '#38b849' : '#26963a';
          x.fillRect(i * sw, 0, sw + 0.6, w);
        }
        speckle(x, w, 9000, 255, 255, 255, 0.05);
        speckle(x, w, 8500, 6, 42, 14, 0.09);

        // Warm golden sunlit glow across center pitch
        const glow = x.createRadialGradient(w * 0.5, w * 0.54, 24, w * 0.5, w * 0.54, w * 0.48);
        glow.addColorStop(0, 'rgba(255, 242, 148, 0.16)');
        glow.addColorStop(0.55, 'rgba(56, 184, 73, 0.05)');
        glow.addColorStop(1, 'rgba(0, 32, 12, 0.12)');
        x.fillStyle = glow;
        x.fillRect(0, 0, w, w);

        // Crisp chalk pitch lines (PlaneGeometry 48 x 38 at (0, -0.01, -3))
        // UV (0.5, 0.579) maps right onto world (0, 0, 0) where the hero stands
        const cx = w * 0.5;
        const cy = w * 0.579;
        x.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        x.lineWidth = 7;
        x.lineCap = 'round';
        x.lineJoin = 'round';

        // Outer touchlines & goal lines
        x.strokeRect(w * 0.09, w * 0.14, w * 0.82, w * 0.78);

        // Center line running front-to-back right beneath the hero
        x.beginPath();
        x.moveTo(cx, w * 0.14);
        x.lineTo(cx, w * 0.92);
        x.stroke();

        // Center circle & center spot
        x.beginPath();
        x.arc(cx, cy, w * 0.135, 0, Math.PI * 2);
        x.stroke();
        x.fillStyle = 'rgba(255, 255, 255, 0.94)';
        x.beginPath();
        x.arc(cx, cy, 9, 0, Math.PI * 2);
        x.fill();

        // Left & right penalty boxes and arcs
        x.strokeRect(w * 0.09, cy - w * 0.21, w * 0.15, w * 0.42);
        x.strokeRect(w * 0.09, cy - w * 0.11, w * 0.06, w * 0.22);
        x.beginPath();
        x.arc(w * 0.19, cy, w * 0.085, -0.92, 0.92);
        x.stroke();

        x.strokeRect(w * 0.76, cy - w * 0.21, w * 0.15, w * 0.42);
        x.strokeRect(w * 0.85, cy - w * 0.11, w * 0.06, w * 0.22);
        x.beginPath();
        x.arc(w * 0.81, cy, w * 0.085, Math.PI - 0.92, Math.PI + 0.92);
        x.stroke();
      },
      [1, 1]
    );
    cachedLobbyPitchTex.wrapS = cachedLobbyPitchTex.wrapT = THREE.ClampToEdgeWrapping;
    cachedLobbyPitchTex.userData.shared = true;
  }
  return cachedLobbyPitchTex;
}

let cachedGoalNetTex: THREE.CanvasTexture | null = null;
export function createGoalNetTexture(repeat: [number, number] = [6, 3.5]): THREE.CanvasTexture {
  if (!cachedGoalNetTex) {
    cachedGoalNetTex = makeCanvasTexture(
      128,
      (x, w) => {
        x.clearRect(0, 0, w, w);
        x.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        x.lineWidth = 7;
        x.strokeRect(2, 2, w - 4, w - 4);
        x.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        x.lineWidth = 5;
        x.strokeRect(0, 0, w, w);
        x.beginPath();
        x.moveTo(w * 0.5, 0);
        x.lineTo(w * 0.5, w);
        x.moveTo(0, w * 0.5);
        x.lineTo(w, w * 0.5);
        x.stroke();
      },
      repeat
    );
    cachedGoalNetTex.userData.shared = true;
  }
  return cachedGoalNetTex;
}

let cachedWarehouseFloorTex: THREE.CanvasTexture | null = null;
export function createWarehouseFloorTexture(): THREE.CanvasTexture {
  if (!cachedWarehouseFloorTex) {
    cachedWarehouseFloorTex = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#7b8a99';
        x.fillRect(0, 0, w, w);
        speckle(x, w, 1400, 0, 0, 0, 0.1);
        x.strokeStyle = '#4e5d6b';
        x.lineWidth = 4;
        x.strokeRect(0, 0, w, w);
        x.fillStyle = '#ffd60044';
        x.fillRect(0, 0, w, 8);
      },
      [9, 9]
    );
    cachedWarehouseFloorTex.userData.shared = true;
  }
  return cachedWarehouseFloorTex;
}

const cachedCheckerTexs: Record<string, THREE.CanvasTexture> = {};
export function createCheckerTexture(repeat: [number, number]): THREE.CanvasTexture {
  const key = `${repeat[0]}x${repeat[1]}`;
  if (!cachedCheckerTexs[key]) {
    const t = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#fff';
        x.fillRect(0, 0, w, w);
        x.fillStyle = '#1d2230';
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            if ((i + j) % 2) x.fillRect(i * 64, j * 64, 64, 64);
          }
        }
      },
      repeat
    );
    t.userData.shared = true;
    cachedCheckerTexs[key] = t;
  }
  return cachedCheckerTexs[key];
}

let cachedSquidFloorTex: THREE.CanvasTexture | null = null;
export function createSquidFloorTexture(): THREE.CanvasTexture {
  if (!cachedSquidFloorTex) {
    cachedSquidFloorTex = makeCanvasTexture(
      256,
      (x, w) => {
        x.fillStyle = '#ffb3d9';
        x.fillRect(0, 0, w, w);
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            x.fillStyle = (i + j) % 2 ? '#fff0f8' : '#ffd0e8';
            x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
          }
        }
      },
      [6, 6]
    );
    cachedSquidFloorTex.userData.shared = true;
  }
  return cachedSquidFloorTex;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
export function createContactShadowTexture(): THREE.CanvasTexture {
  if (!cachedContactShadowTex) {
    cachedContactShadowTex = makeCanvasTexture(
      128,
      (cx, w) => {
        const gd = cx.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
        gd.addColorStop(0, 'rgba(4, 12, 8, 0.72)');
        gd.addColorStop(0.45, 'rgba(4, 12, 8, 0.36)');
        gd.addColorStop(0.78, 'rgba(4, 12, 8, 0.1)');
        gd.addColorStop(1, 'rgba(4, 12, 8, 0)');
        cx.fillStyle = gd;
        cx.fillRect(0, 0, w, w);
      },
      [1, 1],
      false
    );
    cachedContactShadowTex.userData.shared = true;
  }
  return cachedContactShadowTex;
}

let cachedBallTex: THREE.Texture | null = null;
export function createBallTexture(): THREE.Texture {
  if (!cachedBallTex) {
    cachedBallTex = new THREE.TextureLoader().load(AS.BALL);
    cachedBallTex.colorSpace = THREE.SRGBColorSpace;
    cachedBallTex.anisotropy = maxAnisotropy;
    cachedBallTex.userData.shared = true;
  }
  return cachedBallTex;
}

const cachedTileTexs: Record<string, THREE.Texture> = {};
export function loadTileTexture(url: string, rx: number, ry: number): THREE.Texture {
  const key = `${url.slice(0, 64)}|${rx}|${ry}`;
  if (!cachedTileTexs[key]) {
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    t.userData.shared = true;
    cachedTileTexs[key] = t;
  }
  return cachedTileTexs[key];
}

let cachedToonGrad: THREE.DataTexture | null = null;
export function getToonGradient(): THREE.DataTexture {
  if (!cachedToonGrad) {
    cachedToonGrad = new THREE.DataTexture(
      new Uint8Array([102, 186, 255]),
      3,
      1,
      THREE.RedFormat
    );
    cachedToonGrad.minFilter = THREE.NearestFilter;
    cachedToonGrad.magFilter = THREE.NearestFilter;
    cachedToonGrad.needsUpdate = true;
    cachedToonGrad.userData.shared = true;
  }
  return cachedToonGrad;
}

export function createSkyDome(scene: THREE.Scene, cTop: number, cHor: number): void {
  for (let i = scene.children.length - 1; i >= 0; i--) {
    const child = scene.children[i] as THREE.Mesh;
    if (child.userData?.isSkyDome) {
      child.geometry?.dispose();
      (child.material as THREE.Material | undefined)?.dispose();
      scene.remove(child);
    }
  }
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(320, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        a: { value: new THREE.Color(cTop) },
        b: { value: new THREE.Color(cHor) },
      },
      vertexShader:
        'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 a;uniform vec3 b;varying vec3 p;void main(){float h=clamp(normalize(p).y*1.35+.08,0.0001,1.);gl_FragColor=vec4(mix(b,a,pow(h,.58)),1.);}',
    })
  );
  dome.userData.isSkyDome = true;
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);
}

export function addClouds(
  scene: THREE.Scene,
  y0 = 42,
  count = 10,
  rad = 130
): THREE.Group[] {
  const clouds: THREE.Group[] = [];
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff2ff,
    emissiveIntensity: 0.22,
    roughness: 0.96,
    envMapIntensity: 0.12,
  });
  const geos = [
    new THREE.SphereGeometry(2.6, 12, 10),
    new THREE.SphereGeometry(3.4, 12, 10),
    new THREE.SphereGeometry(2.9, 12, 10),
    new THREE.SphereGeometry(2.2, 12, 10),
  ];
  const puffOffsets: Array<[number, number, number, number]> = [
    [-3.6, -0.35, 0.2, 0.88],
    [-1.7, 0.45, -0.3, 1.05],
    [0.1, 0.95, 0.15, 1.18],
    [2.0, 0.42, 0.35, 1.0],
    [3.8, -0.35, -0.1, 0.82],
    [-0.7, 0.15, 1.15, 0.78],
  ];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const a = (i / count) * Math.PI * 2;
    const puffCount = 5 + (i % 2);
    for (let j = 0; j < puffCount; j++) {
      const [ox, oy, oz, sc] = puffOffsets[j];
      const s = new THREE.Mesh(geos[j % geos.length], mat);
      s.castShadow = false;
      s.receiveShadow = false;
      s.position.set(ox, oy, oz);
      s.scale.set(sc * 1.12, sc * 0.68, sc * 0.98);
      g.add(s);
    }
    g.position.set(Math.cos(a) * rad, y0 + Math.random() * 14, Math.sin(a) * rad);
    g.rotation.y = -a + Math.PI / 2;
    scene.add(g);
    clouds.push(g);
  }
  return clouds;
}

let cachedHazardRampTex: THREE.CanvasTexture | null = null;
export function createHazardRampTexture(): THREE.CanvasTexture {
  if (!cachedHazardRampTex) {
    cachedHazardRampTex = makeCanvasTexture(
      512,
      (ctx, w) => {
        // Warm golden-yellow industrial deck
        const bg = ctx.createLinearGradient(0, 0, 0, w);
        bg.addColorStop(0, '#fde047');
        bg.addColorStop(0.5, '#facc15');
        bg.addColorStop(1, '#eab308');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, w);

        // Crisp diagonal black hazard chevrons along front lip & sides
        ctx.save();
        ctx.fillStyle = '#111827';
        const stripeH = 128;
        for (let sx = -w; sx < w * 2; sx += 92) {
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 46, 0);
          ctx.lineTo(sx - 18, stripeH);
          ctx.lineTo(sx - 64, stripeH);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(sx, w - stripeH);
          ctx.lineTo(sx + 46, w - stripeH);
          ctx.lineTo(sx - 18, w);
          ctx.lineTo(sx - 64, w);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Forward boost arrow chevrons in center lane
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        [w * 0.42, w * 0.62].forEach((cy) => {
          ctx.beginPath();
          ctx.moveTo(w * 0.28, cy + 36);
          ctx.lineTo(w * 0.5, cy - 28);
          ctx.lineTo(w * 0.72, cy + 36);
          ctx.stroke();
        });

        // Dark outer metallic border
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 18;
        ctx.strokeRect(9, 9, w - 18, w - 18);
      },
      [1, 1]
    );
    cachedHazardRampTex.userData.shared = true;
  }
  return cachedHazardRampTex;
}

let cached456ChestTex: THREE.CanvasTexture | null = null;
export function createPlayer456ChestTexture(): THREE.CanvasTexture {
  if (!cached456ChestTex) {
    cached456ChestTex = makeCanvasTexture(
      256,
      (ctx, w) => {
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(0, 0, w, w);
        // White center zipper line
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(w * 0.48, 0, w * 0.04, w);
        // Crisp white rectangular chest badge holding bold "456"
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w * 0.56, w * 0.22, w * 0.36, w * 0.24);
        ctx.strokeStyle = '#0b4f4a';
        ctx.lineWidth = 4;
        ctx.strokeRect(w * 0.56, w * 0.22, w * 0.36, w * 0.24);
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 44px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('456', w * 0.74, w * 0.35);
      },
      [1, 1]
    );
    cached456ChestTex.wrapS = cached456ChestTex.wrapT = THREE.ClampToEdgeWrapping;
    cached456ChestTex.userData.shared = true;
  }
  return cached456ChestTex;
}
