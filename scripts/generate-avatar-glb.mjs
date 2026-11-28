#!/usr/bin/env node
/**
 * Generates and publishes the rigged SkinnedMesh likeness 3D avatar asset:
 *   public/models/ridhaant-avatar.glb
 *
 * Sculpted from Ridhaant Thackur's supplied portrait reference:
 *  - Warm medium-deep brown complexion, sculpted orbital recesses, nose bridge,
 *    zygomatic cheeks, fuller jaw tapering smoothly to chin, natural lips
 *  - Thick jet-black hair swept right-to-left across the top with neat tapered sides
 *  - Expressive articulated dark-brown eyes + arched brows + blinking eyelids (NO glasses)
 *  - Subtle ear studs on sculpted ears
 *  - Skinned white oxford pocket shirt (continuous lofted torso + collars + placket + sleeves),
 *    charcoal wool trousers, and articulated hands/fingers bound to a shared THREE.Skeleton
 *  - 6 named THREE.AnimationClip tracks embedded directly in the GLB:
 *      typing, looking_up, standing, walking, pointing, resting
 *
 * Run: node scripts/generate-avatar-glb.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (typeof this.onloadend === 'function') this.onloadend({ target: this });
          if (typeof this.onload === 'function') this.onload({ target: this });
        })
        .catch((err) => {
          if (typeof this.onerror === 'function') this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
          if (typeof this.onloadend === 'function') this.onloadend({ target: this });
          if (typeof this.onload === 'function') this.onload({ target: this });
        })
        .catch((err) => {
          if (typeof this.onerror === 'function') this.onerror(err);
        });
    }
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gaussian2(x, y, cx, cy, sx, sy) {
  const dx = (x - cx) / sx;
  const dy = (y - cy) / sy;
  return Math.exp(-0.5 * (dx * dx + dy * dy));
}

/**
 * Creates a lofted anatomical tube/limb between Y intervals along bone bind space.
 * Each ring defines { y, rx, rz, offZ?, offX?, tiltX? } and blends cleanly across boneIdxA/B.
 */
function buildLoftedTube(rings, radialSegs, boneList, getWeights) {
  const pos = [];
  const norm = [];
  const uv = [];
  const skinIdx = [];
  const skinWgt = [];
  const indices = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const vCoord = r / (rings.length - 1);
    const ox = ring.offX ?? 0;
    const oy = ring.y;
    const oz = ring.offZ ?? 0;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * Math.PI * 2;
      const lx = Math.cos(a) * ring.rx + ox;
      const lz = Math.sin(a) * ring.rz + oz;
      const ly = oy + (ring.frontDrop ? Math.max(0, Math.sin(a)) * ring.frontDrop : 0);

      pos.push(lx, ly, lz);
      norm.push(Math.cos(a), 0, Math.sin(a));
      uv.push(u, vCoord);

      const weights = getWeights(lx, ly, lz, r, rings.length);
      // Normalize 4 skin entries
      const pairs = [
        [weights[0] ?? 0, weights[1] ?? 0],
        [weights[2] ?? 0, weights[3] ?? 0],
        [weights[4] ?? 0, weights[5] ?? 0],
        [weights[6] ?? 0, weights[7] ?? 0],
      ];
      let sum = pairs.reduce((acc, p) => acc + p[1], 0);
      if (sum <= 0) {
        pairs[0] = [0, 1];
        sum = 1;
      }
      skinIdx.push(pairs[0][0], pairs[1][0], pairs[2][0], pairs[3][0]);
      skinWgt.push(pairs[0][1] / sum, pairs[1][1] / sum, pairs[2][1] / sum, pairs[3][1] / sum);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWgt, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stamps uniform skin weights onto an auxiliary geometry (e.g. pockets, collars, shoes)
 * after placing it into world/bind coordinates, preserving indexed triangles.
 */
function prepareAuxGeo(rawGeo, matrix, primaryBone, secondaryBone = 0, wPrimary = 1, wSecondary = 0) {
  const geo = rawGeo.clone();
  if (matrix) geo.applyMatrix4(matrix);
  const count = geo.attributes.position.count;
  const skinIdx = new Uint16Array(count * 4);
  const skinWgt = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    skinIdx[i * 4] = primaryBone;
    skinIdx[i * 4 + 1] = secondaryBone;
    skinWgt[i * 4] = wPrimary;
    skinWgt[i * 4 + 1] = wSecondary;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWgt, 4));
  return geo;
}

