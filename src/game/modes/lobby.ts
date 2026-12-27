import * as THREE from 'three';
import { sfx } from '../audio';
import { loadGlbSkinTemplate, instantiateGlbRig, type GlbTemplateEntry } from '../glbRigAdapter';
import { animateBean, buildBean, buildGun, buildKart, poseCelebrationBean, squashBean, type BeanRig } from '../meshes';
import { clamp, EMOTES, KARTS, SKINS, WEAPON_SKINS, type PlayerSaveData, type ShopCategory } from '../rules';
import { createContactShadowTexture, makeCanvasTexture } from '../textures';
import { type ModeBuilderContext, type ModeController, type SquadMemberDisplay } from './types';

function createNightSkylineTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 680;
  const g = c.getContext('2d')!;

  // Deep twilight indigo -> muted violet -> soft rosy horizon
  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0.0, '#070b1e');
  sky.addColorStop(0.28, '#10183a');
  sky.addColorStop(0.56, '#232052');
  sky.addColorStop(0.76, '#4b3161');
  sky.addColorStop(0.9, '#69466d');
  sky.addColorStop(1.0, '#201936');
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, c.height);

  // Subtle twinkling stars in upper sky
  let seed = 4219;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 190; i++) {
    const sx = rnd() * c.width;
    const sy = rnd() * c.height * 0.56;
    const sr = 0.6 + rnd() * 1.5;
    g.fillStyle = `rgba(220,235,255,${0.25 + rnd() * 0.65})`;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  // Soft horizon atmospheric glow bands
  const hzGlow = g.createRadialGradient(c.width * 0.5, c.height * 0.84, 40, c.width * 0.5, c.height * 0.84, c.width * 0.55);
  hzGlow.addColorStop(0, 'rgba(244, 162, 148, 0.34)');
  hzGlow.addColorStop(0.45, 'rgba(130, 100, 210, 0.22)');
  hzGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  g.fillStyle = hzGlow;
  g.fillRect(0, 0, c.width, c.height);

  // Distant silhouette skyscraper layer (soft atmospheric haze)
  const baseLine = c.height * 0.92;
  for (let x = -20; x < c.width + 20; ) {
    const bw = 28 + Math.floor(rnd() * 44);
    const bh = 95 + Math.floor(rnd() * 200);
    g.fillStyle = '#1b1d3d';
    g.fillRect(x, baseLine - bh, bw, bh + 80);
    // Faint vertical window strips
    for (let wy = baseLine - bh + 16; wy < baseLine - 18; wy += 12) {
      if (rnd() > 0.45) {
        g.fillStyle = rnd() > 0.72 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 210, 165, 0.14)';
        g.fillRect(x + 5, wy, bw - 10, 3);
      }
    }
    x += bw + Math.floor(rnd() * 14) - 4;
  }

  // Midground iconic futuristic towers with cyan/violet trim & orbital rings
  const heroTowers = [
    { x: 185, w: 66, h: 315, accent: '#38bdf8', ring: false, spire: true },
    { x: 350, w: 52, h: 245, accent: '#818cf8', ring: false, spire: false },
    { x: 520, w: 60, h: 295, accent: '#38bdf8', ring: true, spire: true },
    { x: 695, w: 48, h: 210, accent: '#f472b6', ring: false, spire: false },
    { x: 965, w: 52, h: 205, accent: '#38bdf8', ring: false, spire: false },
    { x: 1120, w: 72, h: 345, accent: '#60a5fa', ring: true, spire: true },
    { x: 1295, w: 58, h: 235, accent: '#a78bfa', ring: false, spire: false },
    { x: 1425, w: 68, h: 270, accent: '#38bdf8', ring: false, spire: true },
  ];

  // Fill foreground skyline blocks between hero towers
  for (let x = 0; x < c.width; ) {
    const bw = 34 + Math.floor(rnd() * 52);
    const bh = 70 + Math.floor(rnd() * 165);
    const dark = 12 + Math.floor(rnd() * 12);
    g.fillStyle = `rgb(${dark}, ${dark + 7}, ${dark + 34})`;
    g.fillRect(x, baseLine - bh, bw, bh + 90);
    // Tiny lit office windows
    for (let wy = baseLine - bh + 12; wy < baseLine - 10; wy += 10) {
      for (let wx = x + 5; wx < x + bw - 8; wx += 9) {
        if (rnd() > 0.56) {
          g.fillStyle =
            rnd() > 0.78
              ? 'rgba(56, 189, 248, 0.45)'
              : rnd() > 0.55
                ? 'rgba(251, 191, 36, 0.28)'
                : 'rgba(196, 181, 253, 0.22)';
          g.fillRect(wx, wy, 4, 3);
        }
      }
    }
    x += bw + Math.floor(rnd() * 16) + 2;
  }

  for (const tw of heroTowers) {
    const tx = tw.x - tw.w / 2;
    const ty = baseLine - tw.h;
    const bodyGrad = g.createLinearGradient(tx, ty, tx + tw.w, ty + tw.h);
    bodyGrad.addColorStop(0, '#1e2752');
    bodyGrad.addColorStop(0.55, '#121836');
    bodyGrad.addColorStop(1, '#0b1024');
    g.fillStyle = bodyGrad;
    g.fillRect(tx, ty, tw.w, tw.h + 90);

    // Tapered futuristic crown
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(tx + tw.w * 0.2, ty - 26);
    g.lineTo(tx + tw.w * 0.8, ty - 26);
    g.lineTo(tx + tw.w, ty);
    g.closePath();
    g.fillStyle = '#19224a';
    g.fill();

    // Glowing vertical edge accents
    g.fillStyle = tw.accent;
    g.globalAlpha = 0.65;
    g.fillRect(tx + 3, ty + 6, 2.5, tw.h - 20);
    g.fillRect(tx + tw.w - 5.5, ty + 6, 2.5, tw.h - 20);
    g.globalAlpha = 1;

    // Horizontal neon window bands
    for (let wy = ty + 18; wy < baseLine - 26; wy += 14) {
      g.fillStyle = rnd() > 0.35 ? 'rgba(148, 226, 255, 0.34)' : 'rgba(255, 224, 178, 0.24)';
      g.fillRect(tx + 9, wy, tw.w - 18, 2.5);
    }

    if (tw.spire) {
      g.strokeStyle = tw.accent;
      g.lineWidth = 2;
      g.globalAlpha = 0.8;
      g.beginPath();
      g.moveTo(tw.x, ty - 26);
      g.lineTo(tw.x, ty - 78);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = '#ff6b9d';
      g.beginPath();
      g.arc(tw.x, ty - 79, 3, 0, Math.PI * 2);
      g.fill();
    }

    if (tw.ring) {
      g.save();
      g.strokeStyle = 'rgba(125, 211, 252, 0.72)';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(tw.x, ty + 12, tw.w * 1.15, 13, -0.06, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  // Bottom atmospheric mist fading cleanly into rooftop parapet
  const mist = g.createLinearGradient(0, baseLine - 65, 0, c.height);
  mist.addColorStop(0, 'rgba(36, 30, 72, 0)');
  mist.addColorStop(0.55, 'rgba(32, 34, 68, 0.58)');
  mist.addColorStop(1, 'rgba(10, 14, 28, 0.96)');
  g.fillStyle = mist;
  g.fillRect(0, baseLine - 65, c.width, c.height - (baseLine - 65));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMetallicDeckTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    1024,
    (ctx, w) => {
      // Dark brushed metallic circular rooftop arena floor
      const rg = ctx.createRadialGradient(w / 2, w / 2, 24, w / 2, w / 2, w / 2);
      rg.addColorStop(0, '#18243d');
      rg.addColorStop(0.32, '#111a2e');
      rg.addColorStop(0.68, '#0c1324');
      rg.addColorStop(1, '#070b15');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, w);

      // Subtle radial panel seams
      ctx.save();
      ctx.translate(w / 2, w / 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 145, Math.sin(a) * 145);
        ctx.lineTo(Math.cos(a) * (w * 0.49), Math.sin(a) * (w * 0.49));
        ctx.stroke();
      }
      ctx.restore();

      // Concentric glowing cyan & warm gold floor rings
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, 232, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, 272, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, 378, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.12)';
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, 446, 0, Math.PI * 2);
      ctx.stroke();
    },
    [1, 1]
  );
}

function createVolumetricBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(0.88, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.72)');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  // Soft horizontal falloff so beam edges never look hard
  g.globalCompositeOperation = 'destination-in';
  const hg = g.createLinearGradient(0, 0, c.width, 0);
  hg.addColorStop(0, 'rgba(0,0,0,0)');
  hg.addColorStop(0.28, 'rgba(0,0,0,1)');
  hg.addColorStop(0.72, 'rgba(0,0,0,1)');
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg;
  g.fillRect(0, 0, c.width, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createEmptyHoloslotTex(accentHex: string, drawPlus: boolean): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    (g, w) => {
      const bg = g.createRadialGradient(w / 2, w / 2, 12, w / 2, w / 2, w / 2);
      bg.addColorStop(0, accentHex === '#fbbf24' ? 'rgba(251, 191, 36, 0.24)' : 'rgba(56, 189, 248, 0.34)');
      bg.addColorStop(0.7, accentHex === '#fbbf24' ? 'rgba(245, 158, 11, 0.08)' : 'rgba(14, 165, 233, 0.14)');
      bg.addColorStop(1, 'rgba(14, 165, 233, 0)');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, w);

      g.strokeStyle = accentHex;
      g.lineWidth = 7;
      g.beginPath();
      g.arc(w / 2, w / 2, 86, 0, Math.PI * 2);
      g.stroke();

      if (drawPlus) {
        g.strokeStyle = '#e0f2fe';
        g.lineWidth = 14;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(w / 2 - 34, w / 2);
        g.lineTo(w / 2 + 34, w / 2);
        g.moveTo(w / 2, w / 2 - 34);
        g.lineTo(w / 2, w / 2 + 34);
        g.stroke();
      }
    },
    [1, 1]
  );
}

export interface LobbyControllerExtended extends ModeController {
  setLobbyCharacter?: (glbUrl: string, slotIndex: number) => Promise<void>;
  setPlayerStats?: (name: string, level: number, gems: number, coins: number) => void;
  setSquadCount?: (count: number) => void;
}

