import * as T from './vendor/vanta-three.js';

const clamp = (value, start = 0, end = 1) => Math.max(start, Math.min(end, value));
const mix = (a, b, ratio) => a + (b - a) * ratio;
const ease = (x) => x * x * (3 - 2 * x);

const POS_SHOTS = [
  { eye: [2.65, 3.26, 5.90], look: [-0.86, 0.99, 0.12], shift: 0.29 },
  { eye: [2.66, 2.56, 5.43], look: [-0.31, 0.91, 0.05], shift: 0.28 },
  { eye: [4.42, 2.65, 4.55], look: [1.30, 0.76, 0.42], shift: 0.26 },
  { eye: [4.0, 3.28, 5.65], look: [0.87, 0.79, 0.29], shift: 0.29 },
];

const KHET_SHOTS = [
  { eye: [2.22, 3.48, 6.35], look: [-0.70, 0.84, 0.41], shift: 0.32 },
  { eye: [1.38, 2.78, 4.46], look: [-0.84, 0.85, 0.60], shift: 0.32 },
  { eye: [3.25, 2.52, 4.7], look: [0.55, 1.03, 0.03], shift: 0.27 },
  { eye: [3.95, 2.85, 5.3], look: [1.03, 0.93, 0.46], shift: 0.29 },
];

const BLUEPRINT_SHOTS = [
  { eye: [2.25, 5.85, 9.26], look: [-0.42, 0.30, 0.19], shift: 0.27 },
  { eye: [2.55, 5.64, 7.71], look: [-0.35, 0.30, 0.02], shift: 0.29 },
  { eye: [4.03, 5.69, 7.35], look: [0.94, 0.29, 0.03], shift: 0.27 },
  { eye: [4.7, 5.2, 7.32], look: [1.66, 0.68, -0.40], shift: 0.25 },
];

