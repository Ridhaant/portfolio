#!/usr/bin/env node
/**
 * Generates and publishes the rigged 3D likeness avatar asset:
 *   public/models/ridhaant-avatar.glb
 *
 * Sculpted directly from the owner's supplied portrait reference:
 *  - Medium-deep warm brown skin (#8C5C42), clean-shaven oval/defined jawline
 *  - Thick jet-black hair (#141418) with right-to-left side-swept top wave & tapered sides
 *  - Expressive dark-brown eyes inside articulated eye bones + blinking upper eyelids
 *  - Subtle metallic ear studs, NO glasses
 *  - Crisp off-white collared dress shirt with spread collar, placket buttons & left chest pocket
 *  - Rolled/cuffed forearms, charcoal dress trousers, standard humanoid node hierarchy
 *
 * Run: node scripts/generate-avatar-glb.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Polyfill FileReader for Three.js GLTFExporter binary mode under Node.js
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

function buildAvatarScene() {
  const root = new THREE.Scene();
  root.name = 'RidhaantAvatarRoot';

  const avatar = new THREE.Group();
  avatar.name = 'RidhaantAvatar';
  avatar.userData = {
    rigType: 'procedural-likeness-v1',
    provisionalModel: true,
    photoReference: 'Ridhaant Thackur portrait (no glasses, right-to-left side part, white pocket dress shirt)',
    upgradePath: 'Replace with Blender/ReadyPlayerMe human GLB preserving standard Hips/Spine/Chest/Neck/Head/LeftEye/RightEye/Arm hierarchy',
  };
  root.add(avatar);

  // Restrained, lifelike PBR materials matching the reference photo
  const skinMat = new THREE.MeshStandardMaterial({
    name: 'Skin_WarmMediumBrown',
    color: 0x8d5e44,
    roughness: 0.62,
    metalness: 0.03,
  });
  const skinShadowMat = new THREE.MeshStandardMaterial({
    name: 'Skin_WarmContour',
    color: 0x7b4f38,
    roughness: 0.66,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    name: 'Hair_JetBlackSwept',
    color: 0x151519,
    roughness: 0.78,
    metalness: 0.06,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    name: 'Eye_Sclera',
    color: 0xf0f1ed,
    roughness: 0.25,
    metalness: 0.0,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    name: 'Eye_DarkBrownIris',
    color: 0x26150e,
    roughness: 0.16,
    metalness: 0.08,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    name: 'Eye_Pupil',
    color: 0x070709,
    roughness: 0.08,
    metalness: 0.1,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({
    name: 'Eye_Catchlight',
    color: 0xffffff,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    name: 'Lip_Natural',
    color: 0x673d32,
    roughness: 0.56,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    name: 'Shirt_WhiteOxford',
    color: 0xf0f3f7,
    roughness: 0.74,
    metalness: 0.02,
  });
  const shirtInnerMat = new THREE.MeshStandardMaterial({
    name: 'Shirt_SeamDetail',
    color: 0xdbe2ec,
    roughness: 0.78,
    metalness: 0.02,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    name: 'Trousers_CharcoalSlate',
    color: 0x1b222e,
    roughness: 0.84,
    metalness: 0.04,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    name: 'Shoes_DarkLeather',
    color: 0x15171c,
    roughness: 0.42,
    metalness: 0.18,
  });
  const studMat = new THREE.MeshStandardMaterial({
    name: 'EarStud_SubtleGold',
    color: 0xd9b36c,
    roughness: 0.22,
    metalness: 0.86,
  });

  // ── Skeleton Hierarchy (Standing reference height ~ 1.74m, feet at Y=0) ──────────────
  const Hips = new THREE.Group();
  Hips.name = 'Hips';
  Hips.position.set(0, 0.92, 0);
  avatar.add(Hips);

  // Pelvis block (trousers seat)
  const pelvisMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.11, 8, 18), trouserMat);
  pelvisMesh.scale.set(1.26, 0.72, 0.85);
  pelvisMesh.position.set(0, 0.01, 0);
  pelvisMesh.castShadow = true;
  Hips.add(pelvisMesh);

  // ── Spine & Chest ──────────────────────────────────────────────────────────────────
  const Spine = new THREE.Group();
  Spine.name = 'Spine';
  Spine.position.set(0, 0.08, 0);
  Hips.add(Spine);

  const waistShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.19, 20), shirtMat);
  waistShirt.scale.set(1.18, 1, 0.78);
  waistShirt.position.set(0, 0.09, 0);
  waistShirt.castShadow = true;
  Spine.add(waistShirt);

  const Chest = new THREE.Group();
  Chest.name = 'Chest';
  Chest.position.set(0, 0.18, 0);
  Spine.add(Chest);

  // Crisp upper torso oxford shirt
  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.145, 0.25, 22), shirtMat);
  chestMesh.scale.set(1.22, 1, 0.76);
  chestMesh.position.set(0, 0.125, 0);
  chestMesh.castShadow = true;
  Chest.add(chestMesh);

  // Broad shoulder yoke cap
  const yokeMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 8, 16), shirtMat);
  yokeMesh.rotation.z = Math.PI / 2;
  yokeMesh.scale.set(0.88, 1, 0.82);
  yokeMesh.position.set(0, 0.22, -0.004);
  yokeMesh.castShadow = true;
  Chest.add(yokeMesh);

  // Center front placket + 4 subtle shirt buttons
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.34, 0.012), shirtInnerMat);
  placket.position.set(0, 0.04, 0.122);
  Chest.add(placket);
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 10), shirtMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.15 - i * 0.078, 0.129);
    Chest.add(btn);
  }

  // Left chest pocket (character's left -> +X in GLTF facing +Z)
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.012), shirtInnerMat);
  pocket.position.set(0.086, 0.11, 0.114);
  pocket.rotation.y = 0.24;
  Chest.add(pocket);
  const pocketRim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.014), shirtMat);
  pocketRim.position.set(0.086, 0.146, 0.115);
  pocketRim.rotation.y = 0.24;
  Chest.add(pocketRim);

  // Tailored spread collar wrapping lower neck
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.014), shirtMat);
  collarL.position.set(0.042, 0.258, 0.068);
  collarL.rotation.set(0.32, 0.42, -0.25);
  Chest.add(collarL);
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.014), shirtMat);
  collarR.position.set(-0.042, 0.258, 0.068);
  collarR.rotation.set(0.32, -0.42, 0.25);
  Chest.add(collarR);
  const collarBack = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.045, 16, 1, false, Math.PI * 0.25, Math.PI * 1.5), shirtMat);
  collarBack.position.set(0, 0.255, 0.0);
  Chest.add(collarBack);

  // ── Neck & Head ────────────────────────────────────────────────────────────────────
  const Neck = new THREE.Group();
  Neck.name = 'Neck';
  Neck.position.set(0, 0.255, 0.005);
  Chest.add(Neck);

  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.061, 0.11, 16), skinShadowMat);
  neckCyl.position.set(0, 0.045, 0);
  neckCyl.castShadow = true;
  Neck.add(neckCyl);

  const Head = new THREE.Group();
  Head.name = 'Head';
  Head.position.set(0, 0.095, 0.008);
  Neck.add(Head);

  // Cranium & organic rounded-jaw face sculpt
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.106, 26, 22), skinMat);
  cranium.scale.set(0.89, 1.09, 0.96);
  cranium.position.set(0, 0.105, 0);
  cranium.castShadow = true;
  Head.add(cranium);

  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.088, 22, 16), skinMat);
  lowerJaw.scale.set(0.85, 0.78, 0.88);
  lowerJaw.position.set(0, 0.055, 0.015);
  lowerJaw.castShadow = true;
  Head.add(lowerJaw);

  // Sculpted nose bridge & rounded tip
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.046, 0.028), skinMat);
  noseBridge.position.set(0, 0.098, 0.096);
  noseBridge.rotation.x = -0.22;
  Head.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 14, 12), skinMat);
  noseTip.scale.set(1.15, 0.82, 1.0);
  noseTip.position.set(0, 0.078, 0.106);
  Head.add(noseTip);

  // Warm subtle natural smile lips
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.032, 6, 10), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.047, 0.094);
  Head.add(upperLip);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.026, 6, 10), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, 0.039, 0.092);
  Head.add(lowerLip);

  // Thick expressive eyebrows matching reference portrait
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.013), hairMat);
    brow.position.set(side * 0.034, 0.132, 0.091);
    brow.rotation.z = side * -0.1;
    brow.rotation.y = side * 0.18;
    Head.add(brow);
  }

  // Ears + tiny signature stud earrings from attached portrait
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skinShadowMat);
    ear.scale.set(0.42, 1.05, 0.72);
    ear.position.set(side * 0.092, 0.092, -0.006);
    Head.add(ear);

    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), studMat);
    stud.position.set(side * 0.096, 0.072, -0.004);
    Head.add(stud);
  }

  // Sculpted thick side-swept dark hair (part right -> sweep to viewer-right / character-left forehead!)
  const hairBackCrown = new THREE.Mesh(new THREE.SphereGeometry(0.111, 24, 18), hairMat);
  hairBackCrown.scale.set(0.93, 0.98, 1.01);
  hairBackCrown.position.set(0, 0.125, -0.015);
  hairBackCrown.castShadow = true;
  Head.add(hairBackCrown);

  // Main upper side-swept wave crest (asymmetrical volume on left/front-left matching photo)
  const hairSweepMain = new THREE.Mesh(new THREE.SphereGeometry(0.088, 22, 16), hairMat);
  hairSweepMain.scale.set(1.16, 0.62, 0.96);
  hairSweepMain.position.set(0.012, 0.194, 0.018);
  hairSweepMain.rotation.z = -0.14;
  hairSweepMain.castShadow = true;
  Head.add(hairSweepMain);

  // Front-swept lock grazing forehead cleanly above right brow -> left temple
  const hairFrontLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 8, 14), hairMat);
  hairFrontLock.rotation.z = Math.PI / 2 - 0.18;
  hairFrontLock.rotation.y = 0.15;
  hairFrontLock.scale.set(1.0, 0.85, 0.75);
  hairFrontLock.position.set(-0.012, 0.172, 0.072);
  Head.add(hairFrontLock);

  const hairRightSideSweep = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), hairMat);
  hairRightSideSweep.scale.set(0.86, 0.65, 1.02);
  hairRightSideSweep.position.set(-0.048, 0.174, 0.044);
  Head.add(hairRightSideSweep);

  // Clean tapered temple hair caps (shorter on lower sides like portrait fade)
  for (const side of [-1, 1]) {
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.072, 0.078), hairMat);
    temple.position.set(side * 0.088, 0.135, -0.008);
    Head.add(temple);
  }

  // NO GLASSES (confirmed from portrait photo)

  // ── Eye & Eyelid Articulated Bones (Eye-First Cursor Tracking) ──────────────────────
  function buildEye(sideName, xPos) {
    const eyePivot = new THREE.Group();
    eyePivot.name = sideName;
    eyePivot.position.set(xPos, 0.109, 0.085);
    Head.add(eyePivot);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 16, 12), scleraMat);
    sclera.scale.set(1.05, 0.88, 0.92);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 14, 10), irisMat);
    iris.scale.set(1, 1, 0.45);
    iris.position.set(0, 0, 0.0125);
    eyePivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 10, 8), pupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(0, 0, 0.0148);
    eyePivot.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 8, 6), catchlightMat);
    glint.position.set(0.0036, 0.0034, 0.016);
    eyePivot.add(glint);

    // Upper Eyelid Blink Pivot (sibling on Head around exact eye center)
    const lidPivot = new THREE.Group();
    lidPivot.name = sideName === 'LeftEye' ? 'EyelidTopL' : 'EyelidTopR';
    lidPivot.position.set(xPos, 0.109, 0.085);
    Head.add(lidPivot);

    const lidShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.0182, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      skinShadowMat,
    );
    // Neutral open pose: pitched back cleanly (-0.95 rad) to reveal full iris/glint
    lidPivot.rotation.x = -0.95;
    lidPivot.add(lidShell);
  }
  buildEye('RightEye', -0.033);
  buildEye('LeftEye', 0.033);

  // ── Arms & Hands (Articulated Shoulder -> Arm -> ForeArm -> Hand) ──────────────────
  function buildArm(sideSign, sideName) {
    const Shoulder = new THREE.Group();
    Shoulder.name = `${sideName}Shoulder`;
    Shoulder.position.set(sideSign * 0.195, 0.215, 0);
    Chest.add(Shoulder);

    const Arm = new THREE.Group();
    Arm.name = `${sideName}Arm`;
    Shoulder.add(Arm);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.23, 8, 14), shirtMat);
    sleeve.position.set(0, -0.13, 0);
    sleeve.castShadow = true;
    Arm.add(sleeve);

    // Neat rolled oxford sleeve cuff at elbow
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.046, 0.042, 14), shirtInnerMat);
    cuff.position.set(0, -0.25, 0);
    Arm.add(cuff);

    const ForeArm = new THREE.Group();
    ForeArm.name = `${sideName}ForeArm`;
    ForeArm.position.set(0, -0.27, 0);
    Arm.add(ForeArm);

    const forearmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.037, 0.2, 8, 12), skinMat);
    forearmMesh.position.set(0, -0.12, 0);
    forearmMesh.castShadow = true;
    ForeArm.add(forearmMesh);

    const Hand = new THREE.Group();
    Hand.name = `${sideName}Hand`;
    Hand.position.set(0, -0.24, 0);
    ForeArm.add(Hand);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.028), skinMat);
    palm.position.set(0, -0.035, 0);
    palm.castShadow = true;
    Hand.add(palm);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.022), skinShadowMat);
    fingers.position.set(0, -0.095, 0.008);
    fingers.rotation.x = 0.22;
    Hand.add(fingers);
  }
  buildArm(-1, 'Right');
  buildArm(1, 'Left');

  // ── Legs & Shoes (Hips -> UpLeg -> Leg -> Foot for Seated Desk + Standing Transition) ─
  function buildLeg(sideSign, sideName) {
    const UpLeg = new THREE.Group();
    UpLeg.name = `${sideName}UpLeg`;
    UpLeg.position.set(sideSign * 0.095, -0.03, 0);
    Hips.add(UpLeg);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.36, 8, 14), trouserMat);
    thigh.position.set(0, -0.22, 0);
    thigh.castShadow = true;
    UpLeg.add(thigh);

    const Leg = new THREE.Group();
    Leg.name = `${sideName}Leg`;
    Leg.position.set(0, -0.44, 0);
    UpLeg.add(Leg);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.36, 8, 14), trouserMat);
    shin.position.set(0, -0.21, 0);
    shin.castShadow = true;
    Leg.add(shin);

    const Foot = new THREE.Group();
    Foot.name = `${sideName}Foot`;
    Foot.position.set(0, -0.42, 0);
    Leg.add(Foot);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.055, 0.21), shoeMat);
    shoe.position.set(0, -0.015, 0.045);
    shoe.castShadow = true;
    Foot.add(shoe);
  }
  buildLeg(-1, 'Right');
  buildLeg(1, 'Left');

  return root;
}

const outDir = path.resolve('public/models');
await fs.mkdir(outDir, { recursive: true });
const outFile = path.join(outDir, 'ridhaant-avatar.glb');

const scene = buildAvatarScene();
const exporter = new GLTFExporter();
const arrayBuffer = await exporter.parseAsync(scene, { binary: true });
const buf = Buffer.from(arrayBuffer);
await fs.writeFile(outFile, buf);
console.log(`AVATAR_GLB_PUBLISHED: ${outFile} (${(buf.byteLength / 1024).toFixed(1)} KB)`);
