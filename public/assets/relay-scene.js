import * as T from './vendor/vanta-three.js';

const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (n) => n * n * (3 - 2 * n);
const rgb = {
  lilac: '#bcaaff', violet: '#7758ed', amber: '#ffad67', hot: '#ffdcac',
  sky: '#8eacff', red: '#df4745', ink: '#0f1426', metal: '#43475e', pale: '#80788e',
};

const shots = [
  { eye: [6.1, 4.8, 8.9], look: [0.24, 0.75, 0.08], shift: 0.32, open: 0.14, input: 0.62, output: 0.68, fault: 0 },
  { eye: [-5.2, 4.2, 6.7], look: [-2.65, 0.36, -0.03], shift: 0.22, open: 0.24, input: 1.00, output: 0.36, fault: 0 },
  { eye: [3.7, 5.4, 6.2], look: [-0.04, 1.10, 0.10], shift: 0.19, open: 1.00, input: 0.74, output: 0.60, fault: 0 },
  { eye: [3.8, 5.8, 6.8], look: [1.42, 0.38, 1.03], shift: 0.16, open: 0.70, input: 0.37, output: 0.40, fault: 1 },
  { eye: [7.25, 3.85, 7.1], look: [2.30, 0.47, 0.44], shift: 0.15, open: 0.035, input: 0.43, output: 1.00, fault: 0 },
];

