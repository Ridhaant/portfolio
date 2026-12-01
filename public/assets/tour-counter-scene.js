import * as T from './vendor/vanta-three.js';

const clamp = (value, start = 0, end = 1) => Math.max(start, Math.min(end, value));
const mix = (a, b, ratio) => a + (b - a) * ratio;
const ease = (x) => x * x * (3 - 2 * x);

const POS_SHOTS = [
  { eye: [3.4, 3.45, 6.1], look: [-0.56, 0.64, 0.3], shift: 0.29 },
  { eye: [2.55, 2.35, 5.25], look: [0.12, 0.86, 0], shift: 0.28 },
  { eye: [4.42, 2.65, 4.55], look: [1.30, 0.76, 0.42], shift: 0.26 },
  { eye: [4.0, 3.28, 5.65], look: [0.87, 0.79, 0.29], shift: 0.29 },
];

const KHET_SHOTS = [
  { eye: [3.3, 3.65, 6.6], look: [-0.45, 0.66, 0.23], shift: 0.32 },
  { eye: [2.30, 2.9, 5.52], look: [-0.04, 0.90, 0.18], shift: 0.31 },
  { eye: [3.25, 2.52, 4.7], look: [0.55, 1.03, 0.03], shift: 0.27 },
  { eye: [3.95, 2.85, 5.3], look: [1.03, 0.93, 0.46], shift: 0.29 },
];

const BLUEPRINT_SHOTS = [
  { eye: [3.25, 3.85, 6.9], look: [-0.98, 0.21, 0], shift: 0.29 },
  { eye: [2.85, 4.6, 5.7], look: [-0.23, 0.37, 0], shift: 0.28 },
  { eye: [4.28, 4.2, 5.9], look: [1.02, 0.37, 0], shift: 0.27 },
  { eye: [4.02, 4.55, 6.35], look: [0.37, 0.31, 0], shift: 0.29 },
];

