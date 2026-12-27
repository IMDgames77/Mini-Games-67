import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeRetargetedArmQuat,
  computeRetargetedForearmQuat,
  resolveGlbBoneSlot,
  shouldStripStandTriangle,
} from './glbRigAdapter';

test('resolveGlbBoneSlot maps Mixamo bones accurately onto BeanRig anatomical sides', () => {
  assert.equal(resolveGlbBoneSlot('mixamorig:Hips'), 'hips');
  assert.equal(resolveGlbBoneSlot('mixamorig:Spine'), 'spine');
  assert.equal(resolveGlbBoneSlot('mixamorig:Spine2'), 'chest');
  assert.equal(resolveGlbBoneSlot('mixamorig:Head'), 'head');
  // Anatomical Right is -X (BeanRig aL/lL)
  assert.equal(resolveGlbBoneSlot('mixamorig:RightArm'), 'armNegX');
  assert.equal(resolveGlbBoneSlot('mixamorig:RightForeArm'), 'forearmNegX');
  assert.equal(resolveGlbBoneSlot('mixamorig:RightUpLeg'), 'thighNegX');
  assert.equal(resolveGlbBoneSlot('mixamorig:RightLeg'), 'shinNegX');
  // Anatomical Left is +X (BeanRig aR/lR)
  assert.equal(resolveGlbBoneSlot('mixamorig:LeftArm'), 'armPosX');
  assert.equal(resolveGlbBoneSlot('mixamorig:LeftForeArm'), 'forearmPosX');
  assert.equal(resolveGlbBoneSlot('mixamorig:LeftUpLeg'), 'thighPosX');
  assert.equal(resolveGlbBoneSlot('mixamorig:LeftLeg'), 'shinPosX');
  // Three.js GLTFLoader sanitizes colons out of bone names (mixamorig:LeftArm -> mixamorigLeftArm)
  assert.equal(resolveGlbBoneSlot('mixamorigHips'), 'hips');
  assert.equal(resolveGlbBoneSlot('mixamorigSpine2'), 'chest');
  assert.equal(resolveGlbBoneSlot('mixamorigHead'), 'head');
  assert.equal(resolveGlbBoneSlot('mixamorigRightArm'), 'armNegX');
  assert.equal(resolveGlbBoneSlot('mixamorigRightForeArm'), 'forearmNegX');
  assert.equal(resolveGlbBoneSlot('mixamorigLeftArm'), 'armPosX');
  assert.equal(resolveGlbBoneSlot('mixamorigLeftForeArm'), 'forearmPosX');
  assert.equal(resolveGlbBoneSlot('mixamorigRightUpLeg'), 'thighNegX');
  assert.equal(resolveGlbBoneSlot('mixamorigLeftLeg'), 'shinPosX');
});

test('resolveGlbBoneSlot maps SoccerBoy humanoid bones accurately', () => {
  assert.equal(resolveGlbBoneSlot('Root'), 'root');
  assert.equal(resolveGlbBoneSlot('Chest'), 'chest');
  assert.equal(resolveGlbBoneSlot('RightUpperArm'), 'armNegX');
  assert.equal(resolveGlbBoneSlot('RightLowerArm'), 'forearmNegX');
  assert.equal(resolveGlbBoneSlot('LeftUpperArm'), 'armPosX');
  assert.equal(resolveGlbBoneSlot('LeftLowerArm'), 'forearmPosX');
  assert.equal(resolveGlbBoneSlot('RightThigh'), 'thighNegX');
  assert.equal(resolveGlbBoneSlot('RightShin'), 'shinNegX');
  assert.equal(resolveGlbBoneSlot('LeftThigh'), 'thighPosX');
  assert.equal(resolveGlbBoneSlot('LeftShin'), 'shinPosX');
  assert.equal(resolveGlbBoneSlot('RightLowerLeg'), 'shinNegX');
  assert.equal(resolveGlbBoneSlot('LeftLowerLeg'), 'shinPosX');
  assert.equal(resolveGlbBoneSlot('UnknownBone'), null);
});

test('shouldStripStandTriangle removes baked stand vertices below y=0 or bound to Root', () => {
  assert.equal(shouldStripStandTriangle([0.02, 0.05, 0.08], [0, 0, 0]), false);
  assert.equal(shouldStripStandTriangle([-0.01, 0.02, 0.02], [0, 0, 0]), true);
  assert.equal(shouldStripStandTriangle([0.01, 0.02, 0.02], [0.85, 0.1, 0]), true);
  assert.equal(shouldStripStandTriangle([0.01, 0.02, 0.02], [0.2, 0.1, 0]), false);
});

test('computeRetargetedArmQuat maps T-pose +X arm cleanly down, forward, and upward', () => {
  const basePosX = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, -1, 0)
  );
  const out = new THREE.Quaternion();

  // Idle (identity proxy) -> bone points straight down (-Y)
  computeRetargetedArmQuat(new THREE.Quaternion(), basePosX, out);
  const vDown = new THREE.Vector3(1, 0, 0).applyQuaternion(out);
  assert.ok(Math.abs(vDown.x) < 1e-4 && Math.abs(vDown.y + 1) < 1e-4 && Math.abs(vDown.z) < 1e-4);

  // Raise arm forward (RotX(-PI/2) proxy) -> bone points forward (+Z)
  const fwdProxy = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  computeRetargetedArmQuat(fwdProxy, basePosX, out);
  const vFwd = new THREE.Vector3(1, 0, 0).applyQuaternion(out);
  assert.ok(Math.abs(vFwd.x) < 1e-4 && Math.abs(vFwd.y) < 1e-4 && Math.abs(vFwd.z - 1) < 1e-4);

  // Raise arm upward (RotX(-PI) proxy) -> bone points up (+Y)
  const upProxy = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI, 0, 0));
  computeRetargetedArmQuat(upProxy, basePosX, out);
  const vUp = new THREE.Vector3(1, 0, 0).applyQuaternion(out);
  assert.ok(Math.abs(vUp.x) < 1e-4 && Math.abs(vUp.y - 1) < 1e-4 && Math.abs(vUp.z) < 1e-4);
});

test('computeRetargetedForearmQuat bends T-pose forearm forward cleanly inside rotated upper arm', () => {
  const baseNegX = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, -1, 0)
  );
  const baseNegXInv = baseNegX.clone().invert();
  const elbowBend = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const out = new THREE.Quaternion();
  computeRetargetedForearmQuat(elbowBend, baseNegX, baseNegXInv, out);

  // Combined world direction of forearm child (-X rotated by arm * forearm)
  const armIdle = computeRetargetedArmQuat(new THREE.Quaternion(), baseNegX, new THREE.Quaternion());
  const worldForearm = armIdle.multiply(out);
  const dir = new THREE.Vector3(-1, 0, 0).applyQuaternion(worldForearm);
  assert.ok(Math.abs(dir.x) < 1e-4 && Math.abs(dir.y) < 1e-4 && Math.abs(dir.z - 1) < 1e-4);
});