function visualKit(scene, ready) {
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const unitSphere = new T.SphereGeometry(1, 18, 14);
  const textures = new Set();
  let acceptsAssets = true;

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

  function instances(parent, geometry, surface, transforms) {
    const batch = new T.InstancedMesh(geometry, surface, transforms.length);
    const sample = new T.Object3D();
    for (const [index, { at, size = [1, 1, 1], angles = [0, 0, 0], color }] of transforms.entries()) {
      sample.position.set(...at);
      sample.scale.set(...size);
      sample.rotation.set(...angles);
      sample.updateMatrix();
      batch.setMatrixAt(index, sample.matrix);
      if (color) batch.setColorAt(index, color);
    }
    batch.computeBoundingSphere();
    parent.add(batch);
    return batch;
  }

  function boxes(parent, surface, transforms) {
    return instances(parent, unitBox, surface, transforms);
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

  function photo(slug, load) {
    const source = new URL(`../images/tour-retail-${slug}.webp`, import.meta.url);
    new T.TextureLoader().load(source.href, (map) => {
      if (!acceptsAssets) {
        map.dispose();
        return;
      }
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      textures.add(map);
      load(map);
      ready();
    }, undefined, () => {});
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

  return { solid, emissive, object, box, boxes, instances, sphere, cylinder, slab, texture, panel, photo, line, floor, moveTex, textures, stopAssets: () => { acceptsAssets = false; } };
}

function posScene(scene, k) {
  const { solid, emissive, object, box, cylinder, slab, texture, panel, photo, line, floor, moveTex } = k;
  const walnut = solid('#684132', 0.13, 0.67);
  const dark = solid('#1d1b21', 0.33, 0.51);
  const bronze = solid('#9d6041', 0.39, 0.42);
  const warm = solid('#d3a375', 0.52, 0.33);
  const steel = solid('#c7bdad', 0.72, 0.29);
  const skin = solid('#f0dab1', 0.025, 0.66);
  const syrup = solid('#edc787', 0.025, 0.64);
  const silverLeaf = solid('#e6ddd7', 0.65, 0.47);
  const pistachio = solid('#689047', 0.04, 0.56);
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

  const grain = texture(192, 192, (ctx, w, h) => {
    ctx.fillStyle = '#d3cab9'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3700; i++) {
      ctx.fillStyle = i % 4 ? '#f5e7ca41' : '#91764836';
      ctx.fillRect((i * 13627 % 6151) / 6151 * w, (i * 11197 % 4987) / 4987 * h, 1 + (i % 3) * 0.45, 1 + (i % 7) * 0.19);
    }
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  for (const material of [skin, syrup]) {
    material.map = grain;
    material.bumpMap = grain;
    material.bumpScale = 0.032;
  }
  const profile = [[0, 0], [0.13, 0.005], [0.185, 0.023], [0.217, 0.067], [0.229, 0.107], [0.225, 0.154], [0.206, 0.199], [0.173, 0.242], [0.13, 0.279], [0.095, 0.313], [0.069, 0.342], [0.054, 0.368], [0.036, 0.396], [0.023, 0.423], [0, 0.443]];
  const modakGeometry = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 84);
  const points = modakGeometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i), x = points.getX(i), z = points.getZ(i);
    const angle = Math.atan2(x, z);
    const contour = 1 + 0.078 * Math.pow(Math.max(0, Math.sin(Math.PI * y / 0.443)), 0.65) * Math.cos(14 * angle + y * 1.29);
    points.setXYZ(i, x * contour, y, z * contour);
  }
  modakGeometry.computeVertexNormals();
  const foilGeometry = new T.IcosahedronGeometry(1, 1);
  for (const [i, point] of [[-0.33, 0.43, -0.17], [0.09, 0.43, -0.30], [0.33, 0.43, 0.03], [-0.12, 0.43, 0.18]].entries()) {
    const factor = 0.85 + i * 0.045;
    const [x, y, z] = point;
    object(scale, modakGeometry, i === 3 ? syrup : skin, point, [0.92, factor, 0.92]).rotation.y = i * -0.37;
    const garnish = k.sphere(scale, [0.066, 0.012, 0.025], [x, y + 0.441 * factor, z], pistachio);
    garnish.rotation.set(0.36, i * 0.73, 0.18);
    const fleck = object(scale, foilGeometry, silverLeaf, [x + 0.040, y + 0.33 * factor, z + 0.054], [0.039, 0.034, 0.012]);
    fleck.rotation.set(0.24, i * 0.39, i * 0.21);
  }

  const catalog = new T.Group();
  catalog.position.set(-2.02, 0.26, -0.91);
  catalog.rotation.set(-0.07, 0.09, 0);
  scene.add(catalog);
  slab(catalog, 1.65, 0.61, 0.08, [0, 0.01, 0], dark);
  box(catalog, [2.03, 1.96, 0.093], [0, 0.99, 0], bronze);
  const samplePhoto = panel(catalog, [1.87, 1.60], [0, 1.13, 0.052], null);
  samplePhoto.visible = false;
  const productMaps = [null, null];
  photo('malai-modak', (map) => { productMaps[0] = map; });
  photo('modak-box', (map) => { productMaps[1] = map; });
  const productLabel = texture(560, 90, (ctx, w, h) => {
    ctx.fillStyle = '#30211b'; ctx.fillRect(0, 0, w, h);
    line(ctx, 'DARBAR PRODUCT CATALOG', 28, 59, 35, '#f5cc91', 720, 'monospace');
  });
  panel(catalog, [1.87, 0.29], [0, 0.18, 0.055], productLabel);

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
    const productMap = productMaps[chapter === 0 ? 0 : 1] ?? productMaps[0];
    samplePhoto.visible = Boolean(productMap);
    if (productMap) moveTex(samplePhoto, productMap);
    const closing = ease(clamp((phase - 1.2) / 0.62));
    catalog.position.y = 0.26 - 0.68 * closing;
    catalog.rotation.x = -0.07 - 0.31 * closing;
    catalog.visible = closing < 0.99;
    const length = mix(0.09, 0.94, ease(clamp((phase - 1.36) / 0.77)));
    receipt.scale.y = length;
    receipt.position.y = 0.785;
    receipt.rotation.x = -0.49 + 0.11 * Math.sin(clock * 0.75 + phase);
    receipt.visible = phase > 1.25;
  };
}

