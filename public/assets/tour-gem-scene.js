import * as T from './vendor/vanta-three.js';

const clamp = (n) => Math.max(0, Math.min(1, n));
const blend = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const between = (a, b, p) => ease(clamp((p - a) / (b - a)));
const pi = Math.PI;
const turn = 2 * pi;

const views = [
  [[3.5, 2.55, 7.4], [0, 1.15, 0], 0.29],
  [[2.4, 2.25, 4.75], [0.05, 1.28, 0.02], 0.25],
  [[2.66, 6.81, 6.05], [0.04, 0.30, 0.19], 0.27],
  [[1.88, 3.36, 6.75], [0.11, 0.91, 0.13], 0.21],
  [[1.05, 2.64, 7.7], [0.2, 1.28, 0.12], 0.21],
];

export function createGemScene(canvas, { qrUrl, dashboardUrl, mobile: startMobile = matchMedia('(hover: none) and (pointer: coarse)').matches } = {}) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: !startMobile, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.transmissionResolutionScale = 0.72;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(39, 1, 0.12, 40);
  let alive = true;

  const spot = new T.SpotLight('#dbe8ff', 65, 15, 0.48, 0.6, 2);
  spot.position.set(0.4, 5.5, -1.5);
  spot.target.position.set(0, 0.7, 0.15);
  const rim = new T.DirectionalLight('#9383ff', 2.9);
  rim.position.set(-2.7, 3.1, -4.0);
  const warm = new T.DirectionalLight('#ffd5a4', 3.25);
  warm.position.set(3, 4.6, 3.5);
  const source = new T.PointLight('#cdd9ff', 5.7, 5.2, 2);
  source.position.set(0.1, 1.45, 0.4);
  scene.add(new T.HemisphereLight('#cad6ff', '#21172e', 1.45), spot, spot.target, rim, warm, source);

  // Painterly HDR studio strips for facet reflections, built without an asset download.
  let environment;
  let lightProbe;
  const studioWidth = 128, studioHeight = 64;
  const studioPixels = new Float32Array(studioWidth * studioHeight * 4);
  for (let j = 0; j < studioHeight; j++) for (let i = 0; i < studioWidth; i++) {
    const u = i / studioWidth, v = j / studioHeight;
    const gaussian = (x, y, sx, sy) => {
      const dx = (u - x) / sx, dy = (v - y) / sy;
      return Math.exp(-(dx * dx + dy * dy));
    };
    const strip = gaussian(0.24, 0.34, 0.026, 0.20) * 6.1;
    const bank = gaussian(0.64, 0.41, 0.08, 0.125) * 4.0;
    const spot = gaussian(0.49, 0.16, 0.13, 0.045) * 4.7;
    const blue = gaussian(0.86, 0.54, 0.073, 0.18) * 2.14;
    const n = (j * studioWidth + i) * 4;
    studioPixels[n] = 0.012 + strip * 0.82 + bank * 1.0 + spot * 0.95 + blue * 0.35;
    studioPixels[n + 1] = 0.016 + strip * 0.91 + bank * 0.68 + spot * 0.97 + blue * 0.45;
    studioPixels[n + 2] = 0.024 + strip + bank * 0.42 + spot + blue;
    studioPixels[n + 3] = 1;
  }
  try {
    lightProbe = new T.DataTexture(studioPixels, studioWidth, studioHeight, T.RGBAFormat, T.FloatType);
    lightProbe.mapping = T.EquirectangularReflectionMapping;
    lightProbe.needsUpdate = true;
    const pmrem = new T.PMREMGenerator(renderer);
    environment = pmrem.fromEquirectangular(lightProbe);
    scene.environment = environment.texture;
    pmrem.dispose();
  } catch {
    lightProbe?.dispose();
  }

  const stone = new T.Group();
  scene.add(stone);
  const cloud = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: '#b7b5ff', size: 0.019, transparent: true, opacity: 0.42, depthWrite: false, blending: T.AdditiveBlending }));
  const dust = [];
  for (let i = 0; i < 95; i++) {
    const angle = i * 2.399963;
    const radius = 1.72 + 3.65 * ((i * 29 % 93) / 93);
    dust.push(Math.cos(angle) * radius, 0.08 + (i * 17 % 89) / 40, Math.sin(angle) * radius);
  }
  cloud.geometry.setAttribute('position', new T.Float32BufferAttribute(dust, 3));
  scene.add(cloud);

  const gemColor = new T.Color();
  const palette = ['#eff5ff', '#778cbb', '#a8cbef', '#e8ddff', '#fbfdff', '#8e91c4', '#fff2d9', '#e0e9fd'];
  const points = [], colors = [];
  const ring = (radius, height, offset = 0) => Array.from({ length: 16 }, (_, i) => {
    const a = (i + offset) * turn / 16;
    return new T.Vector3(Math.cos(a) * radius, height, Math.sin(a) * radius);
  });
  const table = ring(0.62, 0.58, 0.5);
  const star = ring(1.08, 0.35, 0.13);
  const girdle = ring(1.42, 0.07);
  const lower = ring(1.40, -0.03);
  const pavilion = ring(0.88, -0.43, 0.5);
  const culet = new T.Vector3(0, -1.17, 0);
  const center = new T.Vector3(0, 0.58, 0);
  function triangle(a, b, c, i) {
    const midpoint = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (normal.dot(midpoint) < 0) [b, c] = [c, b];
    gemColor.set(palette[i % palette.length]);
    for (const v of [a, b, c]) {
      points.push(v.x, v.y, v.z);
      colors.push(gemColor.r, gemColor.g, gemColor.b);
    }
  }
  for (let i = 0; i < 16; i++) {
    const n = (i + 1) % 16;
    triangle(center, table[n], table[i], 0);
    triangle(table[i], table[n], star[i], i * 3 + 1);
    triangle(star[i], table[n], star[n], i * 9 + 2);
    triangle(star[i], star[n], girdle[n], i * 3 + 3);
    triangle(girdle[i], star[i], girdle[n], i * 11 + 4);
    triangle(girdle[i], girdle[n], lower[n], i + 5);
    triangle(girdle[i], lower[n], lower[i], i + 5);
    triangle(lower[i], lower[n], pavilion[i], i * 9 + 4);
    triangle(pavilion[i], lower[n], pavilion[n], i * 3 + 7);
    triangle(pavilion[i], pavilion[n], culet, i * 11 + 5);
  }
  const gemGeometry = new T.BufferGeometry();
  gemGeometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  gemGeometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  gemGeometry.computeVertexNormals();
  const gem = new T.Mesh(gemGeometry, new T.MeshPhysicalMaterial({
    color: '#f3f8ff', vertexColors: true, metalness: 0.30, roughness: 0.075,
    transmission: startMobile ? 0 : 0.24, thickness: 0.74, ior: 2.39, dispersion: startMobile ? 0 : 0.10,
    clearcoat: 1, clearcoatRoughness: 0.055, envMapIntensity: 1.45,
  }));
  gem.frustumCulled = false;
  const wiring = new T.LineSegments(new T.EdgesGeometry(gemGeometry, 18), new T.LineBasicMaterial({
    color: '#d9e8ff', transparent: true, opacity: 0.23, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  stone.add(gem, wiring);

  function canvasTexture(w, h, paint) {
    const sheet = document.createElement('canvas');
    sheet.width = w;
    sheet.height = h;
    const ctx = sheet.getContext('2d');
    paint(ctx, w, h);
    const texture = new T.CanvasTexture(sheet);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  const starLight = canvasTexture(128, 128, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.054, '#dbe7ff');
    gradient.addColorStop(0.16, '#a4caff72');
    gradient.addColorStop(0.6, '#7154ff13');
    gradient.addColorStop(1, '#7357ff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f1f5ffd0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(11, 64); ctx.lineTo(117, 64);
    ctx.moveTo(64, 11); ctx.lineTo(64, 117);
    ctx.stroke();
  });
  const glints = [[0.69, 0.40, 0.65], [-0.55, 0.49, 0.43], [0.09, 0.13, 1.40], [0.91, -0.21, 0.59]].map((position, i) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: starLight, color: '#edf3ff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, rotation: i * 0.43, toneMapped: false }));
    sprite.position.set(...position);
    stone.add(sprite);
    return sprite;
  });

  const black = new T.MeshStandardMaterial({ color: '#1b1821', roughness: 0.48, metalness: 0.54 });
  const ringMetal = new T.MeshStandardMaterial({ color: '#66627b', roughness: 0.32, metalness: 0.56 });
  const gold = new T.MeshStandardMaterial({ color: '#b88965', roughness: 0.34, metalness: 0.45 });
  const station = new T.Group();
  scene.add(station);
  function disc(radius, depth, y, material) {
    const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius + 0.055, depth, 80), material);
    mesh.position.y = y;
    station.add(mesh);
  }
  disc(2.31, 0.12, -0.082, black);
  disc(2.16, 0.045, 0.02, ringMetal);
  disc(2.01, 0.05, 0.065, black);
  const floorLight = new T.Mesh(new T.RingGeometry(2.27, 2.285, 90), new T.MeshBasicMaterial({ color: '#8774b2', transparent: true, opacity: 0.52, side: T.DoubleSide, depthWrite: false }));
  floorLight.rotation.x = -pi / 2;
  floorLight.position.y = -0.066;
  scene.add(floorLight);
  const fog = new T.Mesh(new T.PlaneGeometry(11, 11), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    uniforms: { heat: { value: 0.7 } },
    vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 v; uniform float heat; void main(){float d=length(v-.5)*2.; gl_FragColor=vec4(.34,.25,.66,pow(max(0.,1.-d),2.15)*heat);}',
  }));
  fog.rotation.x = -pi / 2;
  fog.position.y = -0.142;
  scene.add(fog);

  function plane(parent, w, h, at, material) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material);
    mesh.position.set(...at);
    parent.add(mesh);
    return mesh;
  }
  function rect(parent, w, h, depth, at, material) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, depth), material);
    mesh.position.set(...at);
    parent.add(mesh);
    return mesh;
  }
  function paper(parent, coordinates, z, material, edge) {
    const shape = new T.Shape();
    for (const [i, [x, y]] of coordinates.entries()) i ? shape.lineTo(x, y) : shape.moveTo(x, y);
    shape.closePath();
    const geometry = new T.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.003, bevelSegments: 1 });
    geometry.translate(0, 0, -0.009);
    const mesh = new T.Mesh(geometry, [material, edge]);
    mesh.position.z = z;
    parent.add(mesh);
  }

  const data = canvas.dataset;
  const packet = data.packetId || 'DEMO-EM-001';
  const variety = data.packetStone || 'Sample emerald';
  const weight = data.packetWeight || '4.75 ct';
  const pieces = data.packetPieces || '2';
  const box = data.packetBox || 'Demo Box';
  const maps = new Set();
  const image = new T.TextureLoader();
  function attachImage(url, mesh) {
    if (!url) return;
    let candidate;
    try { candidate = new URL(url, location.href); } catch { return; }
    if (candidate.origin !== location.origin || !['http:', 'https:'].includes(candidate.protocol)) return;
    const texture = image.load(candidate.href, (loaded) => {
      if (!alive) return;
      loaded.colorSpace = T.SRGBColorSpace;
      loaded.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      mesh.material.map = loaded;
      mesh.material.needsUpdate = true;
      schedule();
    }, undefined, () => {});
    maps.add(texture);
  }
  const imageMat = (map) => new T.MeshBasicMaterial({ color: 0xffffff, map, toneMapped: false, side: T.DoubleSide });
  const printTexture = canvasTexture(682, 358, (ctx, w, h) => {
    ctx.fillStyle = '#f6eddb'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#61503b'; ctx.font = '600 22px monospace'; ctx.fillText('GEM-VAULT  /  SAMPLE', 35, 59);
    ctx.fillStyle = '#141225'; ctx.font = 'bold 53px sans-serif'; ctx.fillText(packet, 35, 144, w - 60);
    ctx.fillStyle = '#6e655f'; ctx.font = '24px sans-serif'; ctx.fillText('Storage box identification', 35, 203);
    ctx.fillStyle = '#766a5a'; ctx.fillRect(35, 252, w - 70, 2);
    ctx.font = '20px monospace'; ctx.fillText(`PACKET  •  ${weight.toUpperCase()}  •  ${pieces} STONES`, 35, 307, w - 60);
  });
  const qrFallback = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#fff9eb'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#aa9bb2'; ctx.lineWidth = 4;
    ctx.strokeRect(49, 49, w - 98, h - 98);
    ctx.fillStyle = '#302a40'; ctx.textAlign = 'center'; ctx.font = 'bold 32px monospace';
    ctx.fillText('PACKET LABEL', 256, 242);
    ctx.font = '24px monospace'; ctx.fillText(packet, 256, 291, 430);
  });
  const qrMat = imageMat(qrFallback);
  const envelope = new T.Group();
  scene.add(envelope);
  const sheet = new T.MeshStandardMaterial({ color: '#e3c4a0', roughness: 0.92 });
  const crease = new T.MeshStandardMaterial({ color: '#c6a382', roughness: 0.91 });
  const fold = new T.MeshStandardMaterial({ color: '#d6b894', roughness: 0.91 });
  const flapMaterial = new T.MeshStandardMaterial({ color: '#e8caab', roughness: 0.90 });
  rect(envelope, 3.57, 2.11, 0.038, [0, 0, -0.018], sheet);
  rect(envelope, 3.45, 1.98, 0.021, [0, 0, 0.016], flapMaterial);
  for (const direction of [-1, 1]) {
    rect(envelope, 0.034, 2.045, 0.29, [direction * 1.758, 0, 0.15], fold);
    rect(envelope, 3.52, 0.032, 0.29, [0, direction * 1.022, 0.15], fold);
  }
  const contact = plane(envelope, 0.92, 0.79, [0.034, 0.065, 0.028], new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 p; uniform float strength; void main(){float d=length((p-.5)*2.); gl_FragColor=vec4(.112,.058,.041,pow(max(0.,1.-d),1.75)*strength);}',
  }));
  const leftFold = new T.Group();
  const rightFold = new T.Group();
  const bottomFold = new T.Group();
  leftFold.position.set(-1.77, 0, 0.309);
  rightFold.position.set(1.77, 0, 0.312);
  bottomFold.position.set(0, -1.038, 0.332);
  paper(leftFold, [[0, -1.03], [0, 0.98], [1.53, 0.57], [1.55, -0.57]], 0, fold, crease);
  paper(rightFold, [[0, -1.03], [0, 0.98], [-1.53, 0.57], [-1.55, -0.57]], 0, fold, crease);
  paper(bottomFold, [[-1.77, 0], [1.77, 0], [1.24, 1.24], [-1.24, 1.24]], 0, sheet, crease);
  envelope.add(leftFold, rightFold, bottomFold);
  const flap = new T.Group();
  flap.position.set(0, 1.038, 0.350);
  paper(flap, [[-1.77, 0], [1.77, 0], [0.94, -1.12], [-0.94, -1.12]], 0, flapMaterial, crease);
  envelope.add(flap);
  const sticker = new T.Group();
  sticker.position.set(0.045, -0.17, 0.372);
  plane(sticker, 2.94, 0.87, [0, 0, 0], new T.MeshBasicMaterial({ color: '#f6eddb', toneMapped: false, side: T.DoubleSide }));
  plane(sticker, 2.03, 0.87, [-0.42, 0, 0.004], imageMat(printTexture));
  const packageQR = plane(sticker, 0.76, 0.76, [1.013, 0, 0.005], qrMat);
  envelope.add(sticker);

  const scan = new T.Group();
  scene.add(scan);
  const lucent = new T.MeshBasicMaterial({ color: '#c8a8ff', transparent: true, opacity: 0.89, toneMapped: false, depthWrite: false });
  rect(scan, 1.29, 1.29, 0.044, [-0.98, 0, -0.024], gold);
  plane(scan, 1.19, 1.19, [-0.98, 0, 0.003], qrMat);
  const beam = rect(scan, 1.39, 0.019, 0.014, [-0.98, 0, 0.014], lucent);
  const details = canvasTexture(851, 570, (ctx, w, h) => {
    ctx.fillStyle = '#1c172b'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#997eaa'; ctx.lineWidth = 3; ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#d7b8ef'; ctx.font = '34px monospace'; ctx.fillText('LOCAL PACKET LOOKUP', 42, 80);
    ctx.fillStyle = '#fff4e7'; ctx.font = 'bold 65px sans-serif'; ctx.fillText(packet, 42, 178, w - 84);
    ctx.fillStyle = '#d1b9ac'; ctx.font = '42px sans-serif'; ctx.fillText(variety, 42, 252, w - 84);
    ctx.strokeStyle = '#6c5a82'; ctx.beginPath(); ctx.moveTo(42, 303); ctx.lineTo(w - 42, 303); ctx.stroke();
    ctx.fillStyle = '#c6acca'; ctx.font = '30px monospace'; ctx.fillText('NET WEIGHT', 42, 378); ctx.fillText('PIECES', 494, 378);
    ctx.fillStyle = '#fff4e7'; ctx.font = 'bold 55px sans-serif'; ctx.fillText(weight, 42, 458); ctx.fillText(pieces, 494, 458);
    ctx.fillStyle = '#a992af'; ctx.font = '24px monospace'; ctx.fillText(`${box.toUpperCase()}  /  SAMPLE INVENTORY`, 42, 524, w - 84);
  });
  const scanCard = plane(scan, 2.19, 1.46, [0.88, 0, 0.002], imageMat(details));
  attachImage(qrUrl || data.qrUrl, packageQR);

  const dashboard = new T.Group();
  scene.add(dashboard);
  const dashboardFallback = canvasTexture(980, 560, (ctx, w, h) => {
    ctx.fillStyle = '#211a2d'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#292039'; ctx.fillRect(0, 0, w, 94);
    ctx.fillStyle = '#f4ddc3'; ctx.font = 'bold 46px sans-serif'; ctx.fillText('Gem-Vault inventory', 46, 64);
    ctx.fillStyle = '#bdaaed'; ctx.font = '25px monospace'; ctx.fillText('LOCAL DEMO RECORD', 46, 158);
    ctx.strokeStyle = '#5a4b71'; ctx.strokeRect(46, 196, w - 92, 180);
    ctx.fillStyle = '#f2e5f2'; ctx.font = 'bold 43px sans-serif'; ctx.fillText(packet, 74, 270, w - 140);
    ctx.fillStyle = '#bca9b9'; ctx.font = '29px sans-serif'; ctx.fillText(`${variety} · ${weight} · ${pieces} stone${pieces === '1' ? '' : 's'}`, 74, 327, w - 140);
    ctx.fillStyle = '#c7a389'; ctx.font = '23px monospace'; ctx.fillText('COST FIELDS LOCKED', 46, 466);
  });
  rect(dashboard, 5.04, 2.88, 0.16, [0, 0, -0.1], ringMetal);
  rect(dashboard, 4.95, 2.79, 0.024, [0, 0, -0.011], black);
  const dashboardFace = plane(dashboard, 4.80, 2.72, [0, 0, 0.006], imageMat(dashboardFallback));
  attachImage(dashboardUrl || data.dashboardUrl, dashboardFace);
  for (const x of [-2.36, 2.36]) for (const y of [-1.29, 1.29]) {
    rect(dashboard, 0.14, 0.017, 0.022, [x, y, 0.023], gold);
    rect(dashboard, 0.017, 0.14, 0.022, [x, y, 0.023], gold);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const prefs = { progress: 0, chapter: 0, local: 0, paused: false, mobile: startMobile, active: true };
  const eye = new T.Vector3();
  const target = new T.Vector3();
  const pocketPoint = new T.Vector3();
  const pointer = new T.Vector2();
  const pointerNow = new T.Vector2();
  let frame = 0, previous = 0, time = 0, livingView = true;
  let width = 0, height = 0, dpr = 0;
  const eventControl = new AbortController();
  const listener = { passive: true, signal: eventControl.signal };

  function draw(now) {
    frame = 0;
    if (!alive || !livingView || !prefs.active || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    const w = Math.round(bounds.width), h = Math.round(bounds.height);
    if (!w || !h) return;
    const mobile = prefs.mobile || w / h < 0.87;
    const scale = Math.min(devicePixelRatio || 1, mobile ? 0.87 : 1.36, 1770 / w);
    if (w !== width || h !== height || dpr !== scale) {
      width = w; height = h; dpr = scale;
      renderer.setPixelRatio(scale);
      renderer.setSize(w, h, false);
    }
    const calm = prefs.paused || reduced.matches || mobile;
    const dt = previous && !calm ? Math.min(0.062, (now - previous) / 1000) : 0;
    previous = now;
    time += dt;
    if (calm) pointerNow.set(0, 0);
    else pointerNow.lerp(pointer, 1 - Math.exp(-7.0 * dt));

    const p = prefs.progress;
    const step = Math.min(3, Math.floor(p * 4));
    const section = ease(p * 4 - step);
    const [a, b] = [views[step], views[step + 1]];
    eye.set(...a[0].map((v, i) => blend(v, b[0][i], section)));
    target.set(...a[1].map((v, i) => blend(v, b[1][i], section)));
    if (mobile) {
      const packFraming = between(0.33, 0.49, p) * (1 - between(0.62, 0.75, p));
      const scanFraming = between(0.64, 0.81, p) * 0.15;
      const vaultFraming = between(0.83, 0.99, p) * 0.16;
      eye.sub(target).multiplyScalar(1.16 + packFraming * 0.34 + scanFraming + vaultFraming).add(target);
    }
    eye.x += pointerNow.x * 0.24;
    eye.y -= pointerNow.y * 0.21;
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.aspect = w / h;
    camera.fov = mobile ? 53 : 39;
    camera.updateProjectionMatrix();
    if (mobile) camera.projectionMatrix.elements[9] += 0.28;
    else camera.projectionMatrix.elements[8] -= blend(a[2], b[2], section) * clamp((w / h - 0.75) / 0.57);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const wrapIn = between(0.32, 0.47, p);
    const wrapAway = between(0.71, 0.92, p);
    const liftForScan = between(0.642, 0.751, p);
    envelope.visible = p > 0.32 && p < 0.92;
    envelope.position.set(0.11 - 0.67 * wrapAway, 0.16 + 0.31 * liftForScan - 0.38 * wrapAway, blend(-0.56, 0.18, wrapIn) - 1.31 * wrapAway);
    envelope.rotation.set(blend(-pi / 2 + 0.03, -0.81, liftForScan), blend(-0.06, -0.20, liftForScan), blend(-0.05, -0.12, liftForScan));
    envelope.scale.setScalar(blend(0.035, 1.0, wrapIn) * (1 - 0.99 * wrapAway));
    leftFold.rotation.y = blend(-pi + 0.055, 0, between(0.514, 0.584, p));
    rightFold.rotation.y = blend(pi - 0.055, 0, between(0.528, 0.601, p));
    bottomFold.rotation.x = blend(pi - 0.055, 0, between(0.554, 0.622, p));
    flap.rotation.x = blend(-pi + 0.055, 0, between(0.582, 0.65, p));
    sticker.scale.setScalar(between(0.637, 0.667, p));

    // The gem stays a single mesh. Its final trajectory is relative to the folding paper.
    const approach = between(0.36, 0.481, p);
    const insertion = between(0.453, 0.561, p);
    const resizeGem = between(0.366, 0.504, p);
    pocketPoint.set(0.04, blend(0.31, 0.065, insertion), blend(0.97, 0.229, insertion));
    envelope.localToWorld(pocketPoint);
    stone.visible = p < 0.647;
    stone.scale.setScalar(blend(1, 0.167, resizeGem));
    stone.position.set(0, 1.42 + Math.sin(time * 1.35) * 0.058, 0).lerp(pocketPoint, approach);
    stone.rotation.set(blend(-0.1, 0.018, approach), blend(time * 0.34 + p * 4.1, 1.28, approach), blend(-0.11, 0.018, approach));
    contact.material.uniforms.strength.value = approach * blend(0.16, 0.61, insertion);
    glints.forEach((sprite, i) => {
      const pulse = calm ? (i ? 0.46 : 0.88) : 0.23 + 0.77 * Math.max(0, Math.sin(i * 1.89 + time * (2.1 + 0.24 * i))) ** 3;
      sprite.material.opacity = pulse * (1 - approach * 0.82) * (1 - insertion);
      sprite.material.rotation = time * 0.087 + i * 1.15;
      sprite.scale.setScalar(0.42 + pulse * 0.48 + between(0.08, 0.27, p) * (1 - approach) * 0.16);
    });
    source.intensity = blend(7.1, 2.0, approach) * (0.88 + 0.12 * Math.cos(time * 2.57));
    cloud.rotation.y = time * 0.043;
    fog.material.uniforms.heat.value = 0.48 + between(0.08, 0.27, p) * (1 - approach) * 0.20;

    const readIn = between(0.685, 0.761, p), readAway = between(0.83, 0.95, p);
    scan.visible = p > 0.685 && p < 0.95;
    scan.position.set(0.16 + readAway * 0.63, 0.92 + readIn * 0.65, 0.63 - readAway);
    scan.rotation.y = -0.19 + readAway * 0.26;
    scan.scale.setScalar((0.4 + 0.60 * readIn) * (1 - 0.78 * readAway));
    const readComplete = between(0.69, 0.759, p);
    scanCard.visible = p > 0.69;
    scanCard.scale.setScalar(Math.max(0.001, readComplete));
    beam.position.y = calm ? blend(0.54, -0.43, readIn) : Math.sin(time * 4.3 + p * 17) * 0.57;
    lucent.opacity = 0.48 + 0.35 * (1 - readComplete);

    const boardIn = between(0.80, 1.0, p);
    dashboard.visible = p > 0.80;
    dashboard.position.set(0.31, blend(0.22, 1.74, boardIn), blend(-0.93, -0.16, boardIn));
    dashboard.rotation.set(blend(-0.47, 0.025, boardIn), blend(0.35, -0.11, boardIn), 0);
    dashboard.scale.setScalar(0.42 + boardIn * 0.58);
    renderer.render(scene, camera);
    if (canvas.dataset.ready !== 'true') canvas.dataset.ready = 'true';
    if (!calm) schedule();
  }

  function schedule() {
    if (!frame && alive && prefs.active && livingView && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function update(options = {}) {
    if (Number.isFinite(options.chapter)) prefs.chapter = Math.max(0, Math.min(4, Math.trunc(options.chapter)));
    if (Number.isFinite(options.local)) prefs.local = clamp(options.local);
    if (Number.isFinite(options.progress)) prefs.progress = clamp(options.progress);
    else if (Number.isFinite(options.chapter) || Number.isFinite(options.local)) prefs.progress = clamp((prefs.chapter + prefs.local) / 4);
    for (const key of ['paused', 'mobile', 'active']) {
      if (typeof options[key] !== 'boolean' || prefs[key] === options[key]) continue;
      prefs[key] = options[key];
      previous = 0;
    }
    schedule();
  }

  canvas.parentElement?.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || prefs.mobile || prefs.paused || reduced.matches) return;
    const box = canvas.getBoundingClientRect();
    pointer.set(2 * clamp((e.clientX - box.left) / Math.max(1, box.width)) - 1, 2 * clamp((e.clientY - box.top) / Math.max(1, box.height)) - 1);
  }, listener);
  canvas.parentElement?.addEventListener('pointerleave', () => pointer.set(0, 0), listener);
  canvas.addEventListener('webglcontextlost', () => { alive = false; delete canvas.dataset.ready; }, listener);
  document.addEventListener('visibilitychange', () => { previous = 0; schedule(); }, listener);
  reduced.addEventListener('change', () => { previous = 0; schedule(); }, listener);
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
  resize?.observe(canvas);
  if (!resize) window.addEventListener('resize', schedule, listener);
  const intersection = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
    livingView = entry.isIntersecting;
    previous = 0;
    schedule();
  });
  intersection?.observe(canvas);

  function destroy() {
    alive = false;
    cancelAnimationFrame(frame);
    delete canvas.dataset.ready;
    eventControl.abort();
    intersection?.disconnect();
    resize?.disconnect();
    const materials = new Set(), geometries = new Set();
    scene.traverse((node) => {
      if (node.geometry) geometries.add(node.geometry);
      if (node.material) (Array.isArray(node.material) ? node.material : [node.material]).forEach((material) => materials.add(material));
    });
    materials.forEach((material) => {
      if (material.map) maps.add(material.map);
      material.dispose();
    });
    for (const map of [starLight, printTexture, qrFallback, details, dashboardFallback]) maps.add(map);
    maps.forEach((map) => map.dispose());
    geometries.forEach((geometry) => geometry.dispose());
    lightProbe?.dispose();
    environment?.dispose();
    renderer.dispose();
  }

  schedule();
  return { update, destroy };
}