function visualKit(scene) {
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const unitSphere = new T.SphereGeometry(1, 18, 14);
  const textures = new Set();

  function solid(color, metalness = 0.24, roughness = 0.49) {
    return new T.MeshStandardMaterial({ color, metalness, roughness });
  }

  function emissive(color, opacity = 1) {
    return new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, toneMapped: false });
  }

  function object(parent, geometry, surface, at, scale = [1, 1, 1]) {
    const mesh = new T.Mesh(geometry, surface);
    mesh.position.set(...at);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }

  function box(parent, dimensions, at, surface) {
    return object(parent, unitBox, surface, at, dimensions);
  }

  function sphere(parent, dimensions, at, surface) {
    return object(parent, unitSphere, surface, at, dimensions);
  }

  function cylinder(parent, top, bottom, length, at, surface, segments = 32) {
    return object(parent, new T.CylinderGeometry(top, bottom, length, segments), surface, at);
  }

  function slab(parent, w, d, h, at, surface, cut = 0.085) {
    const face = new T.Shape();
    const x = w / 2, z = d / 2;
    face.moveTo(-x + cut, -z);
    for (const [u, v] of [[x - cut, -z], [x, -z + cut], [x, z - cut], [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut]]) face.lineTo(u, v);
    face.closePath();
    const bevel = Math.min(0.034, h * 0.27);
    const geometry = new T.ExtrudeGeometry(face, { depth: h, steps: 1, bevelEnabled: true, bevelSegments: 2, bevelThickness: bevel, bevelSize: bevel, curveSegments: 1 });
    geometry.rotateX(-Math.PI / 2);
    return object(parent, geometry, surface, at);
  }

  function texture(w, h, paint) {
    const surface = document.createElement('canvas');
    surface.width = w;
    surface.height = h;
    const ctx = surface.getContext('2d');
    paint(ctx, w, h);
    const result = new T.CanvasTexture(surface);
    result.colorSpace = T.SRGBColorSpace;
    result.anisotropy = 4;
    textures.add(result);
    return result;
  }

  function panel(parent, dimensions, at, image, double = false) {
    const material = new T.MeshBasicMaterial({ map: image, toneMapped: false, side: double ? T.DoubleSide : T.FrontSide });
    return object(parent, new T.PlaneGeometry(...dimensions), material, at);
  }

  function line(ctx, value, x, y, size, color, weight = 600, family = 'system-ui, sans-serif') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function glow(color, size, at) {
    const material = new T.ShaderMaterial({
      uniforms: { color: { value: new T.Color(color) } },
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 color; varying vec2 v; void main(){float s=max(0.,1.-length((v-.5)*2.));gl_FragColor=vec4(color,pow(s,2.1)*.47);}',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    });
    const floor = object(scene, new T.PlaneGeometry(size * 1.52, size), material, at);
    floor.rotation.x = -Math.PI / 2;
  }

  function floor(gridColor, glowColor) {
    const grid = new T.GridHelper(21, 42, gridColor, gridColor);
    grid.position.y = -0.105;
    grid.material.transparent = true;
    grid.material.opacity = 0.17;
    grid.material.depthWrite = false;
    scene.add(grid);
    glow(glowColor, 9.3, [0, -0.093, 0]);
  }

  function moveTex(mesh, newMap) {
    if (mesh.material.map === newMap) return;
    mesh.material.map = newMap;
    mesh.material.needsUpdate = true;
  }

  return { solid, emissive, object, box, sphere, cylinder, slab, texture, panel, line, floor, moveTex, textures };
}

function posScene(scene, k) {
  const { solid, emissive, object, box, cylinder, slab, texture, panel, line, floor, moveTex } = k;
  const walnut = solid('#684132', 0.13, 0.67);
  const dark = solid('#1d1b21', 0.33, 0.51);
  const bronze = solid('#9d6041', 0.39, 0.42);
  const warm = solid('#d3a375', 0.52, 0.33);
  const steel = solid('#c7bdad', 0.72, 0.29);
  const skin = solid('#e8a24f', 0.06, 0.58);
  const fold = solid('#9e582b', 0.06, 0.55);
  const syrup = solid('#f0c975', 0.05, 0.65);
  const jade = emissive('#88f6b7');
  floor('#845f55', '#b8543e');

  slab(scene, 6.70, 3.74, 0.20, [0, 0, 0], walnut, 0.19);
  slab(scene, 6.63, 3.65, 0.041, [0, 0.20, 0], bronze, 0.20);
  box(scene, [5.74, 0.033, 0.039], [0, 0.12, 1.88], warm);
  for (const x of [-2.75, 2.75]) box(scene, [0.35, 0.063, 0.32], [x, -0.05, 1.23], dark);

  const scale = new T.Group();
  scale.position.set(-1.86, 0.25, 0.32);
  scene.add(scale);
  slab(scale, 2.09, 1.72, 0.18, [0, 0.03, 0], dark, 0.15);
  slab(scale, 1.91, 1.49, 0.10, [0, 0.214, -0.04], steel, 0.13);
  cylinder(scale, 0.77, 0.81, 0.070, [0, 0.363, -0.08], warm);
  cylinder(scale, 0.69, 0.72, 0.049, [0, 0.407, -0.08], steel);

  const modakGeometry = new T.LatheGeometry([[0, 0], [0.17, 0.012], [0.225, 0.08], [0.223, 0.15], [0.177, 0.229], [0.116, 0.31], [0.045, 0.38], [0, 0.426]].map(([x, y]) => new T.Vector2(x, y)), 24);
  for (const [i, point] of [[-0.33, 0.43, -0.17], [0.09, 0.43, -0.30], [0.33, 0.43, 0.03], [-0.12, 0.43, 0.18]].entries()) {
    object(scale, modakGeometry, i === 3 ? syrup : skin, point, [0.92, 0.85 + i * 0.045, 0.92]);
    for (let ridge = 0; ridge < 10; ridge++) {
      const a = ridge * Math.PI * 0.2 + i * 0.13;
      const [x, y, z] = point;
      const bead = k.sphere(scale, [0.017, 0.114, 0.018], [x + Math.cos(a) * 0.14, y + 0.18, z + Math.sin(a) * 0.14], fold);
      bead.rotation.z = Math.cos(a) * 0.39;
      bead.rotation.x = -Math.sin(a) * 0.39;
    }
  }

  box(scale, [1.31, 0.30, 0.032], [0, 0.166, 0.884], bronze);
  const readoutMaps = ['Ready', '500 g'].map((caption) => texture(384, 132, (ctx, w, h) => {
    ctx.fillStyle = '#0a211d'; ctx.fillRect(0, 0, w, h);
    line(ctx, 'NET WEIGHT', 24, 34, 20, '#a0c9b2', 600, 'monospace');
    line(ctx, caption, 21, 103, 56, '#95fec0', 700, 'monospace');
  }));
  const readout = panel(scale, [1.16, 0.24], [0, 0.165, 0.905], readoutMaps[1]);
  for (const x of [-0.86, 0.86]) box(scale, [0.09, 0.067, 0.04], [x, 0.157, 0.891], jade);

  const register = new T.Group();
  register.position.set(0.12, 0.42, -0.57);
  register.rotation.set(-0.17, -0.06, 0);
  scene.add(register);
  box(register, [1.92, 1.52, 0.13], [0, 0.95, 0], dark);
  box(register, [1.75, 1.35, 0.017], [0, 0.95, 0.071], bronze);
  slab(register, 1.16, 0.66, 0.095, [0, -0.16, 0.10], dark);

  const counterMaps = [
    ['RETAIL COUNTER', 'Malai modak', 'Ticket ready', 'Please weigh order'],
    ['WEIGHT PRICING', '500 g × ₹800 / kg', '₹400.00', 'Items + box = ₹950.00'],
    ['THERMAL RECEIPT', '21 Modak Box', '₹950.00', '80 mm print layout'],
    ['SHARE BILL', 'Printed / SMS / WhatsApp', '₹950.00', 'Client-side counter'],
  ].map(([head, item, total, note]) => texture(540, 420, (ctx, w, h) => {
    ctx.fillStyle = '#162522'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6c3828'; ctx.fillRect(0, 0, w, 70);
    line(ctx, head, 27, 47, 31, '#ffddaf', 700, 'monospace');
    line(ctx, item, 30, 142, 30, '#e3f2db');
    ctx.fillStyle = '#38534a'; ctx.fillRect(30, 174, 480, 3);
    line(ctx, total, 30, 282, 67, '#a4ffb9', 750);
    line(ctx, note, 30, 376, 32, '#cadacb', 600);
  }));
  const screen = panel(register, [1.72, 1.32], [0, 0.95, 0.086], counterMaps[0]);

  const printer = new T.Group();
  printer.position.set(1.91, 0.27, 0.43);
  scene.add(printer);
  slab(printer, 1.74, 1.44, 0.12, [0, 0.031, 0], dark, 0.15);
  slab(printer, 1.51, 1.28, 0.54, [0, 0.16, -0.04], dark, 0.16);
  slab(printer, 1.43, 1.19, 0.077, [0, 0.70, -0.025], bronze, 0.14);
  box(printer, [1.16, 0.054, 0.073], [0, 0.785, 0.227], dark);
  box(printer, [0.104, 0.028, 0.086], [0.63, 0.785, 0.42], jade);
  for (let i = 0; i < 4; i++) box(printer, [0.91, 0.016, 0.018], [0, 0.614 - i * 0.075, 0.618], warm);

  const receiptMap = texture(360, 664, (ctx, w, h) => {
    ctx.fillStyle = '#fff3d3'; ctx.fillRect(0, 0, w, h);
    const ink = '#2d261f';
    line(ctx, 'DARBAR POS', 27, 62, 42, ink, 750, 'monospace');
    line(ctx, 'SAMPLE COUNTER BILL', 29, 111, 24, ink, 650, 'monospace');
    for (const [text, y] of [['21 MODAK BOX', 195], ['MALAI MODAK · 500 g', 262], ['LUXURY BOX', 329]]) line(ctx, text, 29, y, 24, ink, 650, 'monospace');
    ctx.fillStyle = '#8a7766'; ctx.fillRect(30, 380, 300, 3);
    line(ctx, '₹950.00', 28, 483, 66, ink, 750);
    line(ctx, '80 mm receipt', 30, 550, 24, ink, 600, 'monospace');
    for (let i = 0; i < 18; i++) ctx.fillRect(29 + i * 8, 587, i % 3 ? 3 : 5, 25);
  });
  const receipt = panel(printer, [0.94, 1.72], [0, 0.79, 0.25], receiptMap, true);
  receipt.geometry.translate(0, 0.86, 0);
  receipt.rotation.x = -0.54;

  return (phase, clock, dashboard) => {
    const chapter = clamp(Math.round(phase), 0, 3);
    moveTex(screen, chapter === 3 && dashboard ? dashboard : counterMaps[chapter]);
    moveTex(readout, readoutMaps[chapter === 0 ? 0 : 1]);
    const length = mix(0.09, 0.94, ease(clamp((phase - 1.36) / 0.77)));
    receipt.scale.y = length;
    receipt.position.y = 0.785;
    receipt.rotation.x = -0.49 + 0.11 * Math.sin(clock * 0.75 + phase);
    receipt.visible = phase > 1.25;
  };
}

function khetScene(scene, k) {
  const { solid, box, sphere, slab, texture, panel, line, floor, moveTex } = k;
  const board = solid('#4d3b2c', 0.13, 0.69);
  const wood = solid('#92623c', 0.08, 0.72);
  const woodLight = solid('#b78953', 0.14, 0.66);
  const woodDark = solid('#654629', 0.10, 0.73);
  const metal = solid('#354d3b', 0.21, 0.39);
  const bezel = solid('#111f1b', 0.45, 0.32);
  const fruit = [solid('#d1483e', 0.06, 0.58), solid('#783447', 0.11, 0.46), solid('#d19b35', 0.09, 0.54)];
  const leaves = solid('#528247', 0.08, 0.71);
  const rootStem = solid('#b78869', 0.04, 0.75);
  const onionGeometry = new T.LatheGeometry([[0, -0.14], [0.08, -0.13], [0.136, -0.08], [0.149, -0.013], [0.129, 0.065], [0.076, 0.119], [0.037, 0.168], [0, 0.183]].map(([x, y]) => new T.Vector2(x, y)), 20);
  floor('#5b7656', '#568a41');
  slab(scene, 6.5, 3.68, 0.14, [0, 0.03, 0.05], board, 0.19);
  slab(scene, 6.41, 3.60, 0.046, [0, 0.19, 0.05], metal, 0.18);
  box(scene, [5.5, 0.033, 0.04], [0, 0.125, 1.91], woodLight);

  function crate(position, angle, type) {
    const group = new T.Group();
    group.position.set(...position);
    group.rotation.y = angle;
    scene.add(group);
    box(group, [1.43, 0.10, 1.06], [0, 0.055, 0], woodDark);
    for (const x of [-0.67, 0.67]) {
      for (const z of [-0.48, 0.48]) box(group, [0.102, 0.526, 0.102], [x, 0.289, z], wood);
      for (let i = 0; i < 3; i++) box(group, [0.074, 0.092, 0.95], [x, 0.11 + i * 0.143, 0], i % 2 ? wood : woodLight);
    }
    for (const z of [-0.49, 0.49]) {
      for (let i = 0; i < 3; i++) box(group, [1.30, 0.094, 0.065], [0, 0.11 + i * 0.143, z], i % 2 ? wood : woodLight);
    }
    for (let i = 0; i < 8; i++) {
      const x = -0.45 + (i % 4) * 0.289;
      const z = -0.23 + Math.floor(i / 4) * 0.43;
      const y = 0.32 + 0.039 * Math.sin(i * 5.1);
      const dimensions = type === 2 ? [0.172, 0.18, 0.14] : [0.146, 0.142 + (type === 1 ? 0.022 : 0), 0.146];
      const crop = type === 1 ? k.object(group, onionGeometry, fruit[type], [x, y, z]) : sphere(group, dimensions, [x, y, z], fruit[type]);
      crop.rotation.z = Math.sin(i * 0.6) * 0.29;
      const stem = sphere(group, [0.033, 0.026, 0.032], [x, y + dimensions[1] - 0.009, z], type === 1 ? rootStem : leaves);
      stem.rotation.z = i * 0.47;
    }
    return group;
  }

  const tomatoes = crate([-2.12, 0.25, 0.62], -0.12, 0);
  const onions = crate([-0.68, 0.25, 0.63], 0.09, 1);
  const mangoes = crate([-1.41, 0.25, -0.69], -0.18, 2);

  const device = new T.Group();
  device.position.set(1.01, 0.28, -0.17);
  device.rotation.set(-0.16, -0.15, 0);
  scene.add(device);
  slab(device, 1.21, 0.76, 0.082, [0, 0.01, 0.12], woodDark);
  box(device, [1.52, 2.0, 0.127], [0, 1.04, 0], bezel);
  box(device, [1.41, 1.86, 0.024], [0, 1.044, 0.071], metal);

  const portalMaps = Array.from({ length: 4 }, (_, i) => texture(448, 590, (ctx, w, h) => {
    ctx.fillStyle = '#f0ecda'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#203f2a'; ctx.fillRect(0, 0, w, 84);
    line(ctx, 'KHETSETU', 24, 54, 36, '#eaf5db', 780);
    line(ctx, 'EN / हि', 323, 50, 26, '#cae7ad', 700);
    const ink = '#213a27';
    if (i < 2) {
      line(ctx, i === 0 ? 'Produce catalogue' : 'लाल प्याज़ · Red onion', 24, 146, 34, ink, 760);
      const colours = ['#cf5845', '#974b51', '#d6ac3b'];
      for (let row = 0; row < 3; row++) {
        const y = 188 + row * 105;
        ctx.fillStyle = row === 1 && i === 1 ? '#d5e6ba' : '#e5dfc9'; ctx.fillRect(23, y, 402, 86);
        ctx.fillStyle = colours[row]; ctx.beginPath(); ctx.arc(66, y + 43, 23, 0, Math.PI * 2); ctx.fill();
        line(ctx, ['Tomato', 'Red onion', 'Mango'][row], 109, y + 53, 27, ink, 630);
      }
      line(ctx, i === 0 ? 'Browse crops in English or Hindi' : 'Crop selected · Request quote', 24, 551, 24, ink, 620);
    } else if (i === 2) {
      line(ctx, 'Request a quote', 24, 146, 40, ink, 760);
      for (const [n, text] of ['Crop: Red onion', 'Quantity: 500 kg', 'Delivery area: sample'].entries()) {
        ctx.fillStyle = '#dfdfc8'; ctx.fillRect(24, 184 + n * 78, 398, 63);
        line(ctx, text, 42, 225 + n * 78, 27, ink, 620);
      }
      ctx.fillStyle = '#315f39'; ctx.fillRect(24, 454, 398, 76);
      line(ctx, 'Save local request', 56, 504, 31, '#f5f6e2', 740);
    } else {
      line(ctx, 'Quote receipt', 24, 146, 41, ink, 760);
      line(ctx, 'KS-SAMPLE', 24, 228, 45, '#52713d', 750, 'monospace');
      line(ctx, 'Red onion · 500 kg', 24, 302, 27, ink, 620);
      line(ctx, 'Saved in your browser', 24, 359, 27, ink, 680);
      line(ctx, 'Static preview', 24, 549, 24, ink, 600);
    }
  }));
  const ui = panel(device, [1.35, 1.81], [0, 1.045, 0.087], portalMaps[0]);

  const receipt = new T.Group();
  scene.add(receipt);
  const quote = texture(390, 502, (ctx, w, h) => {
    ctx.fillStyle = '#f8f0d5'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#365439'; ctx.fillRect(0, 0, w, 68);
    const groups = [['REQUEST SAVED', 115, 32], ['KS-SAMPLE', 191, 54], ['Red onion', 259, 37], ['500 kg · Sample quote', 308, 25], ['LOCAL BROWSER', 441, 28]];
    line(ctx, 'KHETSETU', 26, 49, 34, '#dbe8c7', 720);
    for (const [value, y, size] of groups) line(ctx, value, 26, y, size, '#2a4d30', 690);
    ctx.fillStyle = '#84966d'; ctx.fillRect(26, 343, 337, 2);
  });
  box(receipt, [1.20, 1.53, 0.027], [0, 0, 0], woodLight);
  panel(receipt, [1.17, 1.50], [0, 0, 0.02], quote, true);

  return (phase, clock, dashboard) => {
    const chapter = clamp(Math.round(phase), 0, 3);
    moveTex(ui, chapter === 3 && dashboard ? dashboard : portalMaps[chapter]);
    const picked = ease(clamp(1 - Math.abs(phase - 1.15) * 0.94));
    onions.position.y = 0.25 + 0.32 * picked;
    onions.rotation.x = -0.11 * picked;
    tomatoes.position.x = -2.12 - 0.21 * picked;
    mangoes.position.z = -0.69 - 0.11 * picked;
    const rise = ease(clamp((phase - 2.26) / 0.64));
    receipt.visible = rise > 0.01;
    receipt.position.set(2.25 + 0.13 * rise, 0.36 + 0.81 * rise + Math.sin(clock * 1.1) * 0.027 * rise, 0.70);
    receipt.rotation.set(-0.18, -0.27 + rise * 0.12, 0.19 - rise * 0.08);
    receipt.scale.setScalar(mix(0.58, 1.08, rise));
  };
}

function blueprintScene(scene, k) {
  const { solid, emissive, box, slab, texture, panel, line, floor } = k;
  const frame = solid('#51476c', 0.39, 0.45);
  const dark = solid('#1d2033', 0.36, 0.47);
  const violet = emissive('#a895ee');
  const light = emissive('#e8d3ff');
  floor('#675883', '#7260b9');

  const layout = [
    ['INPUT', 'Saved criteria', -2.4, 0.03],
    ['QUEUE', 'Worker dispatch', -0.71, 0.03],
    ['MATCH', 'Provider fallback', 1.02, -0.74],
    ['LEDGER', 'Review + dedup', 2.68, 0.61],
  ];
  const boards = [];
  for (const [label, detail, x, z] of layout) {
    const group = new T.Group();
    scene.add(group);
    group.position.set(x, 0.03, z);
    slab(group, 1.48, 1.18, 0.065, [0, 0, 0], frame, 0.18);
    slab(group, 1.33, 1.04, 0.25, [0, 0.08, 0], dark, 0.11);
    box(group, [1.07, 0.017, 0.027], [0, 0.383, 0.43], violet);
    const map = texture(420, 185, (ctx, w, h) => {
      ctx.fillStyle = '#251d38'; ctx.fillRect(0, 0, w, h);
      line(ctx, label, 22, 76, 58, '#edd7ff', 760, 'monospace');
      line(ctx, detail, 24, 137, 32, '#bfb0eb', 650);
    });
    const screen = panel(group, [1.12, 0.51], [0, 0.381, -0.12], map);
    screen.rotation.x = -Math.PI / 2;
    boards.push(group);
  }

  const route = new T.CatmullRomCurve3(layout.map(([, , x, z]) => new T.Vector3(x, 0.12, z)), false, 'centripetal');
  for (let i = 0; i < 25; i++) {
    const position = route.getPointAt(i / 24);
    const tangent = route.getTangentAt(i / 24);
    const segment = box(scene, [0.12, 0.018, 0.02], [position.x, 0.10, position.z], violet);
    segment.rotation.y = -Math.atan2(tangent.z, tangent.x);
  }
  const token = k.sphere(scene, [0.07, 0.07, 0.07], [-2.4, 0.45, 0.03], light);

  return (phase) => {
    for (const [i, board] of boards.entries()) {
      const elevation = ease(clamp(1 - Math.abs(phase - i) * 0.87));
      board.position.y = 0.03 + elevation * 0.26;
    }
    const point = route.getPointAt(clamp(phase / 3));
    token.position.set(point.x, 0.80, point.z);
  };
}

export function createCounterScene(canvas, options = {}) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  const project = options.project === 'khet' || options.project === 'blueprint' ? options.project : 'pos';
  const shots = project === 'khet' ? KHET_SHOTS : project === 'blueprint' ? BLUEPRINT_SHOTS : POS_SHOTS;
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(39, 1, 0.1, 65);
  const rim = new T.DirectionalLight(project === 'khet' ? '#b4dd95' : '#f6c29b', 3.32);
  rim.position.set(1.7, 4.2, -5.6);
  const key = new T.DirectionalLight('#fff0d7', 3.45);
  key.position.set(-4.5, 7.9, 4.9);
  const fill = new T.PointLight(project === 'blueprint' ? '#ad86fa' : '#ffd0a3', 23, 14, 2);
  fill.position.set(3.0, 3.9, 5.1);
  scene.add(new T.HemisphereLight('#f3ddb8', project === 'khet' ? '#192819' : '#251a2e', 2.1), key, rim, fill);
  const kit = visualKit(scene);
  const step = project === 'khet' ? khetScene(scene, kit) : project === 'blueprint' ? blueprintScene(scene, kit) : posScene(scene, kit);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { progress: 0, chapter: 0, local: 0, paused: reduced.matches, mobile: false, active: true };
  let time = 0;
  let lastDraw = 0;
  let width = 0;
  let height = 0;
  let current = 0;
  let requested = 0;
  let measured = 0;
  let visible = true;
  let running = true;
  let contextLost = false;
  let dashboard = null;
  let capture = null;
  const look = new T.Vector3();

  function draw(now) {
    requested = 0;
    if (!running || contextLost || !state.active || !visible || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    const w = Math.round(bounds.width);
    const h = Math.round(bounds.height);
    if (w === 0 || h === 0) return;
    const mobile = state.mobile || w < 660;
    const aspect = w / h;
    const ratio = Math.min(devicePixelRatio || 1, mobile ? 1.30 : 1.55);
    if (width !== w || height !== h || measured !== ratio) {
      width = w;
      height = h;
      measured = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }

    const dt = lastDraw ? Math.min((now - lastDraw) / 1000, 0.05) : 0.016;
    lastDraw = now;
    const selectedChapter = clamp(Number(state.chapter) || 0, 0, 3);
    const within = clamp(Number(state.local) || 0);
    const target = state.paused ? selectedChapter : clamp(selectedChapter + 0.92 * ease(clamp((within - 0.19) / 0.81)), 0, 3);
    current = state.paused ? target : mix(current, target, 1 - Math.exp(-dt * 8.5));
    if (!state.paused) time += dt;
    const from = Math.floor(current);
    const to = Math.min(3, from + 1);
    const t = ease(current - from);
    const a = shots[from];
    const b = shots[to];
    const sway = state.paused ? 0 : 0.092 * Math.sin(time * 0.54);
    camera.position.set(mix(a.eye[0], b.eye[0], t) + sway, mix(a.eye[1], b.eye[1], t) + (mobile ? 0.50 : 0), mix(a.eye[2], b.eye[2], t) + (mobile ? 0.82 : 0));
    look.set(mix(a.look[0], b.look[0], t), mix(a.look[1], b.look[1], t), mix(a.look[2], b.look[2], t));
    camera.aspect = aspect;
    camera.fov = mobile ? 46 : 39;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= mobile ? 0 : mix(a.shift, b.shift, t) * clamp((aspect - 0.70) / 0.74);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    step(current, time, dashboard);
    renderer.render(scene, camera);
    canvas.dataset.ready = 'true';
    if (!state.paused) schedule();
  }

  function schedule() {
    if (running && !contextLost && state.active && visible && !document.hidden && requested === 0) requested = requestAnimationFrame(draw);
  }

  function reschedule() {
    lastDraw = 0;
    schedule();
  }

  function lost(event) {
    event.preventDefault();
    contextLost = true;
    delete canvas.dataset.ready;
  }

  function restored() {
    contextLost = false;
    reschedule();
  }

  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  resize?.observe(canvas);
  if (!resize) window.addEventListener('resize', schedule);
  const sensor = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    reschedule();
  }, { rootMargin: '90px' }) : null;
  sensor?.observe(canvas);
  document.addEventListener('visibilitychange', reschedule);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  if (options.dashboardUrl && project !== 'blueprint') {
    let url;
    try {
      url = new URL(options.dashboardUrl, document.baseURI);
    } catch { /* Fall back to the local wireframe texture. */ }
    if (url?.origin === location.origin && (url.protocol === 'https:' || url.protocol === 'http:')) {
      capture = new Image();
      capture.onload = () => {
        if (!running) return;
        const dimensions = project === 'khet' ? [448, 590] : [540, 420];
        dashboard = kit.texture(...dimensions, (ctx, w, h) => {
          const scale = Math.min(w / capture.naturalWidth, h / capture.naturalHeight);
          const dw = capture.naturalWidth * scale;
          const dh = capture.naturalHeight * scale;
          ctx.fillStyle = project === 'khet' ? '#213d2a' : '#191f21';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(capture, (w - dw) / 2, (h - dh) / 2, dw, dh);
        });
        schedule();
      };
      capture.src = url.href;
    }
  }
  schedule();

  return {
    update(next) {
      if (Boolean(next.active ?? state.active) !== state.active || Boolean(next.paused ?? state.paused) !== state.paused) lastDraw = 0;
      Object.assign(state, next);
      if (Number.isFinite(next.progress) && !Number.isFinite(next.chapter)) {
        const marker = clamp(next.progress) * 4;
        state.chapter = Math.min(3, Math.floor(marker));
        state.local = marker - state.chapter;
      }
      schedule();
    },
    destroy() {
      if (!running) return;
      running = false;
      if (requested) cancelAnimationFrame(requested);
      resize?.disconnect();
      sensor?.disconnect();
      if (!resize) window.removeEventListener('resize', schedule);
      document.removeEventListener('visibilitychange', reschedule);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      if (capture) capture.onload = null;
      delete canvas.dataset.ready;
      const resources = new Set(kit.textures);
      scene.traverse((object) => {
        if (object.geometry) resources.add(object.geometry);
        if (object.material) resources.add(object.material);
      });
      for (const resource of resources) resource.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
