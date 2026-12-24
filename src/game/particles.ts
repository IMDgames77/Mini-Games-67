import * as THREE from 'three';

const POOL_CAPACITY = 280;
const SPARK_CAPACITY = 135;
const SMOKE_CAPACITY = 90;
const RING_CAPACITY = 18;
const DECAL_CAPACITY = 24;

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
  isSphere: boolean;
}

export class ParticlePool {
  private mesh: THREE.InstancedMesh;
  private sparkMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  private px = new Float32Array(POOL_CAPACITY);
  private py = new Float32Array(POOL_CAPACITY);
  private pz = new Float32Array(POOL_CAPACITY);
  private vx = new Float32Array(POOL_CAPACITY);
  private vy = new Float32Array(POOL_CAPACITY);
  private vz = new Float32Array(POOL_CAPACITY);
  private life = new Float32Array(POOL_CAPACITY);
  private maxLife = new Float32Array(POOL_CAPACITY);
  private grav = new Float32Array(POOL_CAPACITY);
  private sizeScale = new Float32Array(POOL_CAPACITY);
  private cursor = 0;

  // Additive Spark Pool
  private spx = new Float32Array(SPARK_CAPACITY);
  private spy = new Float32Array(SPARK_CAPACITY);
  private spz = new Float32Array(SPARK_CAPACITY);
  private svx = new Float32Array(SPARK_CAPACITY);
  private svy = new Float32Array(SPARK_CAPACITY);
  private svz = new Float32Array(SPARK_CAPACITY);
  private slife = new Float32Array(SPARK_CAPACITY);
  private smaxLife = new Float32Array(SPARK_CAPACITY);
  private sgrav = new Float32Array(SPARK_CAPACITY);
  private sscale = new Float32Array(SPARK_CAPACITY);
  private sparkCursor = 0;

  // Soft Smoke & Dust Puff Pool (billowing clouds on tire drift, boot sprint, explosions)
  private smokeMesh: THREE.InstancedMesh;
  private smx = new Float32Array(SMOKE_CAPACITY);
  private smy = new Float32Array(SMOKE_CAPACITY);
  private smz = new Float32Array(SMOKE_CAPACITY);
  private smvx = new Float32Array(SMOKE_CAPACITY);
  private smvy = new Float32Array(SMOKE_CAPACITY);
  private smvz = new Float32Array(SMOKE_CAPACITY);
  private smlife = new Float32Array(SMOKE_CAPACITY);
  private smmaxLife = new Float32Array(SMOKE_CAPACITY);
  private smscale = new Float32Array(SMOKE_CAPACITY);
  private smokeCursor = 0;

  // Shockwaves & Expanding Fireballs
  private shockwaves: ShockwaveSlot[] = [];
  private shockCursor = 0;

  // Impact Bullet Decals
  private decals: Array<{ mesh: THREE.Mesh; life: number }> = [];
  private decalCursor = 0;
  private _nrmTarget = new THREE.Vector3();

  // Active counters so idle pools incur zero loop/upload cost
  private activeCount = 0;
  private activeSparkCount = 0;
  private activeSmokeCount = 0;
  private activeShockCount = 0;
  private activeDecalCount = 0;