function packRedOnions(crate, k, mobile) {
  const profile = [[0, 0], [.061, .007], [.115, .026], [.162, .066], [.192, .116], [.203, .175], [.201, .229], [.183, .278], [.150, .319], [.108, .350], [.069, .377], [.040, .403], [.025, .437], [.024, .460], [0, .466]];
  const bulb = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), mobile ? 16 : 25);
  const positions = bulb.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(x, z);
    const crown = Math.sin(Math.PI * y / .466);
    const contour = 1 + crown * (.028 * Math.sin(5 * angle + y * 8) + .014 * Math.cos(13 * angle - y * 13));
    positions.setXYZ(i, x * contour + .021 * Math.pow(y / .466, 2), y, z * contour - .015 * Math.pow(y / .466, 3));
  }
  bulb.computeVertexNormals();

  const fiber = k.texture(384, 480, (ctx, w, h) => {
    const skin = ctx.createLinearGradient(0, 0, 0, h);
    skin.addColorStop(0, '#bca287');
    skin.addColorStop(.10, '#8b5a58');
    skin.addColorStop(.24, '#96375e');
    skin.addColorStop(.43, '#a5416d');
    skin.addColorStop(.68, '#783253');
    skin.addColorStop(.90, '#61283e');
    skin.addColorStop(1, '#9d694d');
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 226; i++) {
      const x = (i * 99.139) % w;
      const bend = Math.sin(i * 1.713) * (4 + i % 13);
      ctx.strokeStyle = i % 5 === 0 ? '#e3a28472' : i % 3 ? '#e5819e34' : '#4d153b54';
      ctx.lineWidth = .45 + (i % 7) * .19;
      ctx.beginPath();
      ctx.moveTo(x, -5);
      ctx.bezierCurveTo(x + bend, h * .26, x - bend * .7, h * .68, x + bend * .25, h + 5);
      ctx.stroke();
    }
    for (let i = 0; i < 880; i++) {
      ctx.fillStyle = i % 2 ? '#f9bdb425' : '#30102925';
      ctx.fillRect(i * 137.07 % w, i * 81.37 % h, .5 + i % 3, 1 + i % 11 * .65);
    }
  });
  fiber.anisotropy = mobile ? 2 : 4;
  const skin = new T.MeshStandardMaterial({ color: '#ffffff', map: fiber, roughness: .66, bumpMap: fiber, bumpScale: mobile ? .008 : .015 });
  const rootSurface = k.solid('#a57b53', 0.02, .84);
  rootSurface.side = T.DoubleSide;
  const roots = [];
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const end = .104 + Math.sin(i * 4.3) * .015;
    const x = Math.cos(a), z = Math.sin(a);
    const tangentX = Math.cos(a + Math.PI / 2), tangentZ = Math.sin(a + Math.PI / 2);
    roots.push(x * .016, .012, z * .016, x * .05 + tangentX * .008, -.015, z * .05 + tangentZ * .008, x * end, -.044, z * end);
    roots.push(x * .016, .012, z * .016, x * end, -.044, z * end, x * .052 - tangentX * .005, -.019, z * .052 - tangentZ * .005);
  }
  const rootGeometry = new T.BufferGeometry();
  rootGeometry.setAttribute('position', new T.Float32BufferAttribute(roots, 3));
  rootGeometry.computeVertexNormals();

  const colors = ['#c4a9d1', '#eb9eae', '#f6cbc0', '#a885c3', '#ffe0cf', '#c38cac'];
  const loads = [];
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 4; column++) {
      const i = row * 4 + column;
      const size = .75 + .10 * (Math.sin(i * 1.89) * .5 + .5);
      loads.push({
        at: [-.466 + .307 * column + Math.sin(i * 4.35) * .023, .103 + Math.cos(i * 4.7) * .023, -.298 + row * .29 + Math.cos(i * 4.2) * .025],
        angles: [Math.sin(i * 1.7) * .35, i * 1.719, Math.cos(i * 2.29) * .29],
        size: [size, size * (1 + Math.sin(i * 3.54) * .09), size],
        color: new T.Color(colors[i % colors.length]),
      });
    }
  }
  const top = [[-.34, -.21, -.26, -.30], [.003, -.18, .27, .20], [.32, -.13, .23, -.27], [-.34, .20, -.34, .42], [-.012, .17, .54, .25], [.29, .18, -.29, -.34], [.15, -.012, .29, -.61]];
  for (const [i, [x, z, pitch, roll]] of top.entries()) {
    const size = .78 + .09 * (i % 3) / 2;
    loads.push({ at: [x, i === 6 ? .442 : .367, z], angles: [pitch, i * 1.71, roll], size: [size, size * (i % 2 ? .93 : 1.08), size], color: new T.Color(colors[(i + 3) % colors.length]) });
  }
  k.instances(crate, bulb, skin, loads);
  k.instances(crate, rootGeometry, rootSurface, loads);
}

