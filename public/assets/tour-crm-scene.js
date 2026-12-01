import * as T from './vendor/vanta-three.js';

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, amount) => a + (b - a) * amount;
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

function roundedBox(width, height, depth, radius) {
  const x = width / 2;
  const y = height / 2;
  const shape = new T.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  const bevel = Math.min(radius * 0.35, depth * 0.35);
  const geometry = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const node = new T.Mesh(geometry, material);
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function makeTexture(width, height, draw) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const context = surface.getContext('2d');
  draw(context, width, height);
  const texture = new T.CanvasTexture(surface);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function chartTexture() {
  return makeTexture(1056, 624, (ctx, w, h) => {
    ctx.fillStyle = '#10171b'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#18242b'; ctx.fillRect(0, 0, 193, h);
    ctx.fillStyle = '#58eae2'; ctx.font = '600 18px monospace'; ctx.fillText('SONEJA / CRM', 27, 42);
    ctx.fillStyle = '#9eb2ba'; ctx.font = '17px sans-serif';
    ['Overview', 'Inventory', 'Dealer accounts', 'Tax invoices', 'Payments'].forEach((name, index) => ctx.fillText(name, 28, 100 + index * 51));
    ctx.fillStyle = '#e1fcfc'; ctx.font = '600 37px sans-serif'; ctx.fillText('Distribution dashboard', 226, 74);
    ctx.fillStyle = '#90aab3'; ctx.font = '500 16px monospace'; ctx.fillText('WORKFLOW ILLUSTRATION', 229, 106);
    ['STOCK BY MODEL', 'DEALER BALANCES', 'INVOICE STATUS'].forEach((label, index) => {
      const x = 227 + index * 265;
      ctx.fillStyle = '#18242b'; ctx.fillRect(x, 143, 246, 100);
      ctx.fillStyle = '#76e6e1'; ctx.fillRect(x, 143, 2, 100);
      ctx.font = '16px monospace'; ctx.fillText(label, x + 18, 171);
      ctx.fillStyle = '#607b85'; ctx.fillRect(x + 19, 191, 157, 7);
      ctx.fillRect(x + 19, 209, 100, 7);
    });
    ctx.fillStyle = '#151f24'; ctx.fillRect(227, 267, 776, 308);
    ctx.strokeStyle = '#33454c';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(252, 305 + i * 53); ctx.lineTo(975, 305 + i * 53); ctx.stroke();
    }
    const values = [71, 103, 82, 139, 115, 154, 135, 185, 149, 202];
    values.forEach((height, index) => {
      ctx.fillStyle = index > 6 ? '#65dfda' : '#397b85';
      ctx.fillRect(273 + index * 69, 521 - height, 27, height);
    });
  });
}

function documentTexture(type) {
  return makeTexture(512, 620, (ctx, w, h) => {
    const invoice = type === 'invoice';
    ctx.fillStyle = invoice ? '#e7f8f3' : '#142d33'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = invoice ? '#0c5757' : '#79f9ec'; ctx.fillRect(0, 0, w, 11);
    ctx.font = '600 18px monospace'; ctx.fillText(invoice ? 'SONEJA ELECTRONICS' : 'DEALER ACCOUNTS', 34, 62);
    ctx.font = '700 46px sans-serif'; ctx.fillText(invoice ? 'Tax invoice' : 'Payment ledger', 34, 127);
    ctx.font = '500 17px monospace'; ctx.fillText(invoice ? 'SAMPLE INVOICE' : 'SAMPLE ACTIVITY', 34, 160);
    ctx.strokeStyle = invoice ? '#9abcba' : '#3e6a71';
    for (let index = 0; index < 7; index++) {
      ctx.beginPath(); ctx.moveTo(34, 214 + index * 49); ctx.lineTo(478, 214 + index * 49); ctx.stroke();
    }
    const rows = invoice ? [['ITEM', 'QTY'], ['Television model', '2'], ['Taxable amount', '—'], ['CGST', '—'], ['SGST', '—'], ['Invoice total', '—']] : [['EVENT', 'STATE'], ['Invoice issued', 'UNPAID'], ['Payment recorded', 'PARTIAL'], ['Balance updated', 'PARTIAL'], ['Balance cleared', 'SETTLED']];
    ctx.font = '600 20px monospace';
    for (const [index, row] of rows.entries()) {
      ctx.fillStyle = invoice ? '#123c3b' : '#d0fbf5';
      ctx.fillText(row[0], 37, 247 + index * 49);
      ctx.fillText(row[1], 327, 247 + index * 49);
    }
    ctx.fillStyle = invoice ? '#19726c' : '#80d0ca'; ctx.fillRect(34, 564, 87, 6);
    ctx.fillRect(378, 564, 100, 6);
  });
}