  constructor(scene: THREE.Scene) {
    // Crisp faceted diamond confetti/debris shapes instead of blocky cubes
    const geo = new THREE.OctahedronGeometry(0.15, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.15,
      envMapIntensity: 0.35,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, POOL_CAPACITY);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.life[i] = 0;
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    // Crisp sleek tapered sparks (clean NormalBlending avoids ugly washed-out white glow blobs)
    const sGeo = new THREE.ConeGeometry(0.055, 0.44, 5);
    sGeo.rotateX(Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sGeo, sMat, SPARK_CAPACITY);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    for (let i = 0; i < SPARK_CAPACITY; i++) {
      this.slife[i] = 0;
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      this.sparkMesh.setColorAt(i, this.tmpColor.setHex(0xffb300));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    scene.add(this.sparkMesh);

    // Soft Smoke & Dust Puffs (expands softly as it rises and fades)
    const smGeo = new THREE.IcosahedronGeometry(0.24, 1);
    const smMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(smGeo, smMat, SMOKE_CAPACITY);
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;
    for (let i = 0; i < SMOKE_CAPACITY; i++) {
      this.smlife[i] = 0;
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
      this.smokeMesh.setColorAt(i, this.tmpColor.setHex(0xe2e8f0));
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;
    scene.add(this.smokeMesh);

    // Crisp Shockwave Rings + Clean stylized Fireball spheres (no blown-out white additive stacks)
    const ringGeo = new THREE.RingGeometry(0.68, 0.88, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const sphereGeo = new THREE.SphereGeometry(0.75, 16, 12);
    for (let i = 0; i < RING_CAPACITY; i++) {
      const isSphere = i >= RING_CAPACITY - 6;
      const rMat = new THREE.MeshBasicMaterial({
        color: isSphere ? 0xff6d00 : 0xffd54f,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rm = new THREE.Mesh(isSphere ? sphereGeo : ringGeo, rMat);
      rm.visible = false;
      rm.frustumCulled = false;
      scene.add(rm);
      this.shockwaves.push({
        mesh: rm,
        mat: rMat,
        life: 0,
        maxLife: 0.4,
        maxScale: 4,
        isSphere,
      });
    }

    // Bullet Hole Decals
    const dGeo = new THREE.CircleGeometry(0.08, 10);
    const dMat = new THREE.MeshBasicMaterial({
      color: 0x161412,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (let i = 0; i < DECAL_CAPACITY; i++) {
      const dm = new THREE.Mesh(dGeo, dMat);
      dm.visible = false;
      dm.frustumCulled = false;
      scene.add(dm);
      this.decals.push({ mesh: dm, life: 0 });
    }
  }

  emit(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 12,
    spread = 7,
    gravity = 15,
    duration = 0.72,
    scale = 1
  ): void {
    this.tmpColor.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % POOL_CAPACITY;
      if (this.life[idx] <= 0) this.activeCount++;
      this.px[idx] = x;
      this.py[idx] = y;
      this.pz[idx] = z;
      this.vx[idx] = (Math.random() - 0.5) * spread;
      this.vy[idx] = Math.random() * spread * 0.9;
      this.vz[idx] = (Math.random() - 0.5) * spread;
      this.life[idx] = duration;
      this.maxLife[idx] = duration;
      this.grav[idx] = gravity;
      this.sizeScale[idx] = scale;
      this.mesh.setColorAt(idx, this.tmpColor);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitSpark(
    x: number,
    y: number,
    z: number,
    vxBase: number,
    vyBase: number,
    vzBase: number,
    colorHex = 0xffab00,
    count = 10,
    spread = 6,
    gravity = 16,
    duration = 0.36,
    scale = 1
  ): void {
    this.tmpColor.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_CAPACITY;
      if (this.slife[idx] <= 0) this.activeSparkCount++;
      this.spx[idx] = x;
      this.spy[idx] = y;
      this.spz[idx] = z;
      this.svx[idx] = vxBase + (Math.random() - 0.5) * spread;
      this.svy[idx] = vyBase + Math.random() * spread * 0.85;
      this.svz[idx] = vzBase + (Math.random() - 0.5) * spread;
      this.slife[idx] = duration;
      this.smaxLife[idx] = duration;
      this.sgrav[idx] = gravity;
      this.sscale[idx] = scale;
      this.sparkMesh.setColorAt(idx, this.tmpColor);
    }
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  emitSmoke(
    x: number,
    y: number,
    z: number,
    colorHex = 0xe2e8f0,
    count = 2,
    spread = 1.6,
    rise = 1.4,
    duration = 0.62,
    scale = 1
  ): void {
    this.tmpColor.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.smokeCursor;
      this.smokeCursor = (this.smokeCursor + 1) % SMOKE_CAPACITY;
      if (this.smlife[idx] <= 0) this.activeSmokeCount++;
      this.smx[idx] = x + (Math.random() - 0.5) * 0.25;
      this.smy[idx] = y;
      this.smz[idx] = z + (Math.random() - 0.5) * 0.25;
      this.smvx[idx] = (Math.random() - 0.5) * spread;
      this.smvy[idx] = rise * (0.7 + Math.random() * 0.6);
      this.smvz[idx] = (Math.random() - 0.5) * spread;
      this.smlife[idx] = duration;
      this.smmaxLife[idx] = duration;
      this.smscale[idx] = scale;
      this.smokeMesh.setColorAt(idx, this.tmpColor);
    }
    if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;
  }

  spawnShockwave(
    x: number,
    y: number,
    z: number,
    colorHex = 0xffd54f,
    maxScale = 4.2,
    duration = 0.42
  ): void {
    const ringsCount = RING_CAPACITY - 6;
    const idx = this.shockCursor % ringsCount;
    this.shockCursor++;
    const slot = this.shockwaves[idx];
    if (slot.life <= 0) this.activeShockCount++;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(0.35);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.life = duration;
    slot.maxLife = duration;
    slot.maxScale = maxScale;
    slot.mesh.visible = true;
  }

  spawnFireball(
    x: number,
    y: number,
    z: number,
    colorHex = 0xff6d00,
    maxScale = 3.2,
    duration = 0.48
  ): void {
    const startIdx = RING_CAPACITY - 6;
    let slot = this.shockwaves[startIdx];
    for (let i = startIdx; i < RING_CAPACITY; i++) {
      if (this.shockwaves[i].life <= 0) {
        slot = this.shockwaves[i];
        break;
      }
    }
    if (slot.life <= 0) this.activeShockCount++;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(0.5);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.95;
    slot.life = duration;
    slot.maxLife = duration;
    slot.maxScale = maxScale;
    slot.mesh.visible = true;
  }

  spawnMuzzleFlash(x: number, y: number, z: number, colorHex = 0xffe082, size = 0.72): void {
    this.spawnFireball(x, y, z, colorHex, size, 0.085);
    this.emitSpark(x, y, z, 0, 0.5, 0, colorHex, 5, 4.5, 4, 0.14, 0.75);
  }

  emitTrail(
    x: number,
    y: number,
    z: number,
    trailIdx: number,
    velX = 0,
    velZ = 0,
    scale = 1
  ): void {
    if (!trailIdx || trailIdx <= 0) return;
    if (trailIdx === 1) {
      // Fire embers + orange sparks
      this.emit(x, y, z, 0xff5722, 1, 1.4, 3.5, 0.42, 0.95 * scale);
      this.emitSpark(x, y, z, -velX * 0.25, 0.7, -velZ * 0.25, 0xffab00, 1, 1.8, -1, 0.28, 0.75 * scale);
    } else if (trailIdx === 2) {
      // Frost Cyan shards + blue glow
      this.emit(x, y, z, 0x38bdf8, 1, 1.1, 2.2, 0.45, 0.9 * scale);
      this.emitSpark(x, y, z, -velX * 0.2, 0.4, -velZ * 0.2, 0xe0f7fa, 1, 1.6, 2, 0.3, 0.7 * scale);
    } else if (trailIdx === 3) {
      // Golden Champion shimmer
      this.emit(x, y, z, 0xffd700, 1, 1.3, 2.5, 0.48, 0.95 * scale);
      this.emitSpark(x, y, z, 0, 1.1, 0, 0xfff59d, 2, 2.1, 3, 0.28, 0.8 * scale);
    } else if (trailIdx === 4) {
      // Emerald Plasma mist
      this.emit(x, y, z, 0x10b981, 1, 1.35, 1.5, 0.5, 1.0 * scale);
      this.emitSpark(x, y, z, 0, 0.6, 0, 0x6ee7b7, 1, 1.9, 1, 0.32, 0.85 * scale);
    } else if (trailIdx === 5) {
      // Galaxy Nebula
      const gCol = Math.random() < 0.5 ? 0xa855f7 : 0xec4899;
      this.emit(x, y, z, gCol, 2, 1.6, 1.2, 0.52, 0.92 * scale);
      this.emitSpark(x, y, z, 0, 0.5, 0, 0xf0abfc, 1, 2.2, 0.5, 0.34, 0.8 * scale);
    } else if (trailIdx === 6) {
      // Lightning Cyan high-voltage streaks
      const lCol = Math.random() < 0.65 ? 0x00e5ff : 0xffffff;
      this.emitSpark(x, y, z, -velX * 0.3, 0.9, -velZ * 0.3, lCol, 2, 3.8, 0, 0.24, 0.95 * scale);
      this.emit(x, y, z, 0x0284c7, 1, 1.2, 1.8, 0.32, 0.75 * scale);
    } else if (trailIdx === 7) {
      // Mythic Rainbow Prism
      const hue = ((performance.now() * 0.0018) % 1 + 1) % 1;
      const rCol = this.tmpColor.setHSL(hue, 0.95, 0.58).getHex();
      const sCol = this.tmpColor.setHSL((hue + 0.18) % 1, 1.0, 0.68).getHex();
      this.emit(x, y, z, rCol, 2, 1.5, 2.0, 0.52, 0.95 * scale);
      this.emitSpark(x, y, z, -velX * 0.22, 0.75, -velZ * 0.22, sCol, 2, 2.4, 1.5, 0.32, 0.88 * scale);
    } else if (trailIdx === 8) {
      // Rose Hearts flutter upward
      const hCol = Math.random() < 0.6 ? 0xf43f5e : 0xfda4af;
      this.emit(x, y + 0.1, z, hCol, 2, 1.2, 2.6, 0.56, 1.02 * scale);
      this.emitSpark(x, y, z, (Math.random() - 0.5) * 0.9, 1.4, (Math.random() - 0.5) * 0.9, 0xfff1f2, 1, 1.3, 1.2, 0.36, 0.85 * scale);
    } else if (trailIdx === 9) {
      // Cyber Neon Rings
      this.emitSpark(x, y, z, -velX * 0.15, 0.3, -velZ * 0.15, 0x38bdf8, 2, 1.6, 0, 0.34, 0.9 * scale);
      if (Math.random() < 0.32) {
        this.spawnShockwave(x, y, z, Math.random() < 0.5 ? 0x38bdf8 : 0x818cf8, 1.45 * scale, 0.34);
      }
    } else if (trailIdx === 10) {
      // Sakura Blossom Petals drifting gently
      const pCol = Math.random() < 0.72 ? 0xf9a8d4 : 0xfde68a;
      this.emit(x, y + 0.15, z, pCol, 2, 1.9, 1.0, 0.66, 0.92 * scale);
      this.emitSpark(x, y, z, (Math.random() - 0.5) * 1.4, -0.4, (Math.random() - 0.5) * 1.4, 0xfce7f3, 1, 1.2, -1.2, 0.45, 0.72 * scale);
    } else if (trailIdx === 11) {
      // Neon Toxic Lime drops & mist
      const tCol = Math.random() < 0.55 ? 0x84cc16 : 0x22c55e;
      this.emit(x, y, z, tCol, 2, 1.4, 2.2, 0.46, 0.98 * scale);
      this.emitSpark(x, y, z, -velX * 0.18, 0.9, -velZ * 0.18, 0xd9f99d, 1, 1.9, -2.2, 0.36, 0.8 * scale);
    } else if (trailIdx === 12) {
      // Royal Diamond crisp glints
      const dCol = Math.random() < 0.5 ? 0x67e8f9 : 0xfef08a;
      this.emitSpark(x, y, z, -velX * 0.25, 1.2, -velZ * 0.25, dCol, 3, 2.6, 0.6, 0.38, 1.05 * scale);
      if (Math.random() < 0.24) {
        this.spawnShockwave(x, y, z, 0xfef08a, 1.25 * scale, 0.28);
      }
    } else {
      // Mythic Energy Bubbles rising & shimmering
      const bCol = Math.random() < 0.5 ? 0xc084fc : 0x38bdf8;
      this.emit(x, y, z, bCol, 2, 1.35, 2.8, 0.62, 1.1 * scale);
      if (Math.random() < 0.26) {
        this.spawnShockwave(x, y, z, 0xc084fc, 1.3 * scale, 0.32);
      }
    }
  }

  spawnImpactBurst(
    x: number,
    y: number,
    z: number,
    nx = 0,
    ny = 1,
    nz = 0,
    colorHex = 0xffab40,
    isCrit = false
  ): void {
    this.emitSpark(x, y, z, nx * 5.2, ny * 5.2 + 1.2, nz * 5.2, colorHex, isCrit ? 14 : 8, 5.5, 16, 0.28, isCrit ? 1.25 : 0.9);
    if (isCrit) {
      this.spawnFireball(x, y, z, colorHex, 1.35, 0.18);
    }
  }

  spawnDecal(
    x: number,
    y: number,
    z: number,
    nx = 0,
    ny = 1,
    nz = 0,
    scale = 1
  ): void {
    const d = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % DECAL_CAPACITY;
    if (d.life <= 0) this.activeDecalCount++;
    d.mesh.position.set(x + nx * 0.025, y + ny * 0.025, z + nz * 0.025);
    this._nrmTarget.set(x + nx * 2, y + ny * 2, z + nz * 2);
    d.mesh.lookAt(this._nrmTarget);
    d.mesh.scale.setScalar(scale * (0.85 + Math.random() * 0.35));
    d.life = 9.0;
    d.mesh.visible = true;
  }

  update(dt: number): void {
    if (this.activeCount > 0) {
      let anyActive = false;
      for (let i = 0; i < POOL_CAPACITY; i++) {
        if (this.life[i] <= 0) continue;
        anyActive = true;
        this.life[i] -= dt;
        if (this.life[i] <= 0) {
          this.life[i] = 0;
          this.activeCount = Math.max(0, this.activeCount - 1);
          this.dummy.scale.setScalar(0);
          this.dummy.position.set(0, -100, 0);
          this.dummy.updateMatrix();
          this.mesh.setMatrixAt(i, this.dummy.matrix);
        } else {
          this.vy[i] -= this.grav[i] * dt;
          this.px[i] += this.vx[i] * dt;
          this.py[i] += this.vy[i] * dt;
          this.pz[i] += this.vz[i] * dt;
          const t = Math.max(0, this.life[i] / this.maxLife[i]);
          this.dummy.position.set(this.px[i], this.py[i], this.pz[i]);
          this.dummy.rotation.set(t * 5.2 + i, t * 4.1 + i * 0.7, t * 3.0);
          this.dummy.scale.set(
            t * this.sizeScale[i] * 1.15,
            t * this.sizeScale[i] * 0.65,
            t * this.sizeScale[i]
          );
          this.dummy.updateMatrix();
          this.mesh.setMatrixAt(i, this.dummy.matrix);
        }
      }
      if (anyActive) {
        this.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.activeSparkCount > 0) {
      let anySpark = false;
      for (let i = 0; i < SPARK_CAPACITY; i++) {
        if (this.slife[i] <= 0) continue;
        anySpark = true;
        this.slife[i] -= dt;
        if (this.slife[i] <= 0) {
          this.slife[i] = 0;
          this.activeSparkCount = Math.max(0, this.activeSparkCount - 1);
          this.dummy.scale.setScalar(0);
          this.dummy.position.set(0, -100, 0);
          this.dummy.updateMatrix();
          this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
        } else {
          this.svy[i] -= this.sgrav[i] * dt;
          this.spx[i] += this.svx[i] * dt;
          this.spy[i] += this.svy[i] * dt;
          this.spz[i] += this.svz[i] * dt;
          const t = Math.max(0, this.slife[i] / this.smaxLife[i]);
          this.dummy.position.set(this.spx[i], this.spy[i], this.spz[i]);
          this.dummy.rotation.set(this.svy[i] * 0.08, Math.atan2(this.svx[i], this.svz[i]), 0);
          this.dummy.scale.set(t * this.sscale[i], t * this.sscale[i], Math.max(0.45, t * 1.4) * this.sscale[i]);
          this.dummy.updateMatrix();
          this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
        }
      }
      if (anySpark) {
        this.sparkMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.activeSmokeCount > 0) {
      let anySmoke = false;
      for (let i = 0; i < SMOKE_CAPACITY; i++) {
        if (this.smlife[i] <= 0) continue;
        anySmoke = true;
        this.smlife[i] -= dt;
        if (this.smlife[i] <= 0) {
          this.smlife[i] = 0;
          this.activeSmokeCount = Math.max(0, this.activeSmokeCount - 1);
          this.dummy.scale.setScalar(0);
          this.dummy.position.set(0, -100, 0);
          this.dummy.updateMatrix();
          this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
        } else {
          this.smvx[i] *= 0.96;
          this.smvz[i] *= 0.96;
          this.smx[i] += this.smvx[i] * dt;
          this.smy[i] += this.smvy[i] * dt;
          this.smz[i] += this.smvz[i] * dt;
          const remain = Math.max(0, this.smlife[i] / this.smmaxLife[i]);
          const puffScale = (0.55 + (1 - remain) * 1.35) * Math.min(1, remain * 3.2) * this.smscale[i];
          this.dummy.position.set(this.smx[i], this.smy[i], this.smz[i]);
          this.dummy.rotation.set(i * 0.3, remain * 1.4, i * 0.2);
          this.dummy.scale.setScalar(puffScale);
          this.dummy.updateMatrix();
          this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
        }
      }
      if (anySmoke) {
        this.smokeMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.activeShockCount > 0) {
      for (let i = 0; i < this.shockwaves.length; i++) {
        const s = this.shockwaves[i];
        if (s.life > 0) {
          s.life -= dt;
          if (s.life <= 0) {
            s.life = 0;
            this.activeShockCount = Math.max(0, this.activeShockCount - 1);
            s.mesh.visible = false;
          } else {
            const p = 1 - s.life / s.maxLife;
            s.mesh.scale.setScalar(0.35 + p * s.maxScale);
            s.mat.opacity = (1 - p) * (s.isSphere ? 0.88 : 0.9);
          }
        }
      }
    }

    if (this.activeDecalCount > 0) {
      for (let i = 0; i < this.decals.length; i++) {
        const d = this.decals[i];
        if (d.life > 0) {
          d.life -= dt;
          if (d.life <= 0) {
            d.life = 0;
            this.activeDecalCount = Math.max(0, this.activeDecalCount - 1);
            d.mesh.visible = false;
          }
        }
      }
    }
  }
}

interface TracerSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export class TracerPool {
  private slots: TracerSlot[] = [];
  private cursor = 0;
  private _mid = new THREE.Vector3();

  constructor(scene: THREE.Scene, count = 26) {
    const geo = new THREE.CylinderGeometry(0.022, 0.036, 1, 6);
    geo.rotateX(Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe082,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.slots.push({ mesh, mat, life: 0, maxLife: 0.09 });
    }
  }

  spawn(a: THREE.Vector3, b: THREE.Vector3, colorHex: number, duration = 0.09): void {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % this.slots.length;
    const dist = a.distanceTo(b);
    if (dist < 0.05) return;
    this._mid.lerpVectors(a, b, 0.5);
    slot.mesh.position.copy(this._mid);
    slot.mesh.lookAt(b);
    slot.mesh.scale.set(1, 1, dist);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.95;
    slot.life = duration;
    slot.maxLife = duration;
    slot.mesh.visible = true;
  }

  update(dt: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.life > 0) {
        s.life -= dt;
        if (s.life <= 0) {
          s.life = 0;
          s.mesh.visible = false;
        } else {
          s.mat.opacity = Math.max(0, s.life / s.maxLife) * 0.95;
        }
      }
    }
  }
}