function packMarketFruit(crate, k, crop, mobile) {
  const tomato = crop === 'tomato';
  const geometry = new T.SphereGeometry(1, mobile ? 14 : 20, mobile ? 10 : 12);
  const vertices = geometry.attributes.position;
  const colors = [];
  const shadedColor = new T.Color();
  const base = new T.Color(tomato ? '#d74332' : '#f2ac3d');
  const patch = new T.Color(tomato ? '#ff9457' : '#849a3b');
  for (let index = 0; index < vertices.count; index++) {
    const x = vertices.getX(index), y = vertices.getY(index), z = vertices.getZ(index);
    if (tomato) {
      const lobes = 1 + .052 * Math.cos(Math.atan2(x,z) * 6) * (.49 + Math.abs(y) * .51);
      vertices.setXYZ(index,x * lobes,y,z * lobes);
    } else {
      const taper = .85 - y * .19;
      vertices.setXYZ(index,x * taper + .23 * (1 - y * y),y,z * (.81 - y * .12));
    }
    shadedColor.copy(base).lerp(patch, clamp(tomato ? (y + .28) * .49 : (y + x * .6 + .72) * .36));
    colors.push(shadedColor.r, shadedColor.g, shadedColor.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: tomato ? .36 : .55, metalness: 0 });
  const origins = [
    [-.44,-.30],[-.12,-.29],[.23,-.31],[.51,-.17],[-.44,.08],[-.11,.13],[.25,.15],[-.45,.32],[.39,.36],
    [-.27,-.09],[.13,-.14],[-.21,.25],[.14,.26],
  ];
  const transforms = origins.map(([x,z],index) => {
    const baseSize = .92 + Math.sin(index * 2.97) * .11;
    const onTop = index > 8;
    return {
      at: [x, (tomato ? .25 : .29) + (onTop ? .18 : 0), z],
      size: (tomato ? [.21,.17,.205] : [.24,.24,.22]).map(value => value * baseSize),
      angles: [tomato ? .1 * Math.cos(index * 2) : .36 + Math.sin(index * 4.19) * .56, index * 2.11, tomato ? .12 * Math.sin(index * 2.4) : -.55 + Math.cos(index * 2.98) * .48],
    };
  });
  k.instances(crate, geometry, material, transforms);
  if (tomato) {
    const leaves = [];
    for (let index = 0; index < 5; index++) {
      const a = index * Math.PI * .4;
      leaves.push(0,.006,0, Math.cos(a + .28) * .043,.014,Math.sin(a + .28) * .043, Math.cos(a) * .092,-.014,Math.sin(a) * .092);
      leaves.push(0,.006,0, Math.cos(a) * .092,-.014,Math.sin(a) * .092, Math.cos(a - .32) * .038,.021,Math.sin(a - .32) * .038);
    }
    const foliage = new T.BufferGeometry();
    foliage.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
    foliage.computeVertexNormals();
    const foliageSurface = new T.MeshStandardMaterial({ color:'#3f6324', roughness:.66, side:T.DoubleSide });
    k.instances(crate,foliage,foliageSurface,transforms.map(({at,size,angles}) => ({ at:[at[0],at[1] + size[1],at[2]],angles })));
  }
}

