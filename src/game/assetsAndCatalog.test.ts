import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeHatHeadFit,
  GLB_HAT_URLS,
  HAT_GLB_PRESETS,
} from './glbHatAdapter';
import { getWeaponEffectStyle, WEAPON_PACK_MODELS } from './glbWeaponAdapter';
import {
  buildRaceLayoutFromBounds,
  classifyMapMeshName,
  extractCenterlineFromRibbon,
  isZeroAlphaMaterialMeta,
  stepRacerProgress,
} from './raceMapLoader';
import {
  importCatalogOverridesJson,
  parseHexColor,
  resetAllCatalogOverrides,
  resolveItemDisplayName,
  resolveItemEffectivePricing,
  sanitizeOverride,
  setCatalogOverride,
} from './catalogOverrides';

test('computeHatHeadFit seats normal caps on top and wraps fullMask around head center', () => {
  const capFit = computeHatHeadFit({
    modelSize: { x: 2, y: 1, z: 2 },
    headRadius: 0.34,
    headCenterY: 0,
    headCenterZ: 0,
    preset: HAT_GLB_PRESETS[GLB_HAT_URLS.baseballCap],
  });
  assert.equal(capFit.fitMode, 'cap');
  assert.ok(capFit.position.y > 0.15, 'cap should sit above head center');

  const maskFit = computeHatHeadFit({
    modelSize: { x: 1.76, y: 1.95, z: 1.64 },
    headRadius: 0.34,
    headCenterY: 0,
    headCenterZ: 0,
    preset: HAT_GLB_PRESETS[GLB_HAT_URLS.robloxDoge],
  });
  assert.equal(maskFit.fitMode, 'fullMask');
  assert.ok(Math.abs(maskFit.position.y) < 0.08, 'fullMask should wrap around head center');
  assert.ok(maskFit.scale > 0.45, 'fullMask should scale large enough to cover the whole head');

  const scaled = computeHatHeadFit({
    modelSize: { x: 1.76, y: 1.95, z: 1.64 },
    headRadius: 0.34,
    headCenterY: 0,
    headCenterZ: 0,
    preset: HAT_GLB_PRESETS[GLB_HAT_URLS.robloxDoge],
    override: { hatScale: 1.25, hatOffsetY: 0.05 },
  });
  assert.ok(Math.abs(scaled.scale - maskFit.scale * 1.25) < 1e-6);
  assert.ok(Math.abs(scaled.position.y - (maskFit.position.y + 0.05)) < 1e-6);
});

test('glbWeaponAdapter exposes all 29 pack weapons and distinct effect styles', () => {
  assert.equal(WEAPON_PACK_MODELS.length, 29);
  assert.ok(WEAPON_PACK_MODELS.some((m) => m.name === 'AK47'));
  assert.ok(WEAPON_PACK_MODELS.some((m) => m.name === 'L115_Awp'));
  const neon = getWeaponEffectStyle('neon', 0x00ffff);
  const ice = getWeaponEffectStyle('ice', 0x38bdf8);
  const gold = getWeaponEffectStyle('gold', 0xffd54f);
  const none = getWeaponEffectStyle('none', 0xffffff);
  assert.ok(neon.emissiveIntensity > gold.emissiveIntensity);
  assert.ok(gold.metalnessBoost > 0.9);
  assert.equal(ice.auraColor, 0x38bdf8);
  assert.equal(none.auraColor, null);
});

test('raceMapLoader classifies nodes, isolates zero-alpha materials, and builds track layout', () => {
  assert.equal(isZeroAlphaMaterialMeta({ name: 'road_hd_001__6', opacity: 1.0 }), true);
  assert.equal(isZeroAlphaMaterialMeta({ name: 'hd_04_1', opacity: 1.0 }), true);
  assert.equal(isZeroAlphaMaterialMeta({ name: 'any_mat', transparent: true, opacity: 0.0 }), true);
  assert.equal(isZeroAlphaMaterialMeta({ name: 'road_surface', opacity: 1.0 }), false);

  assert.equal(classifyMapMeshName('mini_map_road_MiniMap_0', {}), 'miniMap');
  assert.equal(classifyMapMeshName('hd_sky_sky_hd_0', {}), 'sky');
  assert.equal(classifyMapMeshName('tiaotai_pz__0', {}), 'ramp');
  assert.equal(classifyMapMeshName('daoju_02_1', {}), 'pickupTrigger');
  assert.equal(classifyMapMeshName('daoju_02', {}), 'pickupVisual');
  assert.equal(classifyMapMeshName('barrier_item_ht_fc_ht_08_1_0', {}, true), 'ignoreOutlier');
  assert.equal(classifyMapMeshName('hd_04_4_hd_04_1_0', { name: 'hd_04_1' }), 'zeroAlpha');
  assert.equal(classifyMapMeshName('road_hd_001', {}), 'track');

  const box = new THREE.Box3(new THREE.Vector3(-50, 0, -80), new THREE.Vector3(50, 4, 80));
  const layout = buildRaceLayoutFromBounds(box, 4, 8);
  assert.equal(layout.waypoints.length, 8);
  assert.equal(layout.spawnPoints.length, 4);
  const step1 = stepRacerProgress({ checkpoint: 0, lap: 0 }, layout.waypoints[0], layout.waypoints);
  assert.equal(step1.state.checkpoint, 1);
  assert.equal(step1.lapCompleted, false);
  const stepLap = stepRacerProgress({ checkpoint: 7, lap: 0 }, layout.waypoints[7], layout.waypoints);
  assert.equal(stepLap.state.checkpoint, 0);
  assert.equal(stepLap.state.lap, 1);
  assert.equal(stepLap.lapCompleted, true);
});