export function buildLobbyMode(ctx: ModeBuilderContext): LobbyControllerExtended {
  const { scene, camera, particles, input, callbacks } = ctx;

  // Override engine sky/fog for Night Rooftop Arena Hangar atmosphere
  scene.background = new THREE.Color(0x0c1128);
  scene.fog = new THREE.FogExp2(0x161936, 0.017);
  scene.environmentIntensity = 0.42;

  // Replace default engine sky dome with clean night skyline gradient
  scene.children.slice().forEach((child) => {
    const m = child as THREE.Mesh;
    if (m.isMesh && m.geometry instanceof THREE.SphereGeometry && m.geometry.parameters.radius >= 100) {
      scene.remove(m);
    }
    if ((child as THREE.HemisphereLight).isHemisphereLight) {
      const h = child as THREE.HemisphereLight;
      h.color.setHex(0x8bb8ff);
      h.groundColor.setHex(0x181c38);
      h.intensity = 1.05;
    }
    if ((child as THREE.DirectionalLight).isDirectionalLight) {
      const d = child as THREE.DirectionalLight;
      if (d.position.z > 0) {
        d.color.setHex(0xfff1dc);
        d.intensity = 1.25;
        d.position.set(6, 12, 11);
      } else {
        d.color.setHex(0x52c7ff);
        d.intensity = 0.85;
        d.position.set(-12, 9, -10);
      }
    }
  });

  // Soft front fill light so chibi skins blend naturally without harsh contrast
  const heroFillLight = new THREE.PointLight(0xdbeafe, 1.35, 16, 1.4);
  heroFillLight.position.set(0, 3.8, 5.2);
  scene.add(heroFillLight);
  const trophyGlowLight = new THREE.PointLight(0xfbbf24, 1.8, 9, 1.6);
  trophyGlowLight.position.set(2.4, 2.2, -3.5);
  scene.add(trophyGlowLight);

  // Curved Night Skyline Backdrop Wall behind rooftop parapet
  const skylineTex = createNightSkylineTexture();
  const skylineGeo = new THREE.CylinderGeometry(28, 28, 16.5, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76);
  const skylineMat = new THREE.MeshBasicMaterial({
    map: skylineTex,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skylineMesh = new THREE.Mesh(skylineGeo, skylineMat);
  skylineMesh.position.set(0, 5.4, -2.5);
  scene.add(skylineMesh);

  // Dark Brushed Metallic Rooftop Hangar Deck
  const deckTex = createMetallicDeckTexture();
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    roughness: 0.42,
    metalness: 0.56,
    envMapIntensity: 0.55,
  });
  const rooftopDeck = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.2, 0.36, 64), deckMat);
  rooftopDeck.position.set(0, -0.18, -0.5);
  rooftopDeck.receiveShadow = true;
  scene.add(rooftopDeck);

  // Outer Low Rooftop Perimeter Parapet & Steel Railings
  const parapetMat = new THREE.MeshStandardMaterial({
    color: 0x11192e,
    roughness: 0.48,
    metalness: 0.68,
    envMapIntensity: 0.5,
  });
  const cyanEmissiveMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const goldEmissiveMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const goldMetal = new THREE.MeshStandardMaterial({
    color: 0xffc83d,
    metalness: 0.9,
    roughness: 0.16,
    emissive: 0x6b3e00,
    emissiveIntensity: 0.28,
    envMapIntensity: 1.35,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x162038,
    roughness: 0.35,
    metalness: 0.78,
    envMapIntensity: 0.65,
  });

  // Curved back railing arc framing the skyline
  const railArc = new THREE.Mesh(
    new THREE.TorusGeometry(11.4, 0.085, 8, 56, Math.PI * 1.16),
    parapetMat
  );
  railArc.rotation.x = Math.PI / 2;
  railArc.rotation.z = -Math.PI * 0.08;
  railArc.position.set(0, 0.85, -0.8);
  scene.add(railArc);

  const railLowerStrip = new THREE.Mesh(
    new THREE.TorusGeometry(11.35, 0.045, 6, 56, Math.PI * 1.16),
    cyanEmissiveMat
  );
  railLowerStrip.rotation.x = Math.PI / 2;
  railLowerStrip.rotation.z = -Math.PI * 0.08;
  railLowerStrip.position.set(0, 0.18, -0.8);
  scene.add(railLowerStrip);

  const railGoldStrip = new THREE.Mesh(
    new THREE.TorusGeometry(11.42, 0.025, 6, 56, Math.PI * 1.08),
    goldEmissiveMat
  );
  railGoldStrip.rotation.x = Math.PI / 2;
  railGoldStrip.rotation.z = -Math.PI * 0.04;
  railGoldStrip.position.set(0, 0.56, -0.8);
  scene.add(railGoldStrip);

  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const ang = Math.PI * (0.04 + t * 0.92);
    const px = Math.cos(ang) * 11.4;
    const pz = -Math.sin(ang) * 11.4 - 0.8;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), parapetMat);
    post.position.set(px, 0.44, pz);
    post.rotation.y = ang;
    scene.add(post);
  }

  // Volumetric Angled Spotlights from Rooftop Rim Pods
  const beamTex = createVolumetricBeamTexture();
  const beamGeo = new THREE.ConeGeometry(1.75, 11.5, 22, 1, true);
  const beamConfigs: Array<{ x: number; z: number; rx: number; rz: number; color: number; op: number }> = [
    { x: -6.8, z: -6.6, rx: 0.24, rz: -0.36, color: 0x38bdf8, op: 0.2 },
    { x: -3.2, z: -8.6, rx: 0.18, rz: -0.18, color: 0xfde68a, op: 0.14 },
    { x: 3.2, z: -8.6, rx: 0.18, rz: 0.18, color: 0xfde68a, op: 0.14 },
    { x: 6.8, z: -6.6, rx: 0.24, rz: 0.36, color: 0x38bdf8, op: 0.2 },
  ];
  const beamMeshes: THREE.Mesh[] = [];
  beamConfigs.forEach((bc) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.44), darkMetal);
    pod.position.set(bc.x, 0.18, bc.z);
    pod.lookAt(0, 0.2, 0);
    scene.add(pod);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 12),
      new THREE.MeshBasicMaterial({ color: bc.color })
    );
    lens.position.set(bc.x * 0.97, 0.24, bc.z * 0.97);
    lens.lookAt(0, 4.0, 0);
    scene.add(lens);

    const mat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: bc.color,
      transparent: true,
      opacity: bc.op,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(beamGeo, mat);
    cone.position.set(bc.x * 0.72, 5.2, bc.z * 0.88);
    cone.rotation.set(bc.rx, 0, bc.rz);
    scene.add(cone);
    beamMeshes.push(cone);
  });

  // Glowing floor neon rings around the central podium stage
  const floorRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(4.65, 0.04, 8, 64),
    cyanEmissiveMat
  );
  floorRingOuter.rotation.x = Math.PI / 2;
  floorRingOuter.position.set(0, 0.015, 0);
  const floorRingInner = new THREE.Mesh(
    new THREE.TorusGeometry(3.85, 0.032, 8, 64),
    goldEmissiveMat
  );
  floorRingInner.rotation.x = Math.PI / 2;
  floorRingInner.position.set(0, 0.018, 0);
  scene.add(floorRingOuter, floorRingInner);

  // Vault Showcase Podium Group (shown when Vault/Shop preview switches in-scene)
  const podiumGroup = new THREE.Group();
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.15, 0.36, 48), darkMetal);
  tier1.position.set(0, 0.18, 0);
  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.38, 0.44, 48),
    new THREE.MeshStandardMaterial({ color: 0x162442, roughness: 0.28, metalness: 0.72 })
  );
  tier2.position.set(0, 0.58, 0);
  const pring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.055, 10, 48), goldEmissiveMat);
  pring.position.set(0, 0.81, 0);
  pring.rotation.x = Math.PI / 2;
  const pring2 = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.05, 10, 48), cyanEmissiveMat);
  pring2.position.set(0, 0.37, 0);
  pring2.rotation.x = Math.PI / 2;
  podiumGroup.add(tier1, tier2, pring, pring2);
  podiumGroup.visible = false;
  scene.add(podiumGroup);

  // Golden Championship Trophy on the Right-Rear Rim
  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(2.35, 0, -4.15);
  const tPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.94, 0.46, 32), darkMetal);
  tPlinth.position.y = 0.23;
  const tRing = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.04, 8, 32), goldEmissiveMat);
  tRing.rotation.x = Math.PI / 2;
  tRing.position.y = 0.46;

  const trophy = new THREE.Group();
  trophy.position.y = 1.48;
  trophy.scale.setScalar(0.62);
  const chaliceProfile = [
    new THREE.Vector2(0.01, -1.1),
    new THREE.Vector2(0.78, -1.1),
    new THREE.Vector2(0.84, -0.86),
    new THREE.Vector2(0.32, -0.76),
    new THREE.Vector2(0.24, -0.18),
    new THREE.Vector2(0.38, 0.1),
    new THREE.Vector2(0.95, 0.7),
    new THREE.Vector2(1.22, 1.38),
    new THREE.Vector2(1.28, 1.45),
    new THREE.Vector2(1.1, 1.45),
    new THREE.Vector2(0.86, 0.72),
    new THREE.Vector2(0.01, 0.25),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(chaliceProfile, 28), goldMetal);
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.0, 0.34, 24), darkMetal);
  tBase.position.y = -1.25;
  [-1, 1].forEach((s) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.095, 10, 20, Math.PI), goldMetal);
    h.position.set(s * 1.02, 0.75, 0);
    h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    trophy.add(h);
  });
  trophy.add(cup, tBase);
  trophyGroup.add(tPlinth, tRing, trophy);
  scene.add(trophyGroup);

  // 3-Slot Team Podium Layout: Center Main (0), Left (+ Add Friend) (1), Right (Empty Slot) (2)
  const SLOT_LAYOUT: Array<{ x: number; z: number; scale: number; rotY: number; radius: number }> = [
    { x: 0, z: 0.42, scale: 1.56, rotY: 0, radius: 1.18 },
    { x: -2.42, z: -0.42, scale: 1.36, rotY: 0.22, radius: 0.96 },
    { x: 2.42, z: -0.42, scale: 1.36, rotY: -0.22, radius: 0.96 },
  ];

  const plusGlyphTex = createEmptyHoloslotTex('#38bdf8', true);
  const emptyGlyphTex = createEmptyHoloslotTex('#fbbf24', false);
  const contactShadowTex = createContactShadowTexture();
  const footShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });

  const squadPadsGroup = new THREE.Group();
  const slotAnchors: THREE.Group[] = [];
  const padRings: THREE.Mesh[] = [];
  const padGlyphs: THREE.Mesh[] = [];
  const holoBeams: THREE.Mesh[] = [];
  const footShadows: THREE.Mesh[] = [];

  SLOT_LAYOUT.forEach((slot, idx) => {
    const padBase = new THREE.Mesh(
      new THREE.CylinderGeometry(slot.radius * 0.96, slot.radius * 1.12, 0.14, 42),
      darkMetal
    );
    padBase.position.set(slot.x, 0.07, slot.z);
    padBase.receiveShadow = true;

    const padCap = new THREE.Mesh(
      new THREE.CylinderGeometry(slot.radius * 0.86, slot.radius * 0.9, 0.04, 42),
      new THREE.MeshStandardMaterial({ color: 0x0e172a, roughness: 0.35, metalness: 0.6 })
    );
    padCap.position.set(slot.x, 0.15, slot.z);
    padCap.receiveShadow = true;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(slot.radius * 0.92, 0.036, 10, 48),
      new THREE.MeshBasicMaterial({ color: idx === 2 ? 0xfbbf24 : 0x38bdf8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(slot.x, 0.17, slot.z);
    padRings.push(ring);

    // Subtle rising holographic rim cylinder around side pads when empty
    const holoCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(slot.radius * 0.8, slot.radius * 0.82, 0.95, 32, 1, true),
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: idx === 2 ? 0xfbbf24 : 0x38bdf8,
        transparent: true,
        opacity: idx === 0 ? 0 : 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    holoCyl.position.set(slot.x, 0.64, slot.z);
    holoCyl.visible = idx !== 0;
    holoBeams.push(holoCyl);

    const glyph = new THREE.Mesh(
      new THREE.PlaneGeometry(slot.radius * 1.18, slot.radius * 1.18),
      new THREE.MeshBasicMaterial({
        map: idx === 1 ? plusGlyphTex : emptyGlyphTex,
        transparent: true,
        opacity: idx === 0 ? 0 : 0.85,
        depthWrite: false,
      })
    );
    glyph.rotation.x = -Math.PI / 2;
    glyph.position.set(slot.x, 0.178, slot.z);
    glyph.visible = idx !== 0;
    padGlyphs.push(glyph);

    const fShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(slot.radius * 1.32, slot.radius * 1.08),
      footShadowMat
    );
    fShadow.rotation.x = -Math.PI / 2;
    fShadow.position.set(slot.x, 0.174, slot.z + 0.04);
    fShadow.visible = idx === 0;
    footShadows.push(fShadow);

    // Dedicated slot anchor pinned to pad surface (position.y = 0 inside anchor for exact grounding!)
    const anchor = new THREE.Group();
    anchor.position.set(slot.x, 0.17, slot.z);
    anchor.rotation.y = slot.rotY;
    slotAnchors.push(anchor);

    squadPadsGroup.add(padBase, padCap, ring, holoCyl, glyph, fShadow, anchor);
  });
  scene.add(squadPadsGroup);

  // Subtle floating night bokeh / dust motes
  const moteCount = 65;
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  const palette = [0x38bdf8, 0xfbbf24, 0x818cf8, 0xf472b6];
  const tmpC = new THREE.Color();
  for (let i = 0; i < moteCount; i++) {
    let mx = (Math.random() - 0.5) * 16;
    if (Math.abs(mx) < 1.8) mx += mx >= 0 ? 2.4 : -2.4;
    motePos[i * 3] = mx;
    motePos[i * 3 + 1] = 0.6 + Math.random() * 5.6;
    motePos[i * 3 + 2] = -7.5 + Math.random() * 9.5;
    tmpC.setHex(palette[i % palette.length]);
    moteCol[i * 3] = tmpC.r;
    moteCol[i * 3 + 1] = tmpC.g;
    moteCol[i * 3 + 2] = tmpC.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  const motePoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, opacity: 0.72 })
  );
  scene.add(motePoints);

  // State
  let vaultOpen = false;
  let activeCat: ShopCategory = 'sk';
  let previewTrailIdx = callbacks.getSave().tr;
  let previewEmoteIdx = callbacks.getSave().em ?? 0;
  let trailEmitTimer = 0;
  let squadMembersState: SquadMemberDisplay[] = [];

  interface SlotRigEntry {
    key: string;
    mesh: THREE.Group;
    member?: SquadMemberDisplay;
    vfxTimer: number;
  }
  const squadRigSlots: Array<SlotRigEntry | null> = [null, null, null];
  const customGlbCache = new Map<string, GlbTemplateEntry>();

  let hero: THREE.Group | null = null;
  let pedestalKart: THREE.Group | null = null;
  let pedestalWeapon: THREE.Group | null = null;

  const clearShowcase = () => {
    if (hero) {
      hero.parent?.remove(hero);
      hero = null;
    }
    if (pedestalKart) {
      scene.remove(pedestalKart);
      pedestalKart = null;
    }
    if (pedestalWeapon) {
      scene.remove(pedestalWeapon);
      pedestalWeapon = null;
    }
  };

  const syncSquadRigs = (members: SquadMemberDisplay[]) => {
    squadMembersState = members;
    for (let slotIdx = 1; slotIdx <= 2; slotIdx++) {
      const m = members.find((it) => it.slotIndex === slotIdx) ?? null;
      const existing = squadRigSlots[slotIdx];
      const ringMat = padRings[slotIdx].material as THREE.MeshBasicMaterial;

      if (!m) {
        if (existing) {
          existing.mesh.parent?.remove(existing.mesh);
          squadRigSlots[slotIdx] = null;
        }
        ringMat.color.setHex(slotIdx === 2 ? 0xfbbf24 : 0x38bdf8);
        padGlyphs[slotIdx].visible = !vaultOpen;
        holoBeams[slotIdx].visible = !vaultOpen;
        footShadows[slotIdx].visible = false;
        continue;
      }

      const key = `${m.uid}:${m.sk}:${m.hat}`;
      if (!existing || existing.key !== key) {
        if (existing) existing.mesh.parent?.remove(existing.mesh);
        const rigMesh = buildBean(SKINS[m.sk] ?? SKINS[0], m.hat, m.sk);
        rigMesh.scale.setScalar(SLOT_LAYOUT[slotIdx].scale);
        rigMesh.position.set(0, 0, 0);
        rigMesh.visible = !vaultOpen;
        slotAnchors[slotIdx].add(rigMesh);
        squadRigSlots[slotIdx] = { key, mesh: rigMesh, member: m, vfxTimer: 0 };
      } else {
        existing.member = m;
        existing.mesh.visible = !vaultOpen;
      }
      ringMat.color.setHex(m.ready ? 0x4ade80 : m.isHost ? 0xfbbf24 : 0x38bdf8);
      padGlyphs[slotIdx].visible = false;
      holoBeams[slotIdx].visible = false;
      footShadows[slotIdx].visible = !vaultOpen;
    }
  };

  const rebuildShowcase = (save: PlayerSaveData, pv?: { cat: ShopCategory; index: number } | null) => {
    clearShowcase();
    podiumGroup.visible = vaultOpen;
    squadPadsGroup.visible = !vaultOpen;
    trophyGroup.visible = !vaultOpen;

    for (let slotIdx = 1; slotIdx <= 2; slotIdx++) {
      const slot = squadRigSlots[slotIdx];
      if (slot) slot.mesh.visible = !vaultOpen;
      padGlyphs[slotIdx].visible = !vaultOpen && !slot;
      holoBeams[slotIdx].visible = !vaultOpen && !slot;
      footShadows[slotIdx].visible = !vaultOpen && Boolean(slot);
    }
    footShadows[0].visible = !vaultOpen;

    const cat = pv ? pv.cat : vaultOpen ? activeCat : 'sk';
    const skIdx = pv && pv.cat === 'sk' ? pv.index : save.sk;
    const hatIdx = pv && pv.cat === 'hat' ? pv.index : save.hat;
    const ktIdx = pv && pv.cat === 'kt' ? pv.index : save.kt;
    const wpIdx = pv && pv.cat === 'wp' ? pv.index : save.wp;
    previewTrailIdx = pv && pv.cat === 'tr' ? pv.index : save.tr;
    previewEmoteIdx = pv && pv.cat === 'em' ? pv.index : (save.em ?? 0);

    if (vaultOpen && cat === 'kt') {
      const kb = buildKart(KARTS[ktIdx]?.c ?? KARTS[0].c, ktIdx);
      const driver = buildBean(SKINS[skIdx] ?? SKINS[0], hatIdx, skIdx, { guardMaskShape: save.guardMaskShape });
      driver.scale.setScalar(0.62);
      driver.position.set(-0.03, 0.4, -0.1);
      const rig = driver.userData as Partial<BeanRig>;
      if (rig.lL && rig.lR && rig.aL && rig.aR) {
        rig.lL.rotation.x = rig.lR.rotation.x = -1.45;
        rig.aL.rotation.x = rig.aR.rotation.x = -1.15;
        if (rig.kL && rig.kR) rig.kL.rotation.x = rig.kR.rotation.x = 1.15;
        if (rig.eL && rig.eR) rig.eL.rotation.x = rig.eR.rotation.x = -0.35;
        rig.syncGlbRig?.();
      }
      kb.g.add(driver);
      kb.g.position.set(0, 0.84, 0);
      kb.g.scale.setScalar(1.36);
      kb.g.rotation.y = 0.36;
      scene.add(kb.g);
      pedestalKart = kb.g;
    } else if (vaultOpen && cat === 'wp') {
      const ws = WEAPON_SKINS[wpIdx] ?? WEAPON_SKINS[0];
      const wg = buildGun(0, ws, wpIdx);
      wg.scale.setScalar(3.65);
      wg.position.set(0, 1.48, 0);
      wg.rotation.y = 0.55;
      scene.add(wg);
      pedestalWeapon = wg;
    } else {
      hero = buildBean(SKINS[skIdx] ?? SKINS[0], hatIdx, skIdx, { guardMaskShape: save.guardMaskShape });
      hero.scale.setScalar(vaultOpen ? 1.72 : SLOT_LAYOUT[0].scale);
      hero.position.set(0, vaultOpen ? 0.82 : 0, 0);
      if (vaultOpen) {
        scene.add(hero);
      } else {
        slotAnchors[0].add(hero);
      }
    }
  };
  rebuildShowcase(callbacks.getSave());

  // Fixed camera FOV with clean framing for all 3 slots
  camera.fov = 44;
  camera.updateProjectionMatrix();
  const targetCamPos = new THREE.Vector3(0, 2.02, 8.95);
  const targetCamLook = new THREE.Vector3(0, 1.24, -0.5);
  const curLook = new THREE.Vector3(0, 1.24, -0.5);
  camera.position.copy(targetCamPos);
  camera.lookAt(curLook);

  const updateCameraTargets = () => {
    const aspect = camera.aspect || 1;
    const isPortrait = aspect < 1;
    if (vaultOpen) {
      if (isPortrait) {
        targetCamPos.set(0, 2.35, 7.6);
        targetCamLook.set(0, 1.25, 0);
      } else {
        targetCamPos.set(1.25, 2.25, 6.95);
        targetCamLook.set(1.25, 1.85, 0);
      }
    } else if (isPortrait) {
      targetCamPos.set(0, 2.65, 12.2 + (1 - aspect) * 6.5);
      targetCamLook.set(0, 1.25, -0.6);
    } else if (aspect >= 1.85) {
      targetCamPos.set(0, 1.98, 9.25);
      targetCamLook.set(0, 1.22, -0.5);
    } else {
      targetCamPos.set(0, 2.02, 8.95);
      targetCamLook.set(0, 1.24, -0.5);
    }
  };

  let lobbyEmoteIdx: number | null = null;
  let lobbyEmoteStartT = 0;
  let emoteVfxTimer = 0;
  let vaultEmoteKey: string | null = null;
  let lastLobbyTime = 0;

  const syncVaultEmoteAudio = (enable: boolean, emIdx: number) => {
    if (!enable) {
      if (vaultEmoteKey !== null) {
        vaultEmoteKey = null;
        if (lobbyEmoteIdx === null) sfx.stopEmoteTrack(0.12);
      }
      return;
    }
    const em = EMOTES[emIdx] ?? EMOTES[0];
    const key = `${emIdx}:${em.style}`;
    if (vaultEmoteKey !== key) {
      vaultEmoteKey = key;
      lobbyEmoteIdx = null;
      sfx.playEmoteTrack(em.style, em.audioUrl, {
        loop: true,
        volume: 0.72,
        durationSec: em.durationSec,
      });
    }
  };

  // Tap hero to open Emote Wheel (drag rotates horizontally)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let downValid = false;
  const domEl = ctx.renderer.domElement;
  const onHeroPointerDown = (e: PointerEvent) => {
    if (vaultOpen) {
      downValid = false;
      return;
    }
    downX = e.clientX;
    downY = e.clientY;
    downValid = true;
  };
  const onHeroPointerUp = (e: PointerEvent) => {
    if (!downValid || vaultOpen || !hero || !callbacks.onHeroTapped) return;
    downValid = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 9) return;
    const rect = domEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(hero, true);
    if (hits.length > 0) callbacks.onHeroTapped();
  };
  domEl.addEventListener('pointerdown', onHeroPointerDown, { passive: true });
  domEl.addEventListener('pointerup', onHeroPointerUp, { passive: true });

  // Dynamic helper to swap any slot (0..2) with a `.glb` chibi model
  const setLobbyCharacter = async (glbUrl: string, slotIndex: number): Promise<void> => {
    const safeIdx = clamp(Math.floor(slotIndex), 0, 2);
    let entry = customGlbCache.get(glbUrl);
    if (!entry) {
      const loaded = await loadGlbSkinTemplate(glbUrl);
      if (!loaded) return;
      entry = loaded;
      customGlbCache.set(glbUrl, loaded);
    }
    if (!entry) return;
    const inst = instantiateGlbRig(entry, 1.6);
    const wrapper = new THREE.Group();
    wrapper.add(inst.wrapper);
    wrapper.scale.setScalar(SLOT_LAYOUT[safeIdx].scale);
    wrapper.position.set(0, 0, 0);

    if (safeIdx === 0) {
      if (hero) hero.parent?.remove(hero);
      hero = wrapper;
      slotAnchors[0].add(wrapper);
      footShadows[0].visible = !vaultOpen;
    } else {
      const prev = squadRigSlots[safeIdx];
      if (prev) prev.mesh.parent?.remove(prev.mesh);
      slotAnchors[safeIdx].add(wrapper);
      squadRigSlots[safeIdx] = { key: `glb:${glbUrl}`, mesh: wrapper, vfxTimer: 0 };
      padGlyphs[safeIdx].visible = false;
      holoBeams[safeIdx].visible = false;
      footShadows[safeIdx].visible = !vaultOpen;
    }
  };

  return {
    setLobbyCharacter,
    setPlayerStats() {
      // Handled dynamically by React HUD via window.__heroArena hook
    },
    setSquadCount(count: number) {
      const safe = clamp(Math.floor(count), 1, 3);
      for (let i = 1; i <= 2; i++) {
        const occupied = i < safe || Boolean(squadRigSlots[i]?.member);
        padGlyphs[i].visible = !vaultOpen && !occupied;
        holoBeams[i].visible = !vaultOpen && !occupied;
      }
    },
    playEmote(index) {
      if (index === null || index < 0 || index >= EMOTES.length) {
        lobbyEmoteIdx = null;
        if (!vaultOpen || activeCat !== 'em') sfx.stopEmoteTrack(0.14);
        return;
      }
      const em = EMOTES[index];
      if (!em) return;
      lobbyEmoteIdx = index;
      lobbyEmoteStartT = lastLobbyTime;
      emoteVfxTimer = 0;
      input.lobbySpin = 0;
      input.lobbyInteractAt = performance.now();
      sfx.playEmoteTrack(em.style, em.audioUrl, {
        loop: Boolean(em.audioUrl),
        volume: 0.78,
        durationSec: em.durationSec,
      });
      particles.emit(0, vaultOpen ? 1.85 : 1.55, 0.42, em.c, 16, 4.5, 4.2, 0.72, 0.95);
    },
    setVaultOpen(open, preview) {
      const wasOpen = vaultOpen;
      vaultOpen = open;
      if (preview) activeCat = preview.cat;
      else if (!open) activeCat = 'sk';
      if (open) lobbyEmoteIdx = null;
      if (wasOpen !== open) {
        input.lobbyPitch = 0;
        input.lobbyMoveX = 0;
        input.lobbyMoveY = 0;
        input.lobbyZoom = 0;
        if (!open) input.lobbySpin = 0;
      }
      updateCameraTargets();
      rebuildShowcase(callbacks.getSave(), preview);
      if (open && activeCat === 'em') {
        syncVaultEmoteAudio(true, previewEmoteIdx);
      } else {
        syncVaultEmoteAudio(false, 0);
      }
    },
    onSaveChanged(save, preview) {
      if (preview) activeCat = preview.cat;
      rebuildShowcase(save, preview);
      if (vaultOpen && activeCat === 'em') {
        syncVaultEmoteAudio(true, previewEmoteIdx);
      }
    },
    setSquadMembers(members) {
      syncSquadRigs(members);
    },
    dispose() {
      domEl.removeEventListener('pointerdown', onHeroPointerDown);
      domEl.removeEventListener('pointerup', onHeroPointerUp);
      sfx.stopEmoteTrack(0.05);
      skylineTex.dispose();
      deckTex.dispose();
      beamTex.dispose();
      plusGlyphTex.dispose();
      emptyGlyphTex.dispose();
      customGlbCache.clear();
    },
    update(dt, t) {
      updateCameraTargets();

      if (Math.abs(input.padJoyX) > 0.005) {
        input.lobbySpin += input.padJoyX * dt * 2.8;
      }
      if (Math.abs(input.aimX) > 0.005) {
        input.lobbyMoveX = clamp(input.lobbyMoveX + input.aimX * dt * 2.0, -2.0, 2.0);
      }
      if (Math.abs(input.aimY) > 0.005) {
        input.lobbyZoom = clamp(input.lobbyZoom + input.aimY * dt * 2.2, -2.2, 2.2);
      }

      const panX = clamp(input.lobbyMoveX, -2.0, 2.0);
      const zoomOffset = clamp(input.lobbyZoom, -2.2, 2.2);
      targetCamPos.x += panX;
      targetCamPos.z = Math.max(4.4, targetCamPos.z + zoomOffset);
      targetCamLook.x += panX;

      const k = 1 - Math.exp(-10 * dt);
      camera.position.lerp(targetCamPos, k);
      curLook.lerp(targetCamLook, k);
      camera.lookAt(curLook);

      lastLobbyTime = t;
      if (vaultOpen && activeCat !== 'em' && lobbyEmoteIdx === null && performance.now() - input.lobbyInteractAt > 2500) {
        input.lobbySpin += dt * 0.48;
      }

      if (!vaultOpen && lobbyEmoteIdx !== null) {
        const curEm = EMOTES[lobbyEmoteIdx];
        if (curEm && !curEm.audioUrl) {
          const maxDur = curEm.durationSec ?? 3.0;
          if (t - lobbyEmoteStartT >= maxDur) {
            lobbyEmoteIdx = null;
            sfx.stopEmoteTrack(0.12);
            callbacks.onEmoteAutoStop?.();
          }
        }
      }

      if (hero) {
        const runningTrail = vaultOpen && activeCat === 'tr';
        const previewingEmote = vaultOpen && activeCat === 'em';
        const activeEmoteIdx = previewingEmote ? previewEmoteIdx : lobbyEmoteIdx;
        const performingEmote = activeEmoteIdx !== null && activeEmoteIdx >= 0 && activeEmoteIdx < EMOTES.length;
        const activeEm = performingEmote ? EMOTES[activeEmoteIdx!] : null;
        const tallMove =
          activeEm?.style === 'backflip' || activeEm?.style === 'balltricks' || activeEm?.style === 'sui';
        const baseScale = performingEmote
          ? tallMove
            ? vaultOpen ? 1.28 : 1.32
            : vaultOpen ? 1.44 : 1.46
          : vaultOpen
            ? 1.72
            : SLOT_LAYOUT[0].scale;
        const baseY = vaultOpen ? 0.82 : 0;
        hero.position.set(
          0,
          baseY + (vaultOpen && runningTrail ? Math.abs(Math.sin(t * 7)) * 0.06 : 0),
          0
        );
        hero.rotation.y = runningTrail
          ? 0.45 + Math.sin(t * 0.8) * 0.14 + input.lobbySpin
          : performingEmote
            ? (activeEm?.style === 'backflip' ? 0.42 : Math.sin(t * 1.1) * 0.14) +
              (performance.now() - input.lobbyInteractAt < 4000 ? input.lobbySpin * 0.65 : 0)
            : input.lobbySpin + (vaultOpen ? 0.32 : Math.sin(t * 0.85) * 0.1);
        hero.rotation.x = 0;

        if (performingEmote && activeEm && hero.userData?.aL) {
          const animTime = activeEm.audioUrl
            ? sfx.getEmoteTrackTime(Math.max(0, t - lobbyEmoteStartT))
            : Math.max(0, t - (previewingEmote ? 0 : lobbyEmoteStartT));
          poseCelebrationBean(hero, activeEm.style, animTime);
          hero.scale.setScalar(baseScale);

          emoteVfxTimer -= dt;
          if (emoteVfxTimer <= 0) {
            emoteVfxTimer = activeEm.audioUrl ? 0.38 : 0.62;
            const ang = Math.random() * Math.PI * 2;
            particles.emit(
              Math.cos(ang) * 0.9,
              1.1 + Math.random() * 0.9,
              0.42 + Math.sin(ang) * 0.5,
              activeEm.c,
              3,
              2.0,
              -1.4,
              0.75,
              0.65
            );
          }
        } else if (hero.userData?.aL) {
          animateBean(hero, runningTrail ? 1.0 : 0.07, false, runningTrail ? t * 1.15 : t);
          squashBean(hero, baseScale, runningTrail ? Math.cos(t * 7) * 5 : Math.cos(t * 2.1) * 1.2);
        }

        if (runningTrail && previewTrailIdx > 0) {
          trailEmitTimer -= dt;
          if (trailEmitTimer <= 0) {
            trailEmitTimer = 0.055;
            particles.emitTrail(
              -0.35 + (Math.random() - 0.5) * 0.4,
              1.35 + Math.random() * 0.6,
              -0.45,
              previewTrailIdx,
              1.2,
              1.2,
              1.05
            );
          }
        }
      }

      if (pedestalKart) {
        pedestalKart.rotation.y = 0.36 + input.lobbySpin;
        pedestalKart.position.y = 0.84 + Math.sin(t * 2.4) * 0.025;
      }
      if (pedestalWeapon) {
        pedestalWeapon.rotation.y = 0.55 + input.lobbySpin * 1.1;
        pedestalWeapon.position.y = 1.48 + Math.sin(t * 2.8) * 0.05;
      }

      // Animate Squad Rigs on side slots
      const nowMs = Date.now();
      for (let slotIdx = 1; slotIdx <= 2; slotIdx++) {
        const slot = squadRigSlots[slotIdx];
        if (!slot || vaultOpen || !slot.mesh.userData?.aL) continue;
        const cfg = SLOT_LAYOUT[slotIdx];
        const ae = slot.member?.activeEmote;
        const em = ae && ae.emoteIdx >= 0 && ae.emoteIdx < EMOTES.length ? EMOTES[ae.emoteIdx] : null;
        if (em && ae) {
          const animTime = Math.max(0, (nowMs - ae.startedAtMs) / 1000);
          slot.mesh.position.set(0, 0, 0);
          poseCelebrationBean(slot.mesh, em.style, animTime);
          slot.mesh.scale.setScalar(cfg.scale * 0.93);
        } else {
          slot.mesh.position.set(0, 0, 0);
          animateBean(slot.mesh, 0.08, false, t * 0.92 + slotIdx * 1.3, false);
          squashBean(slot.mesh, cfg.scale, Math.cos(t * 2.0 + slotIdx) * 1.0);
        }
      }

      // Pulse empty holographic slot markers subtly
      for (let slotIdx = 1; slotIdx <= 2; slotIdx++) {
        if (padGlyphs[slotIdx].visible) {
          (padGlyphs[slotIdx].material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(t * 2.8 + slotIdx) * 0.22;
        }
        if (holoBeams[slotIdx].visible) {
          (holoBeams[slotIdx].material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(t * 2.4 + slotIdx) * 0.05;
        }
      }

      if (!vaultOpen && squadMembersState.length > 0) {
        const selfM = squadMembersState.find((m) => m.slotIndex === 0);
        if (selfM) {
          (padRings[0].material as THREE.MeshBasicMaterial).color.setHex(selfM.ready ? 0x4ade80 : 0x38bdf8);
        }
      }

      // Gentle volumetric beam sway
      beamMeshes.forEach((bm, idx) => {
        bm.rotation.z = beamConfigs[idx].rz + Math.sin(t * 0.55 + idx * 1.4) * 0.04;
      });

      // Trophy shimmer rotation
      trophy.rotation.y = t * 0.55;
      trophy.position.y = 1.48 + Math.sin(t * 1.8) * 0.045;

      // Subtle rising bokeh motes
      for (let i = 0; i < moteCount; i++) {
        motePos[i * 3 + 1] += dt * (0.18 + (i % 3) * 0.08);
        if (motePos[i * 3 + 1] > 6.4) motePos[i * 3 + 1] = 0.5;
      }
      moteGeo.attributes.position.needsUpdate = true;
    },
  };
}