function khetScene(scene, k, mobile) {
  const { solid, box, boxes, slab, texture, panel, line, floor, moveTex } = k;
  const board = solid('#4d3b2c', 0.13, 0.69);
  const wood = solid('#92623c', 0.08, 0.72);
  const woodLight = solid('#b78953', 0.14, 0.66);
  const woodDark = solid('#654629', 0.10, 0.73);
  const metal = solid('#354d3b', 0.21, 0.39);
  const bezel = solid('#111f1b', 0.45, 0.32);
  floor('#5b7656', '#568a41');
  slab(scene, 6.5, 3.68, 0.14, [0, 0.03, 0.05], board, 0.19);
  slab(scene, 6.41, 3.60, 0.046, [0, 0.19, 0.05], metal, 0.18);
  box(scene, [5.5, 0.033, 0.04], [0, 0.125, 1.91], woodLight);

  function crate(position, angle, crop) {
    const group = new T.Group();
    group.position.set(...position);
    group.rotation.y = angle;
    scene.add(group);
    const body = [];
    const highlights = [];
    for (const x of [-0.67, 0.67]) {
      for (const z of [-0.48, 0.48]) body.push({ size: [0.102, 0.526, 0.102], at: [x, 0.289, z] });
      for (let i = 0; i < 3; i++) (i % 2 ? body : highlights).push({ size: [0.074, 0.092, 0.95], at: [x, 0.11 + i * 0.143, 0] });
    }
    for (const z of [-0.49, 0.49]) {
      for (let i = 0; i < 3; i++) (i % 2 ? body : highlights).push({ size: [1.30, 0.094, 0.065], at: [0, 0.11 + i * 0.143, z] });
    }
    boxes(group, wood, body);
    boxes(group, woodLight, highlights);
    box(group, [1.43, 0.10, 1.06], [0, 0.055, 0], woodDark);
    if (crop.kind === 'onion') {
      packRedOnions(group, k, mobile);
      group.scale.set(1.15, 1, 1.07);
    } else packMarketFruit(group, k, crop.kind, mobile);
    const label = texture(360, 140, (ctx, w, h) => {
      ctx.fillStyle = '#343232'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = crop.accent; ctx.fillRect(0, 0, 10, h);
      line(ctx, 'MARKET LOT', 23, 44, 24, crop.accent, 670, 'monospace');
      line(ctx, crop.name, 21, 103, 53, '#f3e2d6', 770);
    });
    panel(group, [.85, .33], [0, .249, .533], label);
    return group;
  }

  const tomatoes = crate([-2.32, 0.25, 0.64], -0.12, { kind: 'tomato', name: 'Tomato', accent: '#e99683' });
  const onions = crate([-0.80, 0.25, 0.80], -0.10, { kind: 'onion', name: 'Red onion', accent: '#d7a7ac' });
  const mangoes = crate([-1.57, 0.25, -0.86], -0.17, { kind: 'mango', name: 'Mango', accent: '#ecbf63' });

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
    tomatoes.position.x = -2.32 - 0.21 * picked;
    mangoes.position.z = -0.86 - 0.11 * picked;
    const rise = ease(clamp((phase - 2.26) / 0.64));
    receipt.visible = rise > 0.01;
    receipt.position.set(2.25 + 0.13 * rise, 0.36 + 0.81 * rise + Math.sin(clock * 1.1) * 0.027 * rise, 0.70);
    receipt.rotation.set(-0.18, -0.27 + rise * 0.12, 0.19 - rise * 0.08);
    receipt.scale.setScalar(mix(0.58, 1.08, rise));
  };
}

