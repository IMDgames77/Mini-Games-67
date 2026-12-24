#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'public', 'content-manifest.json');

if (!fs.existsSync(manifestPath)) {
  console.error('❌ Missing public/content-manifest.json');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const errors = [];
const warnings = [];
const validRarities = new Set(['common', 'rare', 'epic', 'legend', 'mythic']);
const validSockets = new Set(['none', 'back', 'head', 'hand']);

if (!raw.packId || typeof raw.packId !== 'string') errors.push('Missing packId');
if (!raw.packVersion || typeof raw.packVersion !== 'string') errors.push('Missing packVersion');

function checkAssetPath(entryId, field, value) {
  if (!value) return;
  if (typeof value !== 'string') {
    errors.push(`${entryId}.${field}: must be a string`);
    return;
  }
  if (/^(javascript|vbscript|file):/i.test(value) || value.includes('..') || value.includes('\\')) {
    errors.push(`${entryId}.${field}: unsafe path "${value}"`);
    return;
  }
  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('data:')) {
    return;
  }
  const cleanRel = value.replace(/^\/+/, '');
  const full = path.join(root, 'public', cleanRel);
  if (!fs.existsSync(full)) {
    errors.push(`${entryId}.${field}: missing file public/${cleanRel}`);
  } else {
    const size = fs.statSync(full).size;
    if (cleanRel.toLowerCase().endsWith('.glb') && size > 4 * 1024 * 1024) {
      warnings.push(`${entryId}.${field}: GLB exceeds 4 MB (${(size / (1024 * 1024)).toFixed(2)} MB)`);
    }
    if (cleanRel.toLowerCase().endsWith('.png') && size > 512 * 1024) {
      warnings.push(`${entryId}.${field}: PNG exceeds 512 KB — convert to WebP/AVIF for smaller APK`);
    }
  }
}

for (const group of ['skins', 'emotes', 'avatars', 'accessories', 'showcases']) {
  const list = raw[group];
  if (!Array.isArray(list)) {
    warnings.push(`Section "${group}" is not an array`);
    continue;
  }
  const seen = new Set();
  for (const item of list) {
    if (!item?.id || !item?.name) {
      errors.push(`${group}: entry missing id or name`);
      continue;
    }
    if (seen.has(item.id)) errors.push(`${group}: duplicate id "${item.id}"`);
    seen.add(item.id);
    if (item.rarity && !validRarities.has(item.rarity)) {
      errors.push(`${item.id}: invalid rarity "${item.rarity}"`);
    }
    if (group === 'accessories' && item.socket && !validSockets.has(item.socket)) {
      errors.push(`${item.id}: invalid socket "${item.socket}"`);
    }
    checkAssetPath(item.id, 'glbUrl', item.glbUrl);
    checkAssetPath(item.id, 'lodUrl', item.lodUrl);
    checkAssetPath(item.id, 'audioUrl', item.audioUrl);
    checkAssetPath(item.id, 'icon', item.icon);
    checkAssetPath(item.id, 'image2d', item.image2d);
  }
}

warnings.forEach((w) => console.warn(`⚠️  ${w}`));
if (errors.length > 0) {
  errors.forEach((e) => console.error(`❌ ${e}`));
  process.exit(1);
}

console.log(
  `✅ content-manifest.json valid (${raw.skins.length} skins, ${raw.emotes.length} emotes, ${raw.avatars.length} avatars, ${raw.accessories.length} accessories, ${raw.showcases.length} showcases)`
);
