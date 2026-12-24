#!/usr/bin/env node
/**
 * GLB Optimization Helper for Hero Arena 3D
 * Usage: node scripts/optimize-glb.mjs input.glb output.glb
 * Wraps @gltf-transform/cli via npx when installed, or reports optimization checklist.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [, , inputArg, outputArg] = process.argv;
if (!inputArg) {
  console.log('Usage: node scripts/optimize-glb.mjs <input.glb> [output.glb]');
  console.log('Pipeline: quantize + meshopt + resize textures (max 1024px) -> smaller Android APK & 60 FPS');
  process.exit(0);
}

const inputPath = path.resolve(inputArg);
const outputPath = path.resolve(
  outputArg || inputPath.replace(/\.glb$/i, '.opt.glb')
);

if (!fs.existsSync(inputPath)) {
  console.error(`❌ File not found: ${inputPath}`);
  process.exit(1);
}

const beforeBytes = fs.statSync(inputPath).size;
try {
  execFileSync(
    'npx',
    ['--yes', '@gltf-transform/cli', 'optimize', inputPath, outputPath, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024'],
    { stdio: 'inherit' }
  );
  const afterBytes = fs.statSync(outputPath).size;
  const pct = (((beforeBytes - afterBytes) / Math.max(1, beforeBytes)) * 100).toFixed(1);
  console.log(`✅ Optimized: ${(beforeBytes / 1024).toFixed(1)} KB -> ${(afterBytes / 1024).toFixed(1)} KB (-${pct}%)`);
} catch (err) {
  console.error('❌ Optimization failed. Ensure @gltf-transform/cli is available.', err instanceof Error ? err.message : '');
  process.exit(1);
}