function blueprintScene(scene, k, mobile) {
  const { solid, emissive, box, boxes, object, slab, texture, panel, line, floor } = k;
  const bezel = solid('#27213b', 0.39, 0.45);
  const dark = solid('#12182d', 0.32, 0.47);
  const plateMetal = solid('#454064', 0.53, 0.39);
  const fastener = solid('#8996bd', 0.52, 0.36);
  const purple = '#b7aeff', azure = '#90ccfc', copper = '#ffb780', green = '#9ee6c6', red = '#f98f9d';
  floor('#675883', '#7260b9');
  slab(scene, 9.2, 4.9, 0.07, [0.16, -0.027, 0.06], dark, 0.25);
  const plateGrid = new T.GridHelper(10, 46, '#61547d', '#61547d');
  plateGrid.position.set(0.19, 0.065, 0.06);
  plateGrid.scale.z = 0.49;
  plateGrid.material.transparent = true;
  plateGrid.material.opacity = 0.29;
  scene.add(plateGrid);

  const title = texture(700, 148, (ctx, w, h) => {
    ctx.fillStyle = '#19172a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = purple; ctx.fillRect(0, 0, 7, h);
    line(ctx, 'JOB-AUTOMATOR', 26, 66, 54, '#ede7fb', 750, 'monospace');
    line(ctx, 'ARCHITECTURE BLUEPRINT', 30, 111, 31, purple, 650, 'monospace');
  });
  const titlePanel = panel(scene, [3.22, 0.68], [-1.45, 0.72, -2.03], title);
  titlePanel.rotation.set(-.22, .27, 0);
  box(scene, [3.26, 0.055, 0.16], [-1.45, 0.33, -2.06], plateMetal);

  const layout = [
    { label: 'INPUT', detail: 'Listing criteria', x: -3.32, z: 0.29, accent: azure, stage: 0, chips: 2 },
    { label: 'QUEUE', detail: 'Async dispatch', x: -1.72, z: 0.29, accent: purple, stage: 0, chips: 0 },
    { label: 'MATCH', detail: 'Semantic scoring', x: -0.18, z: -0.87, accent: purple, stage: 1, chips: 3 },
    { label: 'FALLBACK', detail: 'Provider route', x: -0.16, z: 1.43, accent: copper, stage: 1, chips: 2 },
    { label: 'HASH GATE', detail: 'Dedup ledger', x: 1.57, z: 0.31, accent: copper, stage: 2, chips: 3 },
    { label: 'HOLD', detail: 'Seen before', x: 3.37, z: 1.35, accent: red, stage: 2, chips: 1 },
    { label: 'REVIEW', detail: 'Inspect outcome', x: 3.37, z: -0.91, accent: green, stage: 3, chips: 2 },
  ];

  const boards = layout.map(({ label, detail, x, z, accent, stage, chips }) => {
    const group = new T.Group();
    group.position.set(x, 0.085, z);
    scene.add(group);
    slab(group, 1.36, 1.23, 0.045, [0, 0, 0], plateMetal, 0.15);
    slab(group, 1.25, 1.13, 0.21, [0, 0.06, 0], bezel, 0.13);
    const edge = emissive(accent, 0.80);
    const seams = [];
    const screwGeometry = new T.CylinderGeometry(.036, .036, .018, 8);
    const screwPositions = [];
    for (const side of [-1, 1]) {
      seams.push({ size: [.94, .025, .024], at: [0, .116, .577 * side] });
      seams.push({ size: [.024, .025, .83], at: [.617 * side, .116, 0] });
      for (const depth of [-.435, .435]) screwPositions.push({ at: [.52 * side, .296, depth] });
    }
    k.instances(group, screwGeometry, fastener, screwPositions);
    for (let i = 0; i < chips; i++) {
      box(group, [0.15, 0.093, 0.16], [(i - (chips - 1) / 2) * 0.228, 0.32, 0.33], dark);
      seams.push({ size: [.076, .006, .068], at: [(i - (chips - 1) / 2) * .228, .369, .33] });
    }
    boxes(group, edge, seams);
    const caption = texture(480, 205, (ctx, w, h) => {
      ctx.fillStyle = '#171927'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = accent; ctx.fillRect(0, 0, 10, h); ctx.fillRect(w - 24, 12, 10, 10);
      line(ctx, label, 28, 95, label.length > 8 ? 64 : 76, '#f2eaff', 750, 'monospace');
      line(ctx, detail, 29, 161, 38, accent, 680);
    });
    const legend = panel(group, [1.07, 0.49], [0, 0.311, -0.15], caption);
    legend.rotation.x = -Math.PI / 2;
    return { group, edge, stage };
  });

  const queuedItems = [0, 1, 2].map(index => {
    const ticket = new T.Group();
    const accent = index === 1 ? azure : purple;
    boards[1].group.add(ticket);
    box(ticket, [.70, .038, .142], [0, 0, 0], dark);
    boxes(ticket, emissive(accent, .89), [
      { size: [.055, .007, .085], at: [-.25, .022, 0] },
      { size: [.30, .007, .026], at: [-.014, .022, 0] },
    ]);
    return ticket;
  });

  const review = new T.Group();
  scene.add(review);
  const reviewTexture = texture(608, 302, (ctx, w, h) => {
    ctx.fillStyle = '#16282e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a3e9ca'; ctx.fillRect(0, 0, 8, h); ctx.fillRect(28, 98, w - 56, 2);
    line(ctx, 'DESIGN SCOPE', 28, 69, 48, '#eaf6ec', 760, 'monospace');
    line(ctx, 'Public source contains', 28, 152, 29, '#a7ddca', 670);
    line(ctx, 'README + diagrams', 28, 213, 50, '#edfaee', 770);
    line(ctx, 'Implementation outside published scope', 28, 267, 26, '#a7ddca', 640);
  });
  box(review, [2.23, 1.17, .055], [0, 0, 0], plateMetal);
  panel(review, [2.12, 1.05], [0, 0, .032], reviewTexture);

  const connections = [
    { route: [0, 1], points: [], tint: azure, stage: 0 },
    { route: [1, 2], points: [[-0.98, 0.08]], tint: purple, stage: 1 },
    { route: [1, 3], points: [[-0.95, 0.92]], tint: copper, stage: 1, dashed: true },
    { route: [2, 4], points: [[0.66, -0.54]], tint: purple, stage: 1 },
    { route: [3, 4], points: [[0.71, 1.21]], tint: copper, stage: 1, dashed: true },
    { route: [4, 5], points: [[2.48, 0.40], [2.48, 1.09]], tint: red, stage: 2, dashed: true },
    { route: [4, 6], points: [[2.45, 0.16], [2.45, -0.63]], tint: green, stage: 3 },
  ];
  const links = connections.map(({ route, points, tint, stage, dashed }) => {
    const [start, finish] = route.map(i => layout[i]);
    const waypoints = [[start.x, start.z], ...points, [finish.x, finish.z]].map(([x, z]) => new T.Vector3(x, 0.18, z));
    if (waypoints.length === 2) waypoints.splice(1, 0, waypoints[0].clone().lerp(waypoints[1], 0.5));
    const curve = new T.CatmullRomCurve3(waypoints, false, 'centripetal');
    const lane = emissive(tint, 0.25);
    const signal = emissive(tint, 0.92);
    if (dashed) {
      const parts = Array.from({ length: 10 }, (_, i) => {
        const progress = (i + .5) / 10;
        const point = curve.getPointAt(progress);
        const tangent = curve.getTangentAt(progress);
        return { size: [.135, .024, .055], at: point.toArray(), angles: [0, -Math.atan2(tangent.z, tangent.x), 0] };
      });
      boxes(scene, lane, parts);
    } else {
      object(scene, new T.TubeGeometry(curve, mobile ? 18 : 28, .032, mobile ? 5 : 7), lane, [0, 0, 0]);
    }
    const pulse = new T.Group();
    scene.add(pulse);
    box(pulse, [.224, .057, .101], [0, 0, 0], signal);
    box(pulse, [.060, .014, .067], [.077, .035, 0], emissive('#f1eefd'));
    return { curve, pulse, lane, signal, stage, dashed };
  });

  const point = new T.Vector3();
  const heading = new T.Vector3();
  return (phase, clock) => {
    for (const { group, edge, stage } of boards) {
      const strength = ease(clamp(1 - Math.abs(phase - stage) * 0.84));
      group.position.y = 0.085 + strength * 0.22;
      edge.opacity = mix(0.30, 0.97, strength);
    }
    for (const [i, { curve, pulse, lane, signal, stage, dashed }] of links.entries()) {
      const strength = ease(clamp(1 - Math.abs(phase - stage) * 0.81));
      lane.opacity = mix(0.20, dashed ? 0.82 : 0.97, strength);
      pulse.visible = strength > 0.22;
      signal.opacity = mix(0.18, 1, strength);
      if (pulse.visible) {
        const t = .23 + .54 * ((clock * .62 + phase * .59 + i * .231 + .27) % 1);
        curve.getPointAt(t,point);
        curve.getTangentAt(t,heading);
        pulse.position.set(point.x, point.y + .067, point.z);
        pulse.rotation.y = -Math.atan2(heading.z,heading.x);
      }
    }
    for (const [index, ticket] of queuedItems.entries()) {
      const handoff = ease(clamp((phase - index * .15) / .8));
      ticket.position.set(mix(-.24, .26, handoff), .422 + .011 * Math.sin(clock * 2.1 + index), .21 + index * .115);
      ticket.rotation.y = -.21 * (1 - handoff);
    }
    const scope = ease(clamp((phase - 2.06) / .65));
    review.visible = scope > .02;
    review.position.set(2.48, mix(.20, 1.42, scope), -1.90);
    review.rotation.set(mix(-.83, -.27, scope), .32, -.04);
    review.scale.setScalar(mix(.73, 1, scope));
  };
}