export function createCrmScene(canvas, { dashboardUrl } = {}) {
  if (!window.WebGL2RenderingContext) return null;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  renderer.setClearColor(0x081113, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(37, 1, 0.045, 80);
  const textures = new Set();
  const tv = new T.Group(); scene.add(tv);
  const pixels = new T.Group(); scene.add(pixels);
  const documents = new T.Group(); scene.add(documents);
  const shell = new T.MeshStandardMaterial({ color: 0x253334, metalness: 0.53, roughness: 0.45 });
  const inset = new T.MeshStandardMaterial({ color: 0x101b1e, metalness: 0.27, roughness: 0.60 });
  const bezel = new T.MeshStandardMaterial({ color: 0x485b58, metalness: 0.73, roughness: 0.34 });
  const dark = new T.MeshStandardMaterial({ color: 0x080e11, roughness: 0.7 });
  const trim = new T.MeshStandardMaterial({ color: 0x7e8a80, metalness: 0.66, roughness: 0.3 });
  const led = new T.MeshBasicMaterial({ color: 0x4e592f });
  mesh(tv, roundedBox(4.02, 2.85, 1.66, .30), shell, 0, .03, -.31);
  mesh(tv, roundedBox(4.29, 3.09, .44, .32), shell, 0, .03, .43);
  mesh(tv, roundedBox(4.14, 2.95, .11, .27), trim, 0, .03, .685);
  mesh(tv, roundedBox(4.04, 2.85, .14, .25), inset, 0, .035, .738);
  mesh(tv, roundedBox(3.62, 2.31, .13, .28), bezel, -.12, .205, .83);
  mesh(tv, roundedBox(3.49, 2.19, .10, .26), dark, -.12, .205, .917);
  for (const x of [-1.33, 1.33]) mesh(tv, roundedBox(.59, .15, .64, .05), dark, x, -1.57, .02);
  for (let index = 0; index < 13; index++) {
    const slot = mesh(tv, new T.BoxGeometry(.025, .085, .025), dark, -1.73 + index * .048, -1.137, .831);
    slot.rotation.z = -.15;
  }
  const dial = mesh(tv, new T.CylinderGeometry(.12, .12, .09, 28), trim, 1.59, -1.13, .843);
  dial.rotation.x = Math.PI / 2;
  mesh(tv, new T.SphereGeometry(.032, 12, 8), led, 1.35, -1.13, .834);

  const tubeGeometry = new T.PlaneGeometry(3.39, 2.09, 44, 30);
  const tubePositions = tubeGeometry.attributes.position;
  for (let i = 0; i < tubePositions.count; i++) {
    const x = tubePositions.getX(i) / 1.7, y = tubePositions.getY(i) / 1.05;
    tubePositions.setZ(i, .132 * (1 - x * x) * (1 - y * y));
  }
  tubeGeometry.computeVertexNormals();
  const tube = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, power: { value: 0 }, signal: { value: 0 } },
    vertexShader: `varying vec2 uvTube;
      void main() { uvTube=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 uvTube; uniform float time; uniform float power; uniform float signal;
      void main() {
        vec2 p = uvTube * 2.0 - 1.0;
        vec2 edge = abs(p) - vec2(.83, .75);
        float corner = length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0);
        if (corner > .21) discard;
        float edgeFade = 1.0 - smoothstep(.1,.207,corner);
        float falloff = 1.0 - .32 * length(p);
        float scan = .74 + .26 * cos(uvTube.y*415.0 - time*9.0);
        float ripple = exp(-pow((p.y - fract(time*.48)*2.5 + 1.25)*12.0,2.0));
        float start = exp(-abs(p.y)*55.0)*exp(-abs(p.x)*2.3);
        float gate = 1.0 - smoothstep(power*.96+.015,power+.12,abs(p.y));
        float glass = exp(-pow((p.y+.34*p.x-.32)*3.8,2.0));
        float stripes = pow(.5+.5*cos(uvTube.x*250.0),12.0);
        float grain = fract(sin(dot(uvTube + time*.01, vec2(12.9898,78.233))) * 43758.5453);
        vec3 base = vec3(.019,.038,.042) + vec3(.018,.041,.048)*glass;
        vec3 raster = vec3(.16,.90,.78) * ((.15 + ripple*.56 + start*signal*.43 + stripes*.10 + grain*.046)*scan*gate*power);
        gl_FragColor = vec4((base+raster)*falloff*edgeFade,1.0);
      }`,
  });
  mesh(tv, tubeGeometry, tube, -.12, .205, .964);

  scene.add(new T.HemisphereLight(0xb1eff1, 0x211410, 1.45));
  const key = new T.DirectionalLight(0xa7ffff, 2.15); key.position.set(2.2, 4.4, 4.2); scene.add(key);
  const rim = new T.DirectionalLight(0xffa359, 2.3); rim.position.set(3.7, .9, -4); scene.add(rim);
  const screenLight = new T.PointLight(0x62ffe2, 0, 8, 2); screenLight.position.set(0, .25, 2); scene.add(screenLight);
  const grid = new T.GridHelper(24, 36, 0x3d5453, 0x234549);
  grid.position.set(0, -1.69, -.62);
  grid.material.transparent = true; grid.material.opacity = .2;
  scene.add(grid);

  const capGeometry = roundedBox(.067, .214, .065, .022);
  const phosphorMats = [];
  const phosphor = [0xff4e55, 0x54ee91, 0x4c86ff];
  const phosphorUniforms = {
    phosphorTime: { value: 0 },
    phosphorViewport: { value: new T.Vector2(1, 1) },
    phosphorMobile: { value: 0 },
  };
  const backing = mesh(pixels, new T.PlaneGeometry(8.4, 6.9), dark, 0, 0, 1.02);
  backing.rotation.z = -.05;
  const sample = new T.Object3D();
  const columns = 26, rows = 20;
  for (const [channel, hex] of phosphor.entries()) {
    const material = new T.MeshStandardMaterial({ color: new T.Color(hex).multiplyScalar(.2), emissive: hex, emissiveIntensity: .8, roughness: .34, metalness: .18 });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, phosphorUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 phosphorLocal; varying vec2 phosphorCell;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nphosphorLocal = position; phosphorCell = instanceMatrix[3].xy;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 phosphorLocal; varying vec2 phosphorCell;
          uniform float phosphorTime; uniform vec2 phosphorViewport; uniform float phosphorMobile;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float jacket = smoothstep(.017,.035,abs(phosphorLocal.x));
          float etch = .89 + .11 * cos(phosphorLocal.y * 258.0);
          float beam = exp(-pow((phosphorCell.y - (fract(phosphorTime*.24)*6.0-3.0))*3.4,2.0));
          totalEmissiveRadiance *= (.55 + beam*.58) * etch * (1.0 - jacket*.52);`)
        .replace('#include <opaque_fragment>', `float desktopFade = smoothstep(.16,.55,gl_FragCoord.x/phosphorViewport.x);
          float mobileFade = 1.0 - smoothstep(.48,.82,gl_FragCoord.y/phosphorViewport.y);
          outgoingLight *= mix(.14,1.0,mix(desktopFade,mobileFade,phosphorMobile));
          #include <opaque_fragment>`);
    };
    phosphorMats.push(material);
    const cells = new T.InstancedMesh(capGeometry, material, columns * rows);
    const tint = new T.Color();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const index = y * columns + x;
        sample.position.set((x - (columns - 1) / 2) * .305 + (channel - 1) * .089, (y - (rows - 1) / 2) * .278, 1.155);
        sample.updateMatrix(); cells.setMatrixAt(index, sample.matrix);
        const shimmer = .49 + .49 * (.53 + .47 * Math.sin(index * 2.147 + channel * 1.76));
        tint.setRGB(shimmer, shimmer, shimmer); cells.setColorAt(index, tint);
      }
    }
    pixels.add(cells);
  }
  const scanMaterial = new T.MeshBasicMaterial({ color: 0x9bfff6, transparent: true, opacity: .18, depthWrite: false, blending: T.AdditiveBlending });
  const scanBeam = mesh(pixels, new T.PlaneGeometry(8.2, .055), scanMaterial, 0, 0, 1.232);
  const plasma = new Float32Array(170 * 3);
  for (let i = 0; i < plasma.length; i += 3) {
    const seed = i + 1;
    plasma[i] = Math.sin(seed * 12.9898) * 5.0;
    plasma[i + 1] = Math.cos(seed * 78.233) * 3.5;
    plasma[i + 2] = Math.sin(seed * 2.13) * 3.0 - .7;
  }
  const dustGeometry = new T.BufferGeometry(); dustGeometry.setAttribute('position', new T.BufferAttribute(plasma, 3));
  const dust = new T.Points(dustGeometry, new T.PointsMaterial({ color: 0x69d9d9, size: .023, opacity: .5, transparent: true, depthWrite: false }));
  scene.add(dust);

  const fallbackDashboard = chartTexture(); textures.add(fallbackDashboard);
  const dashMaterial = new T.MeshBasicMaterial({ map: fallbackDashboard, toneMapped: false });
  const invoicePreview = documentTexture('invoice'), paymentLedger = documentTexture('ledger');
  textures.add(invoicePreview); textures.add(paymentLedger);
  const dashboard = new T.Group(); documents.add(dashboard);
  const frameMaterial = new T.MeshStandardMaterial({ color: 0x176468, emissive: 0x1d6b68, emissiveIntensity: .34, metalness: .65, roughness: .28 });
  mesh(dashboard, roundedBox(5.06, 2.98, .14, .13), frameMaterial);
  mesh(dashboard, new T.PlaneGeometry(4.93, 2.81), dashMaterial, 0, .005, .14);
  const guideMaterial = new T.MeshBasicMaterial({ color: 0x6cf4e2 });
  mesh(dashboard, new T.BoxGeometry(.6, .022, .025), guideMaterial, -2.05, 1.5, .07);
  mesh(dashboard, new T.BoxGeometry(.42, .022, .025), guideMaterial, 2.16, -1.5, .07);
  const invoice = new T.Group(); documents.add(invoice);
  mesh(invoice, roundedBox(1.72, 2.09, .072, .06), frameMaterial);
  mesh(invoice, new T.PlaneGeometry(1.65, 2.0), new T.MeshBasicMaterial({ map: invoicePreview }), 0, 0, .09);
  const ledger = new T.Group(); documents.add(ledger);
  mesh(ledger, roundedBox(1.78, 2.13, .09, .06), frameMaterial);
  mesh(ledger, new T.PlaneGeometry(1.69, 2.04), new T.MeshBasicMaterial({ map: paymentLedger }), 0, 0, .096);

  let disposed = false;
  let contextLost = false;
  let frame = 0;
  let width = 0, height = 0, lastCompact = null;
  let state = { progress: 0, chapter: 0, local: 0, paused: true, mobile: false, active: true };
  let elapsed = 0;
  let previousTime = 0;
  const pointer = new T.Vector2();
  const parallax = new T.Vector2();
  const point = new T.Vector3();

  if (dashboardUrl) {
    new T.TextureLoader().load(dashboardUrl, texture => {
      if (disposed) { texture.dispose(); return; }
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      textures.add(texture); dashMaterial.map = texture; dashMaterial.needsUpdate = true;
      schedule();
    }, undefined, () => {});
  }

  function resize(mobile) {
    const bounds = canvas.getBoundingClientRect();
    const w = Math.round(bounds.width), h = Math.round(bounds.height);
    if (w < 2 || h < 2) return false;
    if (w !== width || h !== height || mobile !== lastCompact) {
      width = w; height = h; lastCompact = mobile;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.65));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.setViewOffset(width, height, mobile ? 0 : -width * .17, mobile ? -height * .14 : height * .015, width, height);
      camera.updateProjectionMatrix();
      renderer.getDrawingBufferSize(phosphorUniforms.phosphorViewport.value);
      phosphorUniforms.phosphorMobile.value = Number(mobile);
    }
    return true;
  }

  function render(time) {
    frame = 0;
    if (disposed || contextLost || !resize(state.mobile)) return;
    const { chapter, local, mobile, paused, active } = state;
    if (!paused && active && previousTime) elapsed += Math.min(.04, (time - previousTime) / 1000);
    previousTime = paused || !active ? 0 : time;
    const t = clamp(local);
    const movement = smooth(0, 1, t);
    const energize = chapter === 0 ? 0 : chapter === 1 ? smooth(.04, .64, t) : 1;
    tv.visible = chapter < 2 || (chapter === 2 && t < .21);
    pixels.visible = chapter === 2 && t >= .12;
    documents.visible = chapter >= 3;
    grid.visible = chapter < 2 || chapter >= 3;
    tv.rotation.y = chapter === 0 ? mix(-.36, -.22, movement) : chapter === 1 ? mix(-.22, 0, movement) : 0;
    tube.uniforms.time.value = elapsed;
    tube.uniforms.power.value = energize;
    tube.uniforms.signal.value = chapter === 1 ? 1 - smooth(.22, .72, t) : 0;
    led.color.setHex(energize > .05 ? 0x72ffd3 : 0x445232);
    screenLight.intensity = energize * (tv.visible ? 7 : 0);
    dust.rotation.z = elapsed * .014;

    if (chapter === 2) {
      phosphorUniforms.phosphorTime.value = elapsed + t * 1.6;
      scanBeam.position.y = 3.1 - ((elapsed * .9 + t * 2.4) % 6.2);
      phosphorMats.forEach((material, index) => { material.emissiveIntensity = .67 + .25 * Math.sin(elapsed * 2.1 + index * 1.2) + .27 * movement; });
      pixels.rotation.z = mix(-.025, -.12, movement);
    }
    if (chapter >= 3) {
      const exit = chapter === 4 ? movement : 0;
      dashboard.position.set(mix(0, -.51, exit), mix(.05, .56, exit), mix(-1.15, -1.92, exit));
      dashboard.rotation.set(mix(-.04, .05, exit), mix(-.105, .22, exit), mix(.013, -.05, exit));
      dashboard.scale.setScalar(mix(1, .83, exit));
      invoice.visible = ledger.visible = chapter === 4;
      invoice.position.set(mix(-2.8, -.73, exit), mix(-1.95, -.39, exit), mix(-.87, .62, exit));
      invoice.rotation.set(mix(-.33, -.09, exit), mix(.5, -.17, exit), mix(-.25, -.07, exit));
      ledger.position.set(mix(3.15, .98, exit), mix(-1.44, -.16, exit), mix(-.65, .44, exit));
      ledger.rotation.set(mix(-.28, .03, exit), mix(-.42, .09, exit), mix(.30, .095, exit));
    }

    const offset = mobile ? 1.28 : 0;
    if (chapter === 0) {
      camera.position.set(mix(1.05, .6, movement), mix(.52, .29, movement), mix(9.3, 8.15, movement) + offset);
      point.set(0, .12, 0);
    } else if (chapter === 1) {
      const plunge = smooth(.39, 1, t);
      camera.position.set(mix(.6, -.08, plunge), mix(.29, .08, plunge), mix(8.15, 3.0, plunge) + offset * (1 - plunge * .65));
      point.set(mix(0, -.08, plunge), mix(.12, .2, plunge), 0);
    } else if (chapter === 2) {
      const plunge = smooth(.3, 1, t);
      camera.position.set(mix(-.08, .18, movement), mix(.08, -.15, movement), mix(3.0, 1.055, plunge) + offset * .35 * (1 - plunge));
      point.set(mix(-.08, .27, movement), mix(.2, -.04, movement), .18);
    } else if (chapter === 3) {
      camera.position.set(mix(.18, -.42, movement), mix(-.15, .46, movement), mix(1.055, 7.22, movement) + offset * movement);
      point.set(mix(.27, 0, movement), mix(-.04, .06, movement), mix(.18, -.21, movement));
    } else {
      camera.position.set(mix(-.42, .58, movement), mix(.46, .42, movement), mix(7.22, 6.63, movement) + offset);
      point.set(mix(0, .11, movement), mix(.06, -.2, movement), -.21);
    }

    parallax.lerp(pointer, paused || mobile ? 1 : .065);
    if (!mobile && !paused && chapter !== 2) {
      camera.position.x += parallax.x * .115;
      camera.position.y += parallax.y * .08;
    }
    camera.lookAt(point);
    renderer.render(scene, camera);
    canvas.dataset.ready = 'true';
    if (!paused && active && !document.hidden) schedule();
  }

  function schedule() { if (!frame && !disposed && !contextLost) frame = requestAnimationFrame(render); }
  function move(event) {
    if (event.pointerType === 'touch' || state.paused || state.mobile || !state.active) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.set(clamp((event.clientX - bounds.left) / bounds.width) * 2 - 1, 1 - clamp((event.clientY - bounds.top) / bounds.height) * 2);
  }
  function lost(event) {
    event.preventDefault(); contextLost = true; delete canvas.dataset.ready;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  function restored() { contextLost = false; schedule(); }
  const resizeObserver = new ResizeObserver(schedule);
  resizeObserver.observe(canvas);
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  document.addEventListener('visibilitychange', schedule);
  schedule();

  return {
    update(next) { state = { ...state, ...next }; if (!state.active || state.mobile) pointer.set(0, 0); schedule(); },
    destroy() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      document.removeEventListener('visibilitychange', schedule);
      const resources = new Set();
      scene.traverse(object => {
        if (object.geometry) resources.add(object.geometry);
        if (object.material) resources.add(object.material);
      });
      for (const resource of resources) resource.dispose();
      for (const texture of textures) texture.dispose();
      renderer.dispose();
      delete canvas.dataset.ready;
    },
  };
}
