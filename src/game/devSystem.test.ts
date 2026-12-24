import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'three/addons/libs/fflate.module.js';
import {
  checkDevUnlockCode,
  evaluateGlbAuditWarnings,
  isSafeAssetUrl,
  mergeContentManifests,
  validateContentManifest,
} from './contentManifest';
import {
  detectArchiveFormat,
  inspectAndUnpackContentArchive,
  sanitizeArchiveEntryPath,
} from './contentPack';

test('isSafeAssetUrl allows safe paths and blocks dangerous schemes or traversal', () => {
  assert.equal(isSafeAssetUrl('/assets/emotes/emote_captain.mp3'), true);
  assert.equal(isSafeAssetUrl('models/hero.glb'), true);
  assert.equal(isSafeAssetUrl('https://example.com/skin.glb'), true);
  assert.equal(isSafeAssetUrl('blob:http://localhost:3000/abc'), true);
  assert.equal(isSafeAssetUrl('data:image/webp;base64,UklGRh=='), true);

  assert.equal(isSafeAssetUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAssetUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeAssetUrl('file:///etc/passwd'), false);
  assert.equal(isSafeAssetUrl('../secret.glb'), false);
  assert.equal(isSafeAssetUrl('assets\\evil.glb'), false);
});

test('validateContentManifest validates schema and rejects unsafe URLs', () => {
  const good = validateContentManifest({
    manifestVersion: 1,
    packId: 'test-pack',
    packVersion: '1.2.0',
    engineCompat: '2.4.0',
    skins: [
      { id: 's1', name: 'بطل الاختبار', rarity: 'legend', glbUrl: 'models/hero.glb', scale: 1.1 },
    ],
    accessories: [{ id: 'a1', name: 'نفاثة', socket: 'back', rarity: 'epic' }],
  });
  assert.equal(good.valid, true);
  assert.equal(good.manifest?.skins.length, 1);
  assert.equal(good.manifest?.accessories[0].socket, 'back');

  const bad = validateContentManifest({
    packId: 'bad-pack',
    packVersion: '1.0.0',
    skins: [{ id: 'xss', name: 'Evil', rarity: 'common', glbUrl: 'javascript:evil()' }],
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 1);
});

test('mergeContentManifests overrides matching ids and appends new items', () => {
  const base = validateContentManifest({
    packId: 'base',
    packVersion: '1.0.0',
    skins: [
      { id: 's1', name: 'Old', rarity: 'common' },
      { id: 's2', name: 'Keep', rarity: 'rare' },
    ],
  }).manifest!;
  const override = validateContentManifest({
    packId: 'override',
    packVersion: '1.1.0',
    skins: [
      { id: 's1', name: 'New', rarity: 'mythic' },
      { id: 's3', name: 'Added', rarity: 'epic' },
    ],
  }).manifest!;
  const merged = mergeContentManifests(base, override);
  assert.equal(merged.packId, 'override');
  assert.equal(merged.skins.length, 3);
  assert.equal(merged.skins.find((s) => s.id === 's1')?.name, 'New');
});

test('evaluateGlbAuditWarnings flags heavy mobile assets accurately', () => {
  const clean = evaluateGlbAuditWarnings({
    bytes: 512 * 1024,
    triangles: 4500,
    maxTextureDim: 512,
    hasNormalMap: true,
    hasOrmMap: true,
  });
  assert.equal(clean.length, 0);

  const heavy = evaluateGlbAuditWarnings({
    bytes: 6 * 1024 * 1024,
    triangles: 55000,
    maxTextureDim: 2048,
    hasNormalMap: false,
    hasOrmMap: false,
  });
  assert.equal(heavy.length, 5);
});

test('sanitizeArchiveEntryPath blocks path traversal and absolute paths', () => {
  assert.equal(sanitizeArchiveEntryPath('models/skin.glb'), 'models/skin.glb');
  assert.equal(sanitizeArchiveEntryPath('./content-manifest.json'), 'content-manifest.json');
  assert.equal(sanitizeArchiveEntryPath('../evil.glb'), null);
  assert.equal(sanitizeArchiveEntryPath('models/../../secret.json'), null);
  assert.equal(sanitizeArchiveEntryPath('/etc/passwd'), null);
  assert.equal(sanitizeArchiveEntryPath('C:\\windows\\system32'), null);
  assert.equal(sanitizeArchiveEntryPath('models\\a.glb'), null);
});

test('detectArchiveFormat identifies ZIP, RAR4, RAR5, and unknown magic bytes', () => {
  assert.equal(detectArchiveFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'a.zip'), 'zip');
  assert.equal(detectArchiveFormat(new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00]), 'a.rar'), 'rar4');
  assert.equal(
    detectArchiveFormat(new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]), 'a.rar'),
    'rar5'
  );
  assert.equal(detectArchiveFormat(new Uint8Array([0x00, 0x01, 0x02, 0x03]), 'a.bin'), 'unknown');
});

test('inspectAndUnpackContentArchive unpacks valid ZIP, rejects missing manifest, and explains RAR fallback', () => {
  const validManifest = JSON.stringify({
    manifestVersion: 1,
    packId: 'demo-pack',
    packVersion: '1.0.0',
    engineCompat: '2.4.0',
    skins: [{ id: 'demo_skin', name: 'سكن تجريبي', rarity: 'legend' }],
  });
  const goodZip = zipSync({
    'content-manifest.json': strToU8(validManifest),
    'notes.txt': strToU8('ok'),
    '../escape.txt': strToU8('blocked'),
  });
  const okRes = inspectAndUnpackContentArchive(goodZip, 'demo.zip', '2.4.0');
  assert.equal(okRes.ok, true);
  assert.equal(okRes.manifest?.packId, 'demo-pack');
  assert.equal(okRes.files.has('../escape.txt'), false);

  const missingManifestZip = zipSync({ 'readme.txt': strToU8('no manifest') });
  const missRes = inspectAndUnpackContentArchive(missingManifestZip, 'bad.zip', '2.4.0');
  assert.equal(missRes.ok, false);

  const fakeRar = new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00, 0x01]);
  const rarRes = inspectAndUnpackContentArchive(fakeRar, 'pack.rar', '2.4.0');
  assert.equal(rarRes.ok, false);
  assert.equal(rarRes.format, 'rar5');
  assert.ok((rarRes.error ?? '').includes('.ZIP'));
});

test('checkDevUnlockCode accepts configured dev codes and rejects random input', () => {
  assert.equal(checkDevUnlockCode('HERO2025'), true);
  assert.equal(checkDevUnlockCode('hero2025'), true);
  assert.equal(checkDevUnlockCode('2025'), true);
  assert.equal(checkDevUnlockCode('wrong-code'), false);
});
