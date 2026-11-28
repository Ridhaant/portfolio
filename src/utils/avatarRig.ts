import * as THREE from 'three';

export interface AvatarJoints {
  root: THREE.Object3D;
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftEye: THREE.Object3D | null;
  rightEye: THREE.Object3D | null;
  eyelidTopL: THREE.Object3D | null;
  eyelidTopR: THREE.Object3D | null;
  leftShoulder: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  rightShoulder: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
  rightHand: THREE.Object3D | null;
  leftUpLeg: THREE.Object3D | null;
  leftLeg: THREE.Object3D | null;
  rightUpLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
}

export function extractAvatarJoints(sceneRoot: THREE.Object3D): AvatarJoints {
  const byName = (n: string) => sceneRoot.getObjectByName(n) ?? null;
  return {
    root: sceneRoot,
    hips: byName('Hips'),
    spine: byName('Spine'),
    chest: byName('Chest'),
    neck: byName('Neck'),
    head: byName('Head'),
    leftEye: byName('LeftEye'),
    rightEye: byName('RightEye'),
    eyelidTopL: byName('EyelidTopL'),
    eyelidTopR: byName('EyelidTopR'),
    leftShoulder: byName('LeftShoulder'),
    leftArm: byName('LeftArm'),
    leftForeArm: byName('LeftForeArm'),
    leftHand: byName('LeftHand'),
    rightShoulder: byName('RightShoulder'),
    rightArm: byName('RightArm'),
    rightForeArm: byName('RightForeArm'),
    rightHand: byName('RightHand'),
    leftUpLeg: byName('LeftUpLeg'),
    leftLeg: byName('LeftLeg'),
    rightUpLeg: byName('RightUpLeg'),
    rightLeg: byName('RightLeg'),
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.min(dt, 0.08)));
}

export function applyEyelidBlink(joints: AvatarJoints, timeSec: number): void {
  // Periodic calm natural blink (~every 4.1s, 170ms closure)
  const cycle = timeSec % 4.1;
  let closedFrac = 0;
  if (cycle > 3.92) {
    const u = (cycle - 3.92) / 0.18;
    closedFrac = Math.sin(u * Math.PI);
  }
  const pitch = THREE.MathUtils.lerp(-0.95, 0.08, closedFrac);
  if (joints.eyelidTopL) joints.eyelidTopL.rotation.x = pitch;
  if (joints.eyelidTopR) joints.eyelidTopR.rotation.x = pitch;
}