export function createCounterScene(canvas, options = {}) {
  if (!canvas) return null;
  const initialMobile = Boolean(options.mobile ?? canvas.clientWidth < 660);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: !initialMobile, powerPreference: 'low-power' });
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
  const kit = visualKit(scene, schedule);
  const step = project === 'khet' ? khetScene(scene, kit, initialMobile) : project === 'blueprint' ? blueprintScene(scene, kit, initialMobile) : posScene(scene, kit);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { progress: 0, chapter: 0, local: 0, paused: reduced.matches, mobile: initialMobile, active: true };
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
    const ratio = Math.min(devicePixelRatio || 1, mobile ? .87 : 1.55);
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
    current = state.paused || mobile ? target : mix(current, target, 1 - Math.exp(-dt * 8.5));
    if (!state.paused && !mobile) time += dt;
    const from = Math.floor(current);
    const to = Math.min(3, from + 1);
    const t = ease(current - from);
    const a = shots[from];
    const b = shots[to];
    const sway = state.paused || mobile ? 0 : 0.092 * Math.sin(time * 0.54);
    camera.position.set(mix(a.eye[0], b.eye[0], t) + sway, mix(a.eye[1], b.eye[1], t) + (mobile ? 0.50 : 0), mix(a.eye[2], b.eye[2], t) + (mobile ? 0.82 : 0));
    look.set(mix(a.look[0], b.look[0], t), mix(a.look[1], b.look[1], t), mix(a.look[2], b.look[2], t));
    camera.aspect = aspect;
    camera.fov = mobile ? 46 : 39;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= mobile ? 0 : mix(a.shift, b.shift, t) * clamp((aspect - 0.70) / 0.74);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    step(current, mobile ? current * .62 : time, dashboard);
    renderer.render(scene, camera);
    canvas.dataset.ready = 'true';
    if (!state.paused && !mobile) schedule();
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
      kit.stopAssets();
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
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry) resources.add(object.geometry);
        if (object.material) resources.add(object.material);
      });
      for (const resource of resources) resource.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