function addConstantColor(geo, r, g, b) {
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = r;
    cols[i * 3 + 1] = g;
    cols[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Sculpted anatomical portrait head geometry centered in Head local space (~y=0 at center of head).
 * Matches Ridhaant's warm oval-square face, subtle high cheekbones, dark brown lips,
 * deep eye sockets, bridge nose, defined brow ridge, and clean-shaven chin.
 */
function buildSculptedHeadGeometry() {
  const base = new THREE.SphereGeometry(0.104, 48, 38);
  const pos = base.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const skinBase = new THREE.Color(0x8e5e44);
  const skinHighlight = new THREE.Color(0x9b6b4f);
  const skinContour = new THREE.Color(0x754935);
  const lipTone = new THREE.Color(0x633a30);

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Base proportions: slightly taller cranium + broad zygomatic width
    x *= 0.90;
    y *= 1.18;
    z *= 0.96;

    // Taper lower third gently into a clean oval-square jawline & softly rounded chin
    if (y < 0.01) {
      const jawT = smoothstep(0.01, -0.115, y);
      x *= 1 - jawT * 0.27;
      if (z > 0) {
        const chinForward = gaussian2(x, y, 0, -0.095, 0.032, 0.025);
        z += chinForward * 0.014;
      }
      // Defined jaw angles at sides
      const jawCorner = gaussian2(Math.abs(x), y, 0.056, -0.062, 0.024, 0.022) * smoothstep(-0.02, 0.02, z);
      x += Math.sign(x) * jawCorner * 0.008;
    }

    // Cheekbone lift
    if (z > 0) {
      const cheek = gaussian2(Math.abs(x), y, 0.048, -0.012, 0.026, 0.022);
      z += cheek * 0.011;
      x += Math.sign(x) * cheek * 0.005;

      // Flatter temple planes
      const temple = gaussian2(Math.abs(x), y, 0.072, 0.045, 0.022, 0.03);
      x -= Math.sign(x) * temple * 0.007;

    // Orbital eye sockets (soft warm contour — avoids overly dark sockets under key light)
      const socket = gaussian2(Math.abs(x), y, 0.032, 0.011, 0.018, 0.015);
      z -= socket * 0.008;

      // Supraorbital brow arches
      const browArch = gaussian2(Math.abs(x), y, 0.033, 0.032, 0.024, 0.009);
      z += browArch * 0.008;

      // Forehead slight rounding
      const forehead = gaussian2(x, y, 0, 0.062, 0.055, 0.032);
      z += forehead * 0.006;

      // Sculpted nose bridge + gentle rounded nasal tip + nostrils
      const bridge = gaussian2(x, y, 0, 0.004, 0.0105, 0.024);
      const tip = gaussian2(x, y, 0, -0.022, 0.014, 0.012);
      const flare = gaussian2(Math.abs(x), y, 0.014, -0.024, 0.009, 0.008);
      z += bridge * 0.017 + tip * 0.025 + flare * 0.008;
      y -= tip * 0.003;

      // Philtrum subtle groove
      const philtrum = gaussian2(x, y, 0, -0.039, 0.006, 0.008);
      z -= philtrum * 0.003;

      // Upper and lower lip fullness
      const upperLip = gaussian2(x, y, 0, -0.051, 0.021, 0.0055);
      const lowerLip = gaussian2(x, y, 0, -0.062, 0.019, 0.0065);
      const mouthPart = gaussian2(x, y, 0, -0.0565, 0.022, 0.0022);
      z += (upperLip * 0.0075 + lowerLip * 0.0085 - mouthPart * 0.004);
    }

    pos.setXYZ(i, x, y, z);

    // Sculpted vertex color shading (subtle subsurface highlights & lip color)
    const c = skinBase.clone();
    if (z > 0.02) {
      const highlightAmt =
        gaussian2(x, y, 0, 0.06, 0.05, 0.03) * 0.4 +
        gaussian2(Math.abs(x), y, 0.045, -0.01, 0.024, 0.02) * 0.35 +
        gaussian2(x, y, 0, -0.02, 0.015, 0.015) * 0.35;
      c.lerp(skinHighlight, clamp(highlightAmt, 0, 0.65));

      const recessAmt =
        gaussian2(Math.abs(x), y, 0.032, 0.011, 0.017, 0.013) * 0.14 +
        smoothstep(-0.08, -0.115, y) * smoothstep(0.03, -0.04, z) * 0.15;
      c.lerp(skinContour, clamp(recessAmt, 0, 0.22));

      const lipMask = clamp(
        gaussian2(x, y, 0, -0.052, 0.021, 0.0055) + gaussian2(x, y, 0, -0.061, 0.019, 0.006),
        0,
        1,
      );
      c.lerp(lipTone, lipMask * 0.92);
    } else if (y < -0.05) {
      c.lerp(skinContour, 0.35);
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  base.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  base.computeVertexNormals();
  return base;
}

/**
 * Thick jet-black swept hair matching Ridhaant's right-to-left top wave and close-tapered sides.
 */
function buildSculptedHairGeometry() {
  const hair = new THREE.SphereGeometry(0.111, 40, 30);
  const pos = hair.attributes.position;
  const keepIndices = [];

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.935;
    y *= 1.19;
    z *= 0.99;

    // Asymmetric hairline: lower swept wave over character's right forehead (-X) rising toward +X
    const hairlineY = 0.044 - x * 0.24 + (x < 0 ? 0.006 * Math.sin(x * 38) : 0.008);
    if (z > 0.015 && y < hairlineY) {
      // Pull forehead vertices back and up behind hairline
      y = hairlineY + 0.002;
      z -= 0.018;
    }

    // Back nape & sideburn taper
    if (z <= 0.015 && y < -0.032) {
      y = -0.032 + smoothstep(0.015, -0.06, z) * -0.025;
      z *= 0.95;
      x *= 0.93;
    }

    // Thick swept crown volume on upper right-to-left wave
    if (y > 0.04) {
      const topWave = gaussian2(x, z, -0.02, 0.02, 0.065, 0.065);
      const ridge = Math.sin((x * 110 + z * 45)) * 0.0028 * topWave;
      y += topWave * 0.026 + ridge + 0.006;
      z += gaussian2(x, y, -0.032, 0.075, 0.045, 0.035) * 0.012;
    }

    // Trim short tapered fades above ears
    if (Math.abs(x) > 0.065 && y < 0.048) {
      x *= 0.94;
    }

    pos.setXYZ(i, x, y, z);
    keepIndices.push(i);
  }

  hair.computeVertexNormals();
  return hair;
}

/**
 * Generates KeyframeTracks for all 6 named animation clips directly referencing bone names.
 */
function buildAnimationClips(bonesByName) {
  function qTrack(boneName, times, eulerXYZTriples) {
    const values = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'XYZ');
    for (const [rx, ry, rz] of eulerXYZTriples) {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      values.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
  }

  function pTrack(boneName, times, posTriples) {
    const values = [];
    for (const [x, y, z] of posTriples) values.push(x, y, z);
    return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
  }

  // 1. TYPING (Seated at workshop desk, subtle typing alternating forearms/hands, calm breathing)
  const typingTimes = [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4];
  const typing = new THREE.AnimationClip('typing', 2.4, [
    pTrack('Hips', typingTimes, typingTimes.map((_, i) => [0, 0.625 + (i % 2 ? 0.002 : 0), -0.14])),
    qTrack('Spine', [0, 1.2, 2.4], [[0.10, 0, 0], [0.12, 0.01, 0], [0.10, 0, 0]]),
    qTrack('Chest', [0, 1.2, 2.4], [[0.06, 0, 0], [0.075, -0.01, 0], [0.06, 0, 0]]),
    qTrack('Neck', [0, 1.2, 2.4], [[0.08, 0, 0], [0.06, 0.02, 0], [0.08, 0, 0]]),
    qTrack('Head', [0, 1.2, 2.4], [[0.05, 0, 0], [0.04, -0.02, 0], [0.05, 0, 0]]),
    qTrack('LeftUpLeg', [0, 2.4], [[-1.38, 0.06, -0.04], [-1.38, 0.06, -0.04]]),
    qTrack('RightUpLeg', [0, 2.4], [[-1.38, -0.06, 0.04], [-1.38, -0.06, 0.04]]),
    qTrack('LeftLeg', [0, 2.4], [[1.40, 0, 0], [1.40, 0, 0]]),
    qTrack('RightLeg', [0, 2.4], [[1.40, 0, 0], [1.40, 0, 0]]),
    qTrack('LeftArm', [0, 0.8, 1.6, 2.4], [[-0.56, 0.14, 0.14], [-0.54, 0.12, 0.13], [-0.58, 0.16, 0.15], [-0.56, 0.14, 0.14]]),
    qTrack('RightArm', [0, 0.8, 1.6, 2.4], [[-0.56, -0.14, -0.14], [-0.59, -0.16, -0.15], [-0.54, -0.12, -0.13], [-0.56, -0.14, -0.14]]),
    qTrack('LeftForeArm', typingTimes, [
      [-1.02, 0, -0.26], [-0.94, 0, -0.24], [-1.04, 0, -0.27], [-0.96, 0, -0.25], [-1.01, 0, -0.26], [-0.95, 0, -0.24], [-1.02, 0, -0.26],
    ]),
    qTrack('RightForeArm', typingTimes, [
      [-0.95, 0, 0.25], [-1.03, 0, 0.27], [-0.93, 0, 0.24], [-1.04, 0, 0.27], [-0.96, 0, 0.25], [-1.02, 0, 0.26], [-0.95, 0, 0.25],
    ]),
    qTrack('LeftHand', typingTimes, [
      [0.24, 0, 0], [0.16, 0, -0.04], [0.28, 0, 0.02], [0.18, 0, -0.02], [0.25, 0, 0.03], [0.17, 0, 0], [0.24, 0, 0],
    ]),
    qTrack('RightHand', typingTimes, [
      [0.16, 0, 0.02], [0.27, 0, -0.02], [0.18, 0, 0.04], [0.28, 0, 0], [0.17, 0, -0.03], [0.26, 0, 0.02], [0.16, 0, 0.02],
    ]),
  ]);

  // 2. LOOKING_UP (Seated over-the-shoulder engaged view reviewing code + output monitor)
  const lookTimes = [0, 1.8, 3.6];
  const lookingUp = new THREE.AnimationClip('looking_up', 3.6, [
    pTrack('Hips', lookTimes, [[0, 0.64, -0.14], [0, 0.644, -0.14], [0, 0.64, -0.14]]),
    qTrack('Spine', lookTimes, [[0.03, -0.06, 0], [0.02, -0.04, 0], [0.03, -0.06, 0]]),
    qTrack('Chest', lookTimes, [[0.01, -0.08, 0], [0.0, -0.05, 0], [0.01, -0.08, 0]]),
    qTrack('Neck', lookTimes, [[-0.04, -0.06, 0], [-0.03, -0.03, 0], [-0.04, -0.06, 0]]),
    qTrack('Head', lookTimes, [[-0.04, -0.04, 0.02], [-0.02, 0.02, 0.01], [-0.04, -0.04, 0.02]]),
    qTrack('LeftUpLeg', [0, 3.6], [[-1.36, 0.06, -0.04], [-1.36, 0.06, -0.04]]),
    qTrack('RightUpLeg', [0, 3.6], [[-1.36, -0.06, 0.04], [-1.36, -0.06, 0.04]]),
    qTrack('LeftLeg', [0, 3.6], [[1.38, 0, 0], [1.38, 0, 0]]),
    qTrack('RightLeg', [0, 3.6], [[1.38, 0, 0], [1.38, 0, 0]]),
    qTrack('LeftArm', lookTimes, [[-0.44, 0.14, 0.14], [-0.42, 0.12, 0.14], [-0.44, 0.14, 0.14]]),
    qTrack('LeftForeArm', lookTimes, [[-1.08, 0, -0.22], [-1.05, 0, -0.22], [-1.08, 0, -0.22]]),
    qTrack('RightArm', lookTimes, [[-0.48, -0.18, -0.16], [-0.46, -0.2, -0.16], [-0.48, -0.18, -0.16]]),
    qTrack('RightForeArm', lookTimes, [[-1.05, 0, 0.2], [-1.02, 0, 0.18], [-1.05, 0, 0.2]]),
  ]);

  // 3. STANDING (Balanced poised upright stance)
  const standTimes = [0, 1.25, 2.5];
  const standing = new THREE.AnimationClip('standing', 2.5, [
    pTrack('Hips', standTimes, [[0, 0.925, 0], [0, 0.931, 0], [0, 0.925, 0]]),
    qTrack('Hips', standTimes, [[0, 0, 0], [0, 0.01, 0], [0, 0, 0]]),
    qTrack('Spine', standTimes, [[0.01, 0, 0], [0.02, 0, 0], [0.01, 0, 0]]),
    qTrack('Chest', standTimes, [[-0.01, 0, 0], [0.0, 0, 0], [-0.01, 0, 0]]),
    qTrack('Neck', standTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('Head', standTimes, [[0, 0, 0], [0, 0.01, 0], [0, 0, 0]]),
    qTrack('LeftUpLeg', standTimes, [[0.02, 0, -0.03], [0.03, 0, -0.03], [0.02, 0, -0.03]]),
    qTrack('RightUpLeg', standTimes, [[0.02, 0, 0.03], [0.01, 0, 0.03], [0.02, 0, 0.03]]),
    qTrack('LeftLeg', standTimes, [[0.04, 0, 0], [0.03, 0, 0], [0.04, 0, 0]]),
    qTrack('RightLeg', standTimes, [[0.04, 0, 0], [0.05, 0, 0], [0.04, 0, 0]]),
    qTrack('LeftArm', standTimes, [[0.05, 0, 0.10], [0.07, 0, 0.11], [0.05, 0, 0.10]]),
    qTrack('RightArm', standTimes, [[0.05, 0, -0.10], [0.04, 0, -0.11], [0.05, 0, -0.10]]),
    qTrack('LeftForeArm', standTimes, [[-0.18, 0, 0], [-0.21, 0, 0], [-0.18, 0, 0]]),
    qTrack('RightForeArm', standTimes, [[-0.18, 0, 0], [-0.15, 0, 0], [-0.18, 0, 0]]),
    qTrack('LeftHand', standTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('RightHand', standTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
  ]);

  // 4. WALKING (Natural 1.2s balanced gait loop)
  const wTimes = [0, 0.3, 0.6, 0.9, 1.2];
  const walking = new THREE.AnimationClip('walking', 1.2, [
    pTrack('Hips', wTimes, [
      [0, 0.915, 0], [0, 0.945, 0], [0, 0.915, 0], [0, 0.945, 0], [0, 0.915, 0],
    ]),
    qTrack('Hips', wTimes, [
      [0, 0.06, -0.02], [0, 0, 0.02], [0, -0.06, 0.02], [0, 0, -0.02], [0, 0.06, -0.02],
    ]),
    qTrack('Spine', wTimes, [
      [0.03, -0.04, 0], [0.02, 0, 0], [0.03, 0.04, 0], [0.02, 0, 0], [0.03, -0.04, 0],
    ]),
    qTrack('Chest', wTimes, [
      [0.02, -0.06, 0], [0.02, 0, 0], [0.02, 0.06, 0], [0.02, 0, 0], [0.02, -0.06, 0],
    ]),
    qTrack('Neck', wTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('Head', wTimes, [[0, 0.02, 0], [0, 0, 0], [0, -0.02, 0], [0, 0, 0], [0, 0.02, 0]]),
    qTrack('LeftUpLeg', wTimes, [
      [-0.42, 0, -0.02], [0.05, 0, -0.02], [0.36, 0, -0.02], [-0.12, 0, -0.02], [-0.42, 0, -0.02],
    ]),
    qTrack('RightUpLeg', wTimes, [
      [0.36, 0, 0.02], [-0.12, 0, 0.02], [-0.42, 0, 0.02], [0.05, 0, 0.02], [0.36, 0, 0.02],
    ]),
    qTrack('LeftLeg', wTimes, [
      [0.12, 0, 0], [0.08, 0, 0], [0.34, 0, 0], [0.68, 0, 0], [0.12, 0, 0],
    ]),
    qTrack('RightLeg', wTimes, [
      [0.34, 0, 0], [0.68, 0, 0], [0.12, 0, 0], [0.08, 0, 0], [0.34, 0, 0],
    ]),
    qTrack('LeftFoot', wTimes, [
      [-0.14, 0, 0], [0.0, 0, 0], [0.18, 0, 0], [-0.1, 0, 0], [-0.14, 0, 0],
    ]),
    qTrack('RightFoot', wTimes, [
      [0.18, 0, 0], [-0.1, 0, 0], [-0.14, 0, 0], [0.0, 0, 0], [0.18, 0, 0],
    ]),
    qTrack('LeftArm', wTimes, [
      [0.32, 0, 0.12], [0.0, 0, 0.11], [-0.30, 0, 0.12], [0.02, 0, 0.11], [0.32, 0, 0.12],
    ]),
    qTrack('RightArm', wTimes, [
      [-0.30, 0, -0.12], [0.02, 0, -0.11], [0.32, 0, -0.12], [0.0, 0, -0.11], [-0.30, 0, -0.12],
    ]),
    qTrack('LeftForeArm', wTimes, [
      [-0.22, 0, 0], [-0.30, 0, 0], [-0.44, 0, 0], [-0.28, 0, 0], [-0.22, 0, 0],
    ]),
    qTrack('RightForeArm', wTimes, [
      [-0.44, 0, 0], [-0.28, 0, 0], [-0.22, 0, 0], [-0.30, 0, 0], [-0.44, 0, 0],
    ]),
    qTrack('LeftHand', wTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('RightHand', wTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
  ]);

  // 5. POINTING (Standing & presenting toward showcase panels with open palm/gesture)
  const pTimes = [0, 1.6, 3.2];
  const pointing = new THREE.AnimationClip('pointing', 3.2, [
    pTrack('Hips', pTimes, [[0, 0.925, 0], [0, 0.931, 0], [0, 0.925, 0]]),
    qTrack('Hips', pTimes, [[0, -0.14, 0], [0, -0.11, 0], [0, -0.14, 0]]),
    qTrack('Spine', pTimes, [[0.02, -0.08, 0], [0.03, -0.05, 0], [0.02, -0.08, 0]]),
    qTrack('Chest', pTimes, [[0.01, -0.12, 0], [0.0, -0.08, 0], [0.01, -0.12, 0]]),
    qTrack('Neck', pTimes, [[0, -0.04, 0], [0, -0.02, 0], [0, -0.04, 0]]),
    qTrack('Head', pTimes, [[-0.02, -0.04, 0], [-0.01, 0, 0], [-0.02, -0.04, 0]]),
    qTrack('LeftArm', pTimes, [[0.06, 0, 0.12], [0.08, 0, 0.13], [0.06, 0, 0.12]]),
    qTrack('LeftForeArm', pTimes, [[-0.26, 0, 0], [-0.28, 0, 0], [-0.26, 0, 0]]),
    qTrack('LeftHand', pTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('RightArm', pTimes, [[-0.78, -0.26, -0.34], [-0.84, -0.22, -0.38], [-0.78, -0.26, -0.34]]),
    qTrack('RightForeArm', pTimes, [[-0.36, 0.12, 0.08], [-0.28, 0.15, 0.06], [-0.36, 0.12, 0.08]]),
    qTrack('RightHand', pTimes, [[0.14, 0.25, -0.1], [0.18, 0.30, -0.12], [0.14, 0.25, -0.1]]),
    qTrack('LeftUpLeg', pTimes, [[0.03, 0.04, -0.04], [0.03, 0.04, -0.04], [0.03, 0.04, -0.04]]),
    qTrack('RightUpLeg', pTimes, [[-0.02, -0.04, 0.04], [-0.02, -0.04, 0.04], [-0.02, -0.04, 0.04]]),
    qTrack('LeftLeg', pTimes, [[0.04, 0, 0], [0.04, 0, 0], [0.04, 0, 0]]),
    qTrack('RightLeg', pTimes, [[0.05, 0, 0], [0.05, 0, 0], [0.05, 0, 0]]),
  ]);

  // 6. RESTING (Warm closer contact framing with gentle attentive breathing & relaxed stance)
  const rTimes = [0, 2.0, 4.0];
  const resting = new THREE.AnimationClip('resting', 4.0, [
    pTrack('Hips', rTimes, [[0, 0.925, 0], [0, 0.931, 0], [0, 0.925, 0]]),
    qTrack('Hips', rTimes, [[0, 0.05, 0.015], [0, 0.07, 0.02], [0, 0.05, 0.015]]),
    qTrack('Spine', rTimes, [[0.01, -0.03, 0], [0.02, -0.01, 0], [0.01, -0.03, 0]]),
    qTrack('Chest', rTimes, [[-0.01, -0.02, 0], [0.01, 0, 0], [-0.01, -0.02, 0]]),
    qTrack('Neck', rTimes, [[0, 0, 0], [0, 0.01, 0], [0, 0, 0]]),
    qTrack('Head', rTimes, [[0, 0, 0], [-0.01, 0.02, 0], [0, 0, 0]]),
    qTrack('LeftArm', rTimes, [[-0.12, 0.14, 0.14], [-0.14, 0.16, 0.15], [-0.12, 0.14, 0.14]]),
    qTrack('LeftForeArm', rTimes, [[-0.54, 0.25, -0.18], [-0.58, 0.28, -0.18], [-0.54, 0.25, -0.18]]),
    qTrack('LeftHand', rTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('RightArm', rTimes, [[-0.14, -0.14, -0.14], [-0.12, -0.16, -0.15], [-0.14, -0.14, -0.14]]),
    qTrack('RightForeArm', rTimes, [[-0.50, -0.25, 0.18], [-0.54, -0.28, 0.18], [-0.50, -0.25, 0.18]]),
    qTrack('RightHand', rTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    qTrack('LeftUpLeg', rTimes, [[0.02, 0, -0.03], [0.02, 0, -0.03], [0.02, 0, -0.03]]),
    qTrack('RightUpLeg', rTimes, [[-0.02, 0, 0.04], [-0.02, 0, 0.04], [-0.02, 0, 0.04]]),
    qTrack('LeftLeg', rTimes, [[0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0]]),
    qTrack('RightLeg', rTimes, [[0.06, 0, 0], [0.06, 0, 0], [0.06, 0, 0]]),
  ]);

  // Verify referenced bones exist
  for (const clip of [typing, lookingUp, standing, walking, pointing, resting]) {
    clip.tracks.forEach((tr) => {
      const bName = tr.name.split('.')[0];
      if (!bonesByName[bName]) {
        throw new Error(`AnimationClip "${clip.name}" references unknown bone "${bName}"`);
      }
    });
  }

  return [typing, lookingUp, standing, walking, pointing, resting];
}

function buildAvatarScene() {
  const root = new THREE.Scene();
  root.name = 'RidhaantAvatarRoot';

  const avatar = new THREE.Group();
  avatar.name = 'RidhaantAvatar';
  avatar.userData = {
    rigType: 'skinned-likeness-v2',
    skinned: true,
    photoReference:
      'Ridhaant Thackur portrait (no glasses, right-to-left side-swept dark hair, subtle ear studs, white pocket oxford shirt)',
    clips: ['typing', 'looking_up', 'standing', 'walking', 'pointing', 'resting'],
    photogrammetryPending: 'Optional external high-res Blender/photogrammetry sculpt swap preserving Skeleton hierarchy',
  };
  root.add(avatar);

  // ── Skeleton Hierarchy (Bind Pose standing straight, feet Y=0, height ~1.74m) ─────
  const bones = [];
  const boneIdx = {};
  const bonesByName = {};

  function makeBone(name, parent, x, y, z) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    boneIdx[name] = bones.length;
    bonesByName[name] = b;
    bones.push(b);
    return b;
  }

  const Hips = makeBone('Hips', avatar, 0, 0.925, 0);
  const Spine = makeBone('Spine', Hips, 0, 0.085, 0);
  const Chest = makeBone('Chest', Spine, 0, 0.175, 0);
  const Neck = makeBone('Neck', Chest, 0, 0.245, 0);
  const Head = makeBone('Head', Neck, 0, 0.092, 0.008);

  const LeftShoulder = makeBone('LeftShoulder', Chest, 0.095, 0.215, 0);
  const LeftArm = makeBone('LeftArm', LeftShoulder, 0.105, -0.005, 0);
  const LeftForeArm = makeBone('LeftForeArm', LeftArm, 0, -0.275, 0);
  const LeftHand = makeBone('LeftHand', LeftForeArm, 0, -0.245, 0);

  const RightShoulder = makeBone('RightShoulder', Chest, -0.095, 0.215, 0);
  const RightArm = makeBone('RightArm', RightShoulder, -0.105, -0.005, 0);
  const RightForeArm = makeBone('RightForeArm', RightArm, 0, -0.275, 0);
  const RightHand = makeBone('RightHand', RightForeArm, 0, -0.245, 0);

  const LeftUpLeg = makeBone('LeftUpLeg', Hips, 0.096, -0.035, 0);
  const LeftLeg = makeBone('LeftLeg', LeftUpLeg, 0, -0.44, 0);
  const LeftFoot = makeBone('LeftFoot', LeftLeg, 0, -0.415, 0);

  const RightUpLeg = makeBone('RightUpLeg', Hips, -0.096, -0.035, 0);
  const RightLeg = makeBone('RightLeg', RightUpLeg, 0, -0.44, 0);
  const RightFoot = makeBone('RightFoot', RightLeg, 0, -0.415, 0);

  avatar.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  // ── Materials ───────────────────────────────────────────────────────────────────────
  const skinVertexMat = new THREE.MeshStandardMaterial({
    name: 'Skin_SculptedPortrait',
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.03,
  });
  const skinLimbMat = new THREE.MeshStandardMaterial({
    name: 'Skin_WarmMediumBrown',
    color: 0x8e5e44,
    roughness: 0.58,
    metalness: 0.03,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    name: 'Hair_JetBlackSwept',
    color: 0x15151a,
    roughness: 0.72,
    metalness: 0.06,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    name: 'Eye_Sclera',
    color: 0xf1f2ee,
    roughness: 0.22,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    name: 'Eye_DarkBrownIris',
    color: 0x24130c,
    roughness: 0.14,
    metalness: 0.08,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    name: 'Eye_Pupil',
    color: 0x070709,
    roughness: 0.08,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({
    name: 'Eye_Catchlight',
    color: 0xffffff,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    name: 'Shirt_WhiteOxford',
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.02,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    name: 'Trousers_CharcoalWool',
    color: 0x1d2430,
    roughness: 0.84,
    metalness: 0.04,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    name: 'Shoes_DarkLeather',
    color: 0x15181e,
    roughness: 0.42,
    metalness: 0.16,
  });
  const studMat = new THREE.MeshStandardMaterial({
    name: 'EarStud_Gold',
    color: 0xd9b36c,
    roughness: 0.22,
    metalness: 0.85,
  });

  // ── 1. Sculpted Head & Facial Articulation (natural neck proportion + relaxed eyelids) ───────────
  const headMesh = new THREE.Mesh(buildSculptedHeadGeometry(), skinVertexMat);
  headMesh.name = 'Head_SculptedMesh';
  headMesh.position.set(0, 0.076, 0);
  headMesh.castShadow = true;
  Head.add(headMesh);

  const hairMesh = new THREE.Mesh(buildSculptedHairGeometry(), hairMat);
  hairMesh.name = 'Hair_SculptedVolume';
  hairMesh.position.set(0, 0.080, -0.004);
  hairMesh.castShadow = true;
  Head.add(hairMesh);

  // Sculpted ears + subtle studs
  for (const sgn of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), skinLimbMat);
    ear.scale.set(0.36, 1.38, 0.78);
    ear.position.set(sgn * 0.092, 0.064, -0.01);
    ear.rotation.z = -sgn * 0.16;
    ear.rotation.y = sgn * 0.22;
    Head.add(ear);

    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0044, 10, 10), studMat);
    stud.position.set(sgn * 0.094, 0.042, 0.0);
    Head.add(stud);
  }

  // Articulated Eyes, Natural-Sized Dark Brown Irises, Pupils, Catchlights, Relaxed Lids
  function buildEye(name, xOffset) {
    const sgn = Math.sign(xOffset);
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(xOffset, 0.088, 0.084);
    Head.add(eyeSocket);

    const eyePivot = new THREE.Group();
    eyePivot.name = name;
    eyeSocket.add(eyePivot);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.014, 18, 16), scleraMat);
    sclera.scale.set(1.04, 0.86, 0.85);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0096, 16, 12), irisMat);
    iris.scale.set(1, 1, 0.44);
    iris.position.set(0, 0, 0.0086);
    eyePivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 12, 10), pupilMat);
    pupil.scale.set(1, 1, 0.35);
    pupil.position.set(0, 0, 0.0118);
    eyePivot.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 8), catchlightMat);
    glint.position.set(0.0024, 0.0024, 0.0128);
    eyePivot.add(glint);

    const lidTop = new THREE.Group();
    lidTop.name = name === 'LeftEye' ? 'EyelidTopL' : 'EyelidTopR';
    lidTop.rotation.x = -0.58;
    eyeSocket.add(lidTop);

    const lidShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.0152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      skinLimbMat,
    );
    lidShell.rotation.x = 0.08;
    lidTop.add(lidShell);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.027, 6, 10), hairMat);
    brow.name = name === 'LeftEye' ? 'BrowL' : 'BrowR';
    brow.rotation.z = Math.PI / 2 - sgn * 0.1;
    brow.scale.set(1, 1, 0.65);
    brow.position.set(xOffset, 0.112, 0.092);
    Head.add(brow);
  }
  buildEye('RightEye', -0.031);
  buildEye('LeftEye', 0.031);

  // ── 2. Skinned Continuous White Oxford Shirt (Torso + Flush Placket + Fitted Collars) ──
  const torsoGeo = buildLoftedTube(
    [
      { y: 0.87, rx: 0.142, rz: 0.095 }, // tucked waist hem narrower inside trouser waistband (zero z-fight)
      { y: 0.96, rx: 0.150, rz: 0.100 }, // Spine lower
      { y: 1.075, rx: 0.168, rz: 0.112 }, // Ribcage lower
      { y: 1.185, rx: 0.194, rz: 0.125 }, // Chest mid
      { y: 1.295, rx: 0.214, rz: 0.122 }, // Upper chest / pectorals
      { y: 1.375, rx: 0.188, rz: 0.104 }, // Shoulder slope
      { y: 1.42, rx: 0.082, rz: 0.074 }, // Collar base
    ],
    32,
    bones,
    (_x, y) => {
      const wHips = 1 - smoothstep(0.88, 1.01, y);
      const wChest = smoothstep(1.04, 1.25, y);
      const wNeck = smoothstep(1.37, 1.42, y);
      const wSpine = Math.max(0.01, 1 - wHips - wChest);
      return [
        boneIdx.Hips, wHips,
        boneIdx.Spine, wSpine,
        boneIdx.Chest, wChest * (1 - wNeck),
        boneIdx.Neck, wNeck,
      ];
    },
  );
  addConstantColor(torsoGeo, 0.94, 0.955, 0.975);

  const shirtParts = [torsoGeo];

  // Flush chest button placket (bounded strictly on upper torso so bottom tip never juts out)
  const placketGeo = prepareAuxGeo(new THREE.BoxGeometry(0.022, 0.25, 0.008), new THREE.Matrix4().makeTranslation(0, 1.24, 0.122), boneIdx.Chest, boneIdx.Spine, 0.85, 0.15);
  addConstantColor(placketGeo, 0.88, 0.91, 0.94);
  shirtParts.push(placketGeo);

  for (let bi = 0; bi < 3; bi++) {
    const mBtn = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    mBtn.setPosition(0, 1.33 - bi * 0.078, 0.127);
    const bGeo = prepareAuxGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.004, 10), mBtn, boneIdx.Chest);
    addConstantColor(bGeo, 0.98, 0.98, 0.99);
    shirtParts.push(bGeo);
  }

  // Spread open white collar seated flush around neck base
  for (const sgn of [-1, 1]) {
    const mCol = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.32, -sgn * 0.56, sgn * 0.36));
    mCol.setPosition(sgn * 0.044, 1.402, 0.048);
    const colGeo = prepareAuxGeo(new THREE.BoxGeometry(0.056, 0.044, 0.008), mCol, boneIdx.Neck, boneIdx.Chest, 0.55, 0.45);
    addConstantColor(colGeo, 0.95, 0.965, 0.985);
    shirtParts.push(colGeo);
  }

  // Left chest pocket (+X on character)
  const mPkt = new THREE.Matrix4().makeRotationY(-0.18);
  mPkt.setPosition(0.088, 1.245, 0.118);
  const pktGeo = prepareAuxGeo(new THREE.BoxGeometry(0.078, 0.092, 0.009), mPkt, boneIdx.Chest);
  addConstantColor(pktGeo, 0.89, 0.915, 0.95);
  shirtParts.push(pktGeo);

  // Rolled Oxford Upper Sleeves + Rounded Deltoid Slope (bound LeftShoulder->LeftArm->LeftForeArm)
  for (const sgn of [-1, 1]) {
    const shBone = sgn > 0 ? boneIdx.LeftShoulder : boneIdx.RightShoulder;
    const armBone = sgn > 0 ? boneIdx.LeftArm : boneIdx.RightArm;
    const faBone = sgn > 0 ? boneIdx.LeftForeArm : boneIdx.RightForeArm;
    const armX = sgn * 0.195;
    const sleeveGeo = buildLoftedTube(
      [
        { y: 1.41, rx: 0.056, rz: 0.056, offX: sgn * 0.165 },
        { y: 1.35, rx: 0.061, rz: 0.060, offX: armX },
        { y: 1.23, rx: 0.055, rz: 0.054, offX: armX },
        { y: 1.13, rx: 0.052, rz: 0.052, offX: armX }, // cuff flare
        { y: 1.105, rx: 0.047, rz: 0.047, offX: armX },
      ],
      18,
      bones,
      (_x, y) => {
        const wArm = smoothstep(1.37, 1.29, y);
        const wFA = smoothstep(1.13, 1.10, y);
        return [
          boneIdx.Chest, (1 - wArm) * 0.45,
          shBone, (1 - wArm) * 0.55,
          armBone, wArm * (1 - wFA),
          faBone, wFA,
        ];
      },
    );
    addConstantColor(sleeveGeo, 0.93, 0.945, 0.97);
    shirtParts.push(sleeveGeo);
  }

  const mergedShirt = mergeGeometries(shirtParts, false);
  const shirtSkinned = new THREE.SkinnedMesh(mergedShirt, shirtMat);
  shirtSkinned.name = 'Shirt_OxfordSkinned';
  shirtSkinned.castShadow = true;
  shirtSkinned.receiveShadow = true;
  shirtSkinned.bind(skeleton);
  avatar.add(shirtSkinned);

  // ── 3. Skinned Skin Limbs (Neck + Exposed Rolled-Sleeve Forearms + Sculpted Hands & Fingers) ──
  const skinParts = [];

  // Continuous Neck Skin (Chest->Neck->Head blend)
  const neckGeo = buildLoftedTube(
    [
      { y: 1.385, rx: 0.064, rz: 0.064 },
      { y: 1.44, rx: 0.056, rz: 0.056 },
      { y: 1.505, rx: 0.054, rz: 0.056 },
      { y: 1.55, rx: 0.058, rz: 0.06 },
    ],
    20,
    bones,
    (_x, y) => {
      const wHead = smoothstep(1.48, 1.55, y);
      const wNeck = 1 - wHead;
      return [boneIdx.Neck, wNeck, boneIdx.Head, wHead, boneIdx.Chest, 0, 0, 0];
    },
  );
  skinParts.push(neckGeo);

  for (const sgn of [-1, 1]) {
    const armBone = sgn > 0 ? boneIdx.LeftArm : boneIdx.RightArm;
    const faBone = sgn > 0 ? boneIdx.LeftForeArm : boneIdx.RightForeArm;
    const handBone = sgn > 0 ? boneIdx.LeftHand : boneIdx.RightHand;
    const ax = sgn * 0.20;

    // Continuous Forearm -> Wrist Skin (overlaps cleanly inside palm without seam gap)
    const forearmGeo = buildLoftedTube(
      [
        { y: 1.135, rx: 0.043, rz: 0.042, offX: ax },
        { y: 1.07, rx: 0.044, rz: 0.043, offX: ax },
        { y: 0.96, rx: 0.036, rz: 0.035, offX: ax },
        { y: 0.842, rx: 0.028, rz: 0.023, offX: ax },
      ],
      16,
      bones,
      (_x, y) => {
        const wFA = smoothstep(1.13, 1.08, y);
        const wHand = smoothstep(0.90, 0.845, y);
        return [armBone, 1 - wFA, faBone, wFA * (1 - wHand), handBone, wHand, 0, 0];
      },
    );
    skinParts.push(forearmGeo);

    // Sculpted Palm + Articulated Fingers & Thumb bound smoothly to Hand
    const mPalm = new THREE.Matrix4().makeTranslation(ax, 0.822, 0.002);
    const palmGeo = prepareAuxGeo(new THREE.BoxGeometry(0.044, 0.072, 0.024), mPalm, handBone, faBone, 0.9, 0.1);
    skinParts.push(palmGeo);

    // 4 sculpted fingers + opposable thumb silhouette
    for (let f = 0; f < 4; f++) {
      const fx = ax + (f - 1.5) * 0.0115 * sgn;
      const flen = [0.052, 0.058, 0.054, 0.044][f];
      const mF = new THREE.Matrix4().makeRotationX(0.18);
      mF.setPosition(fx, 0.785 - flen * 0.45, 0.009);
      skinParts.push(prepareAuxGeo(new THREE.CapsuleGeometry(0.0052, flen * 0.65, 5, 8), mF, handBone));
    }
    const mTh = new THREE.Matrix4().makeRotationZ(-sgn * 0.45);
    mTh.multiply(new THREE.Matrix4().makeRotationX(0.25));
    mTh.setPosition(ax - sgn * 0.028, 0.825, 0.018);
    skinParts.push(prepareAuxGeo(new THREE.CapsuleGeometry(0.0058, 0.034, 5, 8), mTh, handBone));
  }

  const mergedSkin = mergeGeometries(skinParts, false);
  const skinSkinned = new THREE.SkinnedMesh(mergedSkin, skinLimbMat);
  skinSkinned.name = 'Skin_LimbsSkinned';
  skinSkinned.castShadow = true;
  skinSkinned.bind(skeleton);
  avatar.add(skinSkinned);

  // ── 4. Skinned Charcoal Wool Trousers (Closed Waistband + Seamless Tapered Legs) ───
  const trouserParts = [];
  const pelvisGeo = buildLoftedTube(
    [
      { y: 0.76, rx: 0.154, rz: 0.108 },
      { y: 0.85, rx: 0.168, rz: 0.116 },
      { y: 0.905, rx: 0.162, rz: 0.110 },
      { y: 0.910, rx: 0.02, rz: 0.02 }, // crisp dark belt cap enclosing tucked shirt hem
    ],
    24,
    bones,
    () => [boneIdx.Hips, 1, 0, 0, 0, 0, 0, 0],
  );
  trouserParts.push(pelvisGeo);

  for (const sgn of [-1, 1]) {
    const upBone = sgn > 0 ? boneIdx.LeftUpLeg : boneIdx.RightUpLeg;
    const legBone = sgn > 0 ? boneIdx.LeftLeg : boneIdx.RightLeg;
    const footBone = sgn > 0 ? boneIdx.LeftFoot : boneIdx.RightFoot;
    const lx = sgn * 0.088;

    const legGeo = buildLoftedTube(
      [
        { y: 0.86, rx: 0.012, rz: 0.012, offX: lx }, // sealed top inside pelvis
        { y: 0.82, rx: 0.066, rz: 0.068, offX: lx },
        { y: 0.70, rx: 0.070, rz: 0.072, offX: lx },
        { y: 0.50, rx: 0.060, rz: 0.062, offX: lx }, // Knee region
        { y: 0.30, rx: 0.054, rz: 0.056, offX: lx }, // Calf
        { y: 0.085, rx: 0.044, rz: 0.046, offX: lx }, // Tapered ankle cuff
      ],
      20,
      bones,
      (_x, y) => {
        const wHips = 1 - smoothstep(0.76, 0.83, y);
        const wUp = smoothstep(0.42, 0.56, y) * (1 - wHips);
        const wLeg = (1 - smoothstep(0.42, 0.56, y)) * smoothstep(0.08, 0.14, y);
        const wFoot = 1 - smoothstep(0.08, 0.14, y);
        return [boneIdx.Hips, wHips, upBone, wUp, legBone, wLeg, footBone, wFoot];
      },
    );
    trouserParts.push(legGeo);
  }

  const mergedTrousers = mergeGeometries(trouserParts, false);
  const trouserSkinned = new THREE.SkinnedMesh(mergedTrousers, trouserMat);
  trouserSkinned.name = 'Trousers_CharcoalSkinned';
  trouserSkinned.castShadow = true;
  trouserSkinned.receiveShadow = true;
  trouserSkinned.bind(skeleton);
  avatar.add(trouserSkinned);

  // ── 5. Skinned Leather Dress Sneakers / Shoes ────────────────────────────────────────
  const shoeParts = [];
  for (const sgn of [-1, 1]) {
    const footBone = sgn > 0 ? boneIdx.LeftFoot : boneIdx.RightFoot;
    const mShoe = new THREE.Matrix4().makeTranslation(sgn * 0.096, 0.032, 0.045);
    const shoeGeo = prepareAuxGeo(new THREE.BoxGeometry(0.086, 0.058, 0.215), mShoe, footBone);
    shoeParts.push(shoeGeo);
  }
  const mergedShoes = mergeGeometries(shoeParts, false);
  const shoeSkinned = new THREE.SkinnedMesh(mergedShoes, shoeMat);
  shoeSkinned.name = 'Shoes_Skinned';
  shoeSkinned.castShadow = true;
  shoeSkinned.bind(skeleton);
  avatar.add(shoeSkinned);

  // Build & attach AnimationClips cleanly at root scene level
  root.animations = buildAnimationClips(bonesByName);
  return root;
}

const outDir = path.resolve('public/models');
await fs.mkdir(outDir, { recursive: true });
const outFile = path.join(outDir, 'ridhaant-avatar.glb');

const scene = buildAvatarScene();
const exporter = new GLTFExporter();
const arrayBuffer = await exporter.parseAsync(scene, {
  binary: true,
  animations: scene.animations,
});
const buf = Buffer.from(arrayBuffer);
await fs.writeFile(outFile, buf);
console.log(
  `SKINNED_AVATAR_GLB_PUBLISHED: ${outFile} (${(buf.byteLength / 1024).toFixed(1)} KB, clips=${scene.animations.length})`,
);
