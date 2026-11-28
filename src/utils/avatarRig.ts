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
  browL: THREE.Object3D | null;
  browR: THREE.Object3D | null;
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
  leftFoot: THREE.Object3D | null;
  rightUpLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  rightFoot: THREE.Object3D | null;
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
    browL: byName('BrowL'),
    browR: byName('BrowR'),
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
    leftFoot: byName('LeftFoot'),
    rightUpLeg: byName('RightUpLeg'),
    rightLeg: byName('RightLeg'),
    rightFoot: byName('RightFoot'),
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.min(dt, 0.08)));
}

export interface GazeState {
  eyeYaw: number;
  eyePitch: number;
  headYaw: number;
  headPitch: number;
  chestYaw: number;
  chestPitch: number;
}

export function createInitialGazeState(): GazeState {
  return {
    eyeYaw: 0,
    eyePitch: 0,
    headYaw: 0,
    headPitch: 0,
    chestYaw: 0,
    chestPitch: 0,
  };
}

/**
 * Updates damped eye-first -> head -> upper body tracking and applies it additively
 * after AnimationMixer updates the underlying animation clip transforms.
 */
export function updateAndApplyCursorGaze(
  joints: AvatarJoints,
  gaze: GazeState,
  targetX: number,
  targetY: number,
  engaged: boolean,
  dt: number,
  timeSec: number,
): void {
  const tx = engaged ? clamp(targetX, -1, 1) : 0;
  const ty = engaged ? clamp(targetY, -1, 1) : 0;

  // 1. Eyes lead immediately (quickest lambda = 16)
  gaze.eyeYaw = damp(gaze.eyeYaw, tx * 0.34, 16, dt);
  gaze.eyePitch = damp(gaze.eyePitch, -ty * 0.20, 16, dt);

  // 2. Head & neck follow smoothly with clamped human comfort limits (lambda = 6.5)
  gaze.headYaw = damp(gaze.headYaw, tx * 0.32, 6.5, dt);
  gaze.headPitch = damp(gaze.headPitch, -ty * 0.16, 6.5, dt);

  // 3. Upper chest yields gently afterwards (lambda = 3.2)
  gaze.chestYaw = damp(gaze.chestYaw, tx * 0.12, 3.2, dt);
  gaze.chestPitch = damp(gaze.chestPitch, -ty * 0.06, 3.2, dt);

  if (joints.leftEye) {
    joints.leftEye.rotation.set(gaze.eyePitch, gaze.eyeYaw, 0);
  }
  if (joints.rightEye) {
    joints.rightEye.rotation.set(gaze.eyePitch, gaze.eyeYaw, 0);
  }
  const qTmp = new THREE.Quaternion();
  const eTmp = new THREE.Euler(0, 0, 0, 'XYZ');
  const mulAdd = (bone: THREE.Object3D | null, rx: number, ry: number, rz: number) => {
    if (!bone) return;
    eTmp.set(rx, ry, rz);
    qTmp.setFromEuler(eTmp);
    bone.quaternion.multiply(qTmp);
  };
  mulAdd(joints.neck, gaze.headPitch * 0.42, gaze.headYaw * 0.42, 0);
  mulAdd(joints.head, gaze.headPitch * 0.58, gaze.headYaw * 0.58, -gaze.headYaw * 0.10);
  mulAdd(joints.chest, gaze.chestPitch + Math.sin(timeSec * 1.9) * 0.01, gaze.chestYaw, 0);

  // Subtle attentive brow raise when cursor moves above horizon
  const browLift = clamp(-ty * 0.0025 + Math.sin(timeSec * 0.9) * 0.0005, -0.001, 0.0035);
  if (joints.browL) joints.browL.position.y = 0.112 + browLift;
  if (joints.browR) joints.browR.position.y = 0.112 + browLift;

  applyEyelidBlink(joints, timeSec);
}

export function applyEyelidBlink(joints: AvatarJoints, timeSec: number): void {
  const cycle = timeSec % 4.1;
  let closedFrac = 0;
  if (cycle > 3.92) {
    const u = (cycle - 3.92) / 0.18;
    closedFrac = Math.sin(u * Math.PI);
  }
  const pitch = THREE.MathUtils.lerp(-0.58, 0.12, closedFrac);
  if (joints.eyelidTopL) joints.eyelidTopL.rotation.x = pitch;
  if (joints.eyelidTopR) joints.eyelidTopR.rotation.x = pitch;
}