test('catalogOverrides sanitizes untrusted values, resolves pricing, and imports JSON safely', () => {
  resetAllCatalogOverrides();
  const clean = sanitizeOverride({
    name: '  القبعة الأسطورية  ',
    price: -50,
    currency: 'gems',
    obtainMethod: 'event',
    customGlbUrl: 'javascript:alert(1)',
    weaponColorHex: '#00FFAA',
    hatScale: 99,
  });
  assert.ok(clean);
  assert.equal(clean.name, 'القبعة الأسطورية');
  assert.equal(clean.price, 0);
  assert.equal(clean.customGlbUrl, undefined);
  assert.equal(clean.weaponColorHex, '#00ffaa');
  assert.equal(clean.hatScale, 3.5);
  assert.equal(parseHexColor('#ff0088', 0), 0xff0088);
  assert.equal(parseHexColor('bad', 0x123456), 0x123456);

  setCatalogOverride('hat', 16, { name: 'ماسك دوج المعدل', currency: 'coins', price: 777, obtainMethod: 'shop' });
  assert.equal(resolveItemDisplayName('hat', 16, 'fallback'), 'ماسك دوج المعدل');
  assert.deepEqual(resolveItemEffectivePricing('hat', 16, 100, 10), {
    currency: 'coins',
    price: 777,
    obtainMethod: 'shop',
  });

  const badImport = importCatalogOverridesJson('not json');
  assert.equal(badImport.ok, false);
  const okImport = importCatalogOverridesJson(
    JSON.stringify({ version: 1, items: { 'sk:28': { name: 'شتوية' }, 'bad:1': { name: 'x' } } })
  );
  assert.equal(okImport.ok, true);
  assert.equal(okImport.count, 1);
  assert.equal(resolveItemDisplayName('sk', 28, 'fallback'), 'شتوية');
  resetAllCatalogOverrides();
});

test('catCap faces forward (+Z) via PI/2 yaw and extractCenterlineFromRibbon recovers closed loop', () => {
  const catPreset = HAT_GLB_PRESETS[GLB_HAT_URLS.catCap];
  assert.ok(catPreset, 'catCap preset must exist');
  assert.ok(Math.abs((catPreset.rotY ?? 0) - Math.PI / 2) < 1e-6, 'catCap brim must be rotated +PI/2 toward +Z');

  // Build a clean closed circular road ribbon (outer r=30, inner r=18 -> centerline r=24, hw=6)
  const N = 24;
  const vertsXZ: Array<{ x: number; z: number }> = [];
  const indices: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    vertsXZ.push({ x: Math.cos(a) * 30, z: Math.sin(a) * 30 });
    vertsXZ.push({ x: Math.cos(a) * 18, z: Math.sin(a) * 18 });
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const o0 = i * 2;
    const i0 = i * 2 + 1;
    const o1 = j * 2;
    const i1 = j * 2 + 1;
    indices.push(o0, i0, o1, i0, i1, o1);
  }
  const res = extractCenterlineFromRibbon(vertsXZ, indices, 32);
  assert.ok(res, 'extractCenterlineFromRibbon should recover the circular loop');
  assert.equal(res.points.length, 32);
  assert.equal(res.halfWidths.length, 32);
  const radii = res.points.map((p) => Math.hypot(p.x, p.z));
  const avgR = radii.reduce((s, r) => s + r, 0) / radii.length;
  const avgHW = res.halfWidths.reduce((s, w) => s + w, 0) / res.halfWidths.length;
  assert.ok(Math.abs(avgR - 24) < 1.2, `expected avg radius ~24, got ${avgR.toFixed(2)}`);
  assert.ok(Math.abs(avgHW - 6) < 0.8, `expected avg halfWidth ~6, got ${avgHW.toFixed(2)}`);
});