export function createRelayScene(canvas, options = {}) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: !options.mobile, powerPreference: 'low-power' });
  } catch {
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = T.SRGBColorSpace;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(41, 1, 0.12, 48);
  const lights = [
    new T.HemisphereLight('#d7caff', '#2a1723', 2.1),
    new T.DirectionalLight('#ffd0a1', 3.15),
    new T.DirectionalLight('#b4a6ff', 3.0),
    new T.PointLight('#ec9167', 17, 10, 2),
  ];
  lights[1].position.set(-4, 7.5, 4.6);
  lights[2].position.set(2.1, 4.1, -6.2);
  lights[3].position.set(1.6, 3.2, 4.7);
  scene.add(...lights);

  function surface(color, metalness = 0.42, roughness = 0.33) {
    return new T.MeshStandardMaterial({ color, metalness, roughness });
  }
  function luminous(color) {
    return new T.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 1, depthWrite: false });
  }
  const dark = surface(rgb.ink, 0.36, 0.48);
  const chassis = surface(rgb.metal, 0.53, 0.31);
  const silvery = surface(rgb.pale, 0.51, 0.29);
  const purple = surface('#493875', 0.39, 0.33);
  const copper = surface('#b86d46', 0.53, 0.28);
  const black = surface('#131425', 0.36, 0.48);
  const lilacMetal = surface('#8275ae', 0.34, 0.31);
  const amber = luminous(rgb.amber);
  const violet = luminous(rgb.lilac);
  const white = luminous(rgb.hot);
  const boxGeometry = new T.BoxGeometry(1, 1, 1);
  const boltGeometry = new T.CylinderGeometry(0.048, 0.048, 0.026, 6);
  const pose = new T.Object3D();
  const plusX = new T.Vector3(1, 0, 0);
  const position = new T.Vector3();
  const direction = new T.Vector3();

  function addBox(parent, dimensions, coordinates, material) {
    const mesh = new T.Mesh(boxGeometry, material);
    mesh.scale.set(...dimensions);
    mesh.position.set(...coordinates);
    parent.add(mesh);
    return mesh;
  }

  function repeated(parent, geometry, transforms, material) {
    if (!transforms.length) return;
    const batch = new T.InstancedMesh(geometry, material, transforms.length);
    transforms.forEach(([x, y, z, sx = 1, sy = 1, sz = 1], i) => {
      pose.position.set(x, y, z);
      pose.scale.set(sx, sy, sz);
      pose.rotation.set(0, 0, 0);
      pose.updateMatrix();
      batch.setMatrixAt(i, pose.matrix);
    });
    batch.computeBoundingSphere();
    parent.add(batch);
    return batch;
  }

  function slab(parent, w, d, h, at, material) {
    const cut = Math.min(w, d) * 0.13;
    const x = w / 2;
    const z = d / 2;
    const face = new T.Shape();
    face.moveTo(-x + cut, -z);
    for (const [px, pz] of [[x - cut, -z], [x, -z + cut], [x, z - cut], [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut]]) {
      face.lineTo(px, pz);
    }
    face.closePath();
    const bevel = Math.min(0.043, h * 0.32);
    const geometry = new T.ExtrudeGeometry(face, { depth: h, bevelEnabled: true, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel, steps: 1, curveSegments: 1 });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(...at);
    parent.add(mesh);
    return mesh;
  }

  function glow(parent, color, radius, at, opacity, aspect = 1) {
    const material = new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(color) }, opacity: { value: opacity } },
      vertexShader: 'varying vec2 pointUV; void main(){ pointUV = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 tint; uniform float opacity; varying vec2 pointUV; void main(){ float d = length((pointUV - 0.5) * 2.0); float f = pow(max(0.0,1.0-d),2.75); gl_FragColor = vec4(tint, f * opacity); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(radius * aspect, radius), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(...at);
    mesh.renderOrder = 1;
    parent.add(mesh);
    return material.uniforms.opacity;
  }

  const floor = new T.GridHelper(29, 58, '#746694', '#3e3d62');
  floor.position.y = -0.059;
  floor.material.transparent = true;
  floor.material.opacity = 0.22;
  floor.material.depthWrite = false;
  scene.add(floor);
  glow(scene, '#6156de', 10, [0, -0.046, 0.1], 0.64, 1.48);
  const floorMarks = [];
  for (let x = -6; x <= 6; x += 0.33) {
    floorMarks.push([x, -0.045, 3.30, 0.12, 0.005, 0.007], [x, -0.045, -3.30, 0.12, 0.005, 0.007]);
  }
  repeated(scene, boxGeometry, floorMarks, new T.MeshBasicMaterial({ color: '#70618f', transparent: true, opacity: 0.58, depthWrite: false }));

  const platform = new T.Group();
  const circuit = new T.Group();
  const heat = new T.Group();
  const lid = new T.Group();
  scene.add(platform, circuit, heat, lid);
  const inspected = [];
  function identify(mesh, label) {
    mesh.userData.relayLabel = label;
    inspected.push(mesh);
  }
  identify(slab(platform, 3.86, 2.73, 0.18, [0, 0.05, 0], dark), 'Router chassis');
  slab(platform, 3.59, 2.52, 0.105, [0, 0.235, 0], chassis);
  slab(platform, 3.43, 2.34, 0.078, [0, 0.33, 0], dark);
  addBox(platform, [2.99, 0.035, 0.022], [0, 0.347, 1.258], amber);
  addBox(platform, [2.99, 0.034, 0.022], [0, 0.347, -1.258], violet);
  repeated(platform, boxGeometry, Array.from({ length: 13 }, (_, i) => [mix(-1.42, 1.42, i / 12), 0.17, 1.38, 0.08, 0.027, 0.022]), lilacMetal);

  slab(circuit, 3.36, 2.25, 0.075, [0, 0, 0], purple);
  slab(circuit, 1.34, 0.96, 0.14, [0.07, 0.077, 0], dark);
  identify(slab(circuit, 1.06, 0.70, 0.067, [0.07, 0.223, 0], copper), 'Tick normalization');
  addBox(circuit, [0.43, 0.013, 0.14], [0.07, 0.30, 0], amber);
  const circuitTraces = [];
  const circuitBlocks = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = side * (0.12 + 0.12 * i);
      circuitTraces.push([0.59 * side, 0.084, z, 0.72 + i * 0.026, 0.008, 0.014]);
      circuitBlocks.push([1.27 * side, 0.132, z, 0.30, 0.066, 0.057]);
    }
    circuitTraces.push([0.02, 0.087, 0.9 * side, 1.03, 0.009, 0.018]);
  }
  repeated(circuit, boxGeometry, circuitTraces, amber);
  repeated(circuit, boxGeometry, circuitBlocks, lilacMetal);
  glow(circuit, '#dd9d68', 2.1, [0, 0.092, 0], 0.78, 1.37);

  identify(slab(heat, 2.68, 1.78, 0.092, [0, 0, 0], chassis), 'Router heat sink');
  repeated(heat, boxGeometry, Array.from({ length: 15 }, (_, i) => [mix(-1.22, 1.22, i / 14), 0.14, 0.01, 0.045, 0.155, 1.48]), silvery);
  addBox(heat, [2.35, 0.005, 0.014], [0, 0.101, 0.807], violet);

  identify(slab(lid, 3.54, 2.48, 0.13, [0, 0, 0], dark), 'Topic router');
  identify(slab(lid, 3.33, 2.27, 0.076, [0, 0.137, 0], chassis), 'Topic router');
  slab(lid, 2.57, 1.72, 0.056, [0, 0.214, 0], black);
  addBox(lid, [3.23, 0.01, 0.022], [0, 0.223, 1.107], amber);
  addBox(lid, [3.23, 0.01, 0.022], [0, 0.223, -1.107], violet);
  repeated(lid, boxGeometry, Array.from({ length: 13 }, (_, i) => [mix(-0.93, 0.93, i / 12), 0.285, 0, 0.043, 0.019, 1.30]), chassis);
  repeated(lid, boxGeometry, Array.from({ length: 6 }, (_, i) => [mix(-0.61, 0.61, i / 5), 0.298, 0.67, 0.113, 0.011, 0.013]), white);
  repeated(lid, boltGeometry, [[1.56, 0.23, 0.99], [-1.56, 0.23, 0.99], [1.56, 0.23, -0.99], [-1.56, 0.23, -0.99]], silvery);
  glow(lid, '#ff8658', 1.59, [0, 0.308, 0.28], 0.23, 1.60);

  const sources = [[-5.23, -1.68], [-4.67, 0.02], [-5.32, 1.52]];
  for (const [x, z] of sources) {
    slab(scene, 1.03, 0.93, 0.092, [x, 0.015, z], dark);
    slab(scene, 0.86, 0.71, 0.21, [x, 0.115, z], purple);
    identify(slab(scene, 0.77, 0.64, 0.10, [x, 0.32, z], chassis), 'Feed adapter');
    addBox(scene, [0.64, 0.018, 0.027], [x, 0.428, z + 0.255], violet);
    glow(scene, '#8665ff', 1.34, [x, 0.436, z], 0.46);
  }
  repeated(scene, boxGeometry, sources.flatMap(([x, z]) => Array.from({ length: 7 }, (_, i) => [x - 0.27 + i * 0.093, 0.435, z - 0.115, 0.042, 0.015, 0.175])), lilacMetal);

  const storage = new T.Group();
  storage.position.set(2.71, 0, 2.19);
  scene.add(storage);
  slab(storage, 1.53, 1.16, 0.09, [0, 0.02, 0], dark);
  for (let i = 0; i < 3; i++) {
    identify(slab(storage, 1.31, 0.94, 0.138, [0, 0.123 + i * 0.17, 0], i === 2 ? copper : chassis), 'Latest snapshot storage');
    addBox(storage, [1.06, 0.015, 0.025], [0, 0.21 + i * 0.17, 0.472], amber);
  }
  repeated(storage, boxGeometry, Array.from({ length: 8 }, (_, i) => [mix(-0.47, 0.47, i / 7), 0.614, 0.17, 0.033, 0.016, 0.49]), dark);
  const storageGlow = glow(storage, '#ff9743', 2.0, [0, 0.627, 0], 0.04, 1.26);

  for (const x of [4.04, 5.02, 5.96]) {
    slab(scene, 0.65, 1.32, 0.093, [x, 0.03, -0.12], chassis);
    for (const z of [-0.62, 0.35]) {
      identify(slab(scene, 0.33, 0.34, 0.59, [x, 0.15, z], dark), 'Downstream consumer');
      addBox(scene, [0.246, 0.025, 0.055], [x, 0.75, z], white);
    }
  }
  const outputGlow = glow(scene, '#ffab64', 3.5, [5.4, 0.12, -0.10], 0.5, 1.7);

  function makeLane(points, color, count, phase = 0) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'centripetal');
    const samples = curve.getSpacedPoints(100);
    const lineMaterial = luminous(color);
    const trackMaterial = luminous(color);
    const packetMaterial = luminous(color);
    const track = new T.Mesh(new T.TubeGeometry(curve, 64, 0.036, 4), trackMaterial);
    const line = new T.Line(new T.BufferGeometry().setFromPoints(samples), lineMaterial);
    const streaks = new T.InstancedMesh(boxGeometry, packetMaterial, count);
    streaks.frustumCulled = false;
    scene.add(track, line, streaks);
    return { samples, lineMaterial, trackMaterial, packetMaterial, streaks, count, phase };
  }

  const incoming = sources.map(([x, z], index) => makeLane([
    [x + 0.23, 0.39, z], [-3.72, 0.41, z], [-2.85, 0.42, z * 0.75],
    [-1.85, 0.48, z * 0.45], [-0.52, 0.52, z * 0.15],
  ], index === 1 ? rgb.sky : rgb.lilac, 6, index * 0.17));
  const primary = makeLane([[0.27, 0.52, 0.0], [1.3, 0.54, 0.0], [2.7, 0.48, -0.27], [4.0, 0.51, -0.14], [6.62, 0.54, -0.14]], rgb.lilac, 9, 0.18);
  const bypass = makeLane([[0.35, 0.51, 0.28], [0.78, 0.35, 0.95], [1.48, 0.16, 1.91], [2.62, 0.18, 2.44], [3.78, 0.22, 2.03], [5.0, 0.35, 1.28], [6.60, 0.54, -0.14]], rgb.amber, 12, 0.07);
  const output = makeLane([[4.30, 0.54, -0.14], [5.4, 0.57, -0.14], [6.50, 0.57, -0.14], [8.2, 0.57, -0.14]], rgb.hot, 8, 0.1);
  const primaryColor = new T.Color(rgb.lilac);
  const faultColor = new T.Color(rgb.red);
  const routeColor = new T.Color();
  const failGlow = glow(scene, '#fa493c', 2.05, [2.52, 0.09, -0.28], 0.0);
  const blocker = new T.Group();
  blocker.position.set(2.75, 0.67, -0.28);
  const red = luminous(rgb.red);
  addBox(blocker, [0.31, 0.04, 0.041], [0, 0, 0], red).rotation.z = Math.PI / 4;
  addBox(blocker, [0.31, 0.04, 0.041], [0, 0, 0], red).rotation.z = -Math.PI / 4;
  scene.add(blocker);

  function flow(lane, brightness, travel, length = 1) {
    lane.lineMaterial.opacity = brightness * 0.57;
    lane.trackMaterial.opacity = brightness * 0.24;
    lane.packetMaterial.opacity = brightness * 0.96;
    lane.streaks.visible = brightness > 0.038;
    if (!lane.streaks.visible) return;
    for (let i = 0; i < lane.count; i++) {
      const raw = ((i / lane.count + lane.phase + travel) % 1 + 1) % 1;
      const f = raw * (lane.samples.length - 1);
      const j = Math.floor(f);
      const from = lane.samples[j];
      const to = lane.samples[Math.min(j + 1, lane.samples.length - 1)];
      position.lerpVectors(from, to, f - j);
      direction.subVectors(to, from).normalize();
      pose.position.copy(position);
      pose.quaternion.setFromUnitVectors(plusX, direction);
      pose.scale.set((0.10 + (i % 4) * 0.055) * length, 0.028, 0.037);
      pose.updateMatrix();
      lane.streaks.setMatrixAt(i, pose.matrix);
    }
    lane.streaks.instanceMatrix.needsUpdate = true;
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const settings = { progress: 0, chapter: 0, local: 0, paused: false, mobile: Boolean(options.mobile), failover: undefined };
  const pointer = new T.Vector2();
  const pointerNow = new T.Vector2();
  const pickPosition = new T.Vector2();
  const ray = new T.Raycaster();
  const focusLabel = canvas.closest('[data-relay-story]')?.querySelector('[data-relay-focus]');
  const defaultFocus = focusLabel?.textContent;
  let pointerInScene = false;
  let lastPick = 0;
  let faultLevel = 0;
  const eye = new T.Vector3();
  const look = new T.Vector3();
  let inView = true, alive = true, frame = 0, previous = 0, time = 0;
  let width = 0, height = 0, currentDpr = 0;
  const events = new AbortController();
  const eventOptions = { passive: true, signal: events.signal };

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, settings.mobile ? 0.87 : 1.42, 1840 / Math.max(1, bounds.width));
    const w = Math.round(bounds.width);
    const h = Math.round(bounds.height);
    if (!w || !h) return false;
    if (w !== width || h !== height || scale !== currentDpr) {
      width = w;
      height = h;
      currentDpr = scale;
      renderer.setPixelRatio(scale);
      renderer.setSize(w, h, false);
    }
    return true;
  }

  function draw(now, still = false) {
    if (!still) frame = 0;
    if (!alive || (!still && (!inView || document.hidden)) || !resize()) return;
    const staticMotion = settings.paused || reduced.matches;
    const dt = previous && !staticMotion ? Math.min(0.064, Math.max(0, (now - previous) / 1000)) : 0;
    time += dt;
    previous = now;
    if (staticMotion) pointerNow.set(0, 0);
    else pointerNow.lerp(pointer, 1 - Math.exp(-6.0 * dt));

    const progress = clamp(settings.progress);
    const phase = progress * 4;
    const step = Math.min(3, Math.floor(phase));
    const t = smooth(phase - step);
    const a = shots[step];
    const b = shots[step + 1];
    const v = (key) => mix(a[key], b[key], t);
    const mobile = settings.mobile || width / height < 0.82;
    const aspect = width / height;
    eye.set(...a.eye.map((value, i) => mix(value, b.eye[i], t)));
    look.set(...a.look.map((value, i) => mix(value, b.look[i], t)));
    if (mobile) {
      eye.sub(look).multiplyScalar(1.20).add(look);
      look.y += 0.23;
    } else {
      eye.x += 0.35 * pointerNow.x;
      eye.y += 0.25 * pointerNow.y;
    }
    camera.position.copy(eye);
    camera.fov = mobile ? 51 : 41;
    camera.aspect = aspect;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= mobile ? 0 : v('shift') * clamp((aspect - 0.72) / 0.68);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const open = v('open');
    const faultTarget = typeof settings.failover === 'boolean' ? Number(settings.failover) : v('fault');
    faultLevel = staticMotion || mobile || still ? faultTarget : mix(faultLevel, faultTarget, 1 - Math.exp(-9 * dt));
    const fault = faultLevel;
    const pulse = staticMotion ? 0.72 : 0.71 + 0.29 * Math.sin(time * 5.1);
    circuit.position.set(-open * 0.09, 0.47 + open * 0.26, open * 0.07);
    heat.position.set(open * 0.15, 0.76 + open * 0.75, -open * 0.15);
    heat.rotation.z = -0.054 * open;
    lid.position.set(open * 0.21, 1.07 + open * 1.28, -open * 0.39);
    lid.rotation.x = -0.11 * open;
    lid.rotation.z = 0.13 * open;
    const packetTime = (staticMotion ? 0.14 : time * 0.57) + progress * 1.72;
    incoming.forEach((lane, i) => flow(lane, v('input'), packetTime * mix(0.39, 0.53, i / 2)));
    routeColor.copy(primaryColor).lerp(faultColor, fault);
    for (const material of [primary.lineMaterial, primary.trackMaterial, primary.packetMaterial]) material.color.copy(routeColor);
    flow(primary, mix(0.86, 0.21, fault), packetTime * mix(0.54, 0.07, fault), 1.36);
    primary.streaks.visible = fault < 0.73;
    flow(bypass, mix(0.09, 0.98, fault), packetTime * 0.52, 1.62);
    flow(output, v('output') * mix(1, 0.43, fault), packetTime * 0.66, 1.55);
    storageGlow.value = mix(0.07, 0.99 * pulse, fault);
    failGlow.value = fault * pulse * 0.74;
    outputGlow.value = v('output') * mix(0.65, 0.3, fault);
    blocker.visible = fault > 0.52;
    red.opacity = fault * mix(0.62, 1, pulse);
    renderer.render(scene, camera);
    if (pointerInScene && !staticMotion && now - lastPick > 90) {
      lastPick = now;
      pickPosition.set(pointer.x, -pointer.y);
      ray.setFromCamera(pickPosition, camera);
      const match = ray.intersectObjects(inspected, false)[0];
      canvas.toggleAttribute('data-relay-hit', Boolean(match));
      if (focusLabel) focusLabel.textContent = match?.object.userData.relayLabel || defaultFocus;
    }
    if (canvas.dataset.ready !== 'true') canvas.dataset.ready = 'true';
    if (!staticMotion && !mobile && !still) schedule();
  }

  function schedule() {
    if (alive && inView && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function update(values = {}) {
    if (Number.isFinite(values.chapter)) settings.chapter = clamp(Math.trunc(values.chapter), 0, 4);
    if (Number.isFinite(values.local)) settings.local = clamp(values.local);
    if (Number.isFinite(values.progress)) {
      settings.progress = clamp(values.progress);
    } else if (Number.isFinite(values.chapter) || Number.isFinite(values.local)) {
      settings.progress = clamp((settings.chapter + settings.local) / 4);
    }
    if (typeof values.paused === 'boolean' && values.paused !== settings.paused) {
      settings.paused = values.paused;
      previous = 0;
    }
    if (typeof values.mobile === 'boolean') settings.mobile = values.mobile;
    if (Object.hasOwn(values, 'failover')) settings.failover = typeof values.failover === 'boolean' ? values.failover : undefined;
    schedule();
  }

  canvas.parentElement?.addEventListener('pointermove', (event) => {
    if (reduced.matches || settings.paused || settings.mobile || event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    pointerInScene = true;
    pointer.set(clamp((event.clientX - rect.left) / Math.max(1, rect.width) * 2 - 1, -1, 1), clamp((event.clientY - rect.top) / Math.max(1, rect.height) * 2 - 1, -1, 1));
    schedule();
  }, eventOptions);
  canvas.parentElement?.addEventListener('pointerleave', () => {
    pointer.set(0, 0);
    pointerInScene = false;
    canvas.removeAttribute('data-relay-hit');
    if (focusLabel) focusLabel.textContent = defaultFocus;
  }, eventOptions);
  canvas.addEventListener('webglcontextlost', () => { alive = false; delete canvas.dataset.ready; }, eventOptions);
  document.addEventListener('visibilitychange', () => { previous = 0; schedule(); }, eventOptions);
  reduced.addEventListener('change', () => { previous = 0; schedule(); }, eventOptions);
  const sizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
  sizeObserver?.observe(canvas);
  if (!sizeObserver) window.addEventListener('resize', schedule, eventOptions);
  const visibility = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    previous = 0;
    schedule();
  }) : null;
  visibility?.observe(canvas);

  function destroy() {
    alive = false;
    cancelAnimationFrame(frame);
    delete canvas.dataset.ready;
    events.abort();
    sizeObserver?.disconnect();
    visibility?.disconnect();
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((m) => materials.add(m));
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    renderer.dispose();
  }

  schedule();
  return { update, destroy, renderStill(values) { update(values); draw(performance.now(), true); } };
}
