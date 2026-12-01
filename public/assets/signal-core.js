(() => {
  "use strict";

  const scene = document.querySelector("[data-orbit-scene]");
  const canvas = scene?.querySelector("canvas[data-orbit]");
  if (!canvas) return;

  const controlScope = scene.closest("[data-hero]") || scene;
  const label = controlScope.querySelector("[data-selection]");
  const helper = controlScope.querySelector("[data-helper]");
  const reticle = scene.querySelector("[data-reticle]");
  const controls = [...controlScope.querySelectorAll("[data-part]")];
  const motion = scene.querySelector("[data-motion]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const names = ["All components", "Ingest", "Route", "Compute", "Core"];
  const descriptions = [
    "Drag to rotate the model and select a component to inspect its role.",
    "The outer assembly collects and normalizes input events.",
    "The routing band distributes events to downstream consumers.",
    "The inner band represents independent processing workers.",
    "The central solid represents shared state and coordination.",
  ];
  const ids = { all: 0, ingest: 1, route: 2, compute: 3, core: 4 };
  const tau = Math.PI * 2;
  const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));

  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });
  if (!gl) return;

  const vertex = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aUV;
    uniform mat4 uProjection, uView, uModel;
    uniform float uMode;
    varying vec3 vNormal, vPosition, vLocal;
    varying vec2 vUV;
    void main() {
      vec4 position = uModel * vec4(aPosition, 1.0);
      vPosition = position.xyz;
      vLocal = aPosition;
      vNormal = mat3(uModel) * aNormal;
      vUV = aUV;
      gl_Position = uProjection * uView * position;
      gl_PointSize = 1.4 + 2.8 * aUV.y;
    }
  `;
  const fragment = `
    precision mediump float;
    uniform vec3 uColor;
    uniform float uMode, uActive, uPick, uTime;
    varying vec3 vNormal, vPosition, vLocal;
    varying vec2 vUV;
    void main() {
      if (uPick > 0.0) {
        gl_FragColor = vec4(uPick / 255.0, 0.0, 0.0, 1.0);
        return;
      }
      if (uMode > 2.5) {
        float shape = 1.0 - smoothstep(0.07, 0.5, length(gl_PointCoord - 0.5));
        float flicker = 0.5 + 0.5 * sin(vUV.x * 64.0 + uTime * 1.9);
        gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.54, 0.29), vUV.y), shape * (0.22 + 0.54 * flicker));
        return;
      }
      vec3 n = normalize(vNormal);
      vec3 eye = normalize(vec3(0.0, 0.0, 5.0) - vPosition);
      vec3 key = normalize(vec3(-2.8, 4.1, 4.0));
      vec3 rim = normalize(vec3(3.1, -1.1, 0.7));
      float diffuse = max(dot(n, key), 0.0);
      float edge = pow(1.0 - max(dot(n, eye), 0.0), 2.3);
      float chrome = pow(max(dot(n, normalize(key + eye)), 0.0), 36.0);
      float bounce = pow(max(dot(n, normalize(rim + eye)), 0.0), 13.0);
      float stepMask = smoothstep(0.055, 0.18, min(fract(vUV.x * 54.0), 1.0 - fract(vUV.x * 54.0)));
      float ripple = 0.52 + 0.48 * sin(vUV.x * 62.83 - uTime * 1.1);
      vec3 rgb = uColor * (0.23 + 0.65 * diffuse + 0.23 * max(dot(n, rim), 0.0));
      rgb += vec3(0.48, 0.25, 0.89) * edge * 0.38 + vec3(1.0, 0.81, 0.76) * chrome * 0.58;
      rgb += vec3(0.62, 0.31, 0.92) * bounce * 0.25;
      if (uMode < 0.5) {
        float border = 1.0 - smoothstep(0.0, 0.065, min(vUV.x, min(vUV.y, 1.0 - vUV.x - vUV.y)));
        float grain = sin(vLocal.x * 134.0 + vLocal.z * 81.0) * sin(vLocal.y * 109.0 - vLocal.z * 66.0);
        float patina = sin(vLocal.x * 13.0 - vLocal.y * 13.0) * cos(vLocal.z * 19.0 + vLocal.y * 6.0);
        float imperfection = 0.93 + 0.04 * grain + 0.07 * patina;
        rgb = rgb * imperfection * (1.0 - border * 0.20) + vec3(1.0, 0.38, 0.11) * edge * 0.26;
      } else if (uMode < 1.5) {
        float rail = 1.0 - smoothstep(0.025, 0.096, abs(vUV.y - 0.28));
        float panel = 0.93 + 0.07 * sin(floor(vUV.x * 54.0) * 7.19);
        rgb *= panel * (0.67 + 0.33 * stepMask);
        rgb += uColor * rail * stepMask * (0.17 + 0.37 * ripple);
      } else {
        rgb = uColor * (0.46 + ripple * 0.57) * (0.47 + 0.53 * stepMask) + rgb * 0.27;
      }
      rgb *= max(0.55, 1.0 + uActive * 0.36);
      gl_FragColor = vec4(rgb, 1.0);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  const program = gl.createProgram();
  try {
    const shaders = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)];
    for (const shader of shaders) gl.attachShader(program, shader);
    gl.linkProgram(program);
    for (const shader of shaders) gl.deleteShader(shader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  } catch (error) {
    console.warn("The orbital model could not compile.", error);
    return;
  }

  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.DITHER);
  const uniforms = Object.fromEntries(
    ["Projection", "View", "Model", "Mode", "Color", "Active", "Pick", "Time"].map(
      (name) => [name, gl.getUniformLocation(program, `u${name}`)],
    ),
  );
  const attributes = [["Position", 3, 0], ["Normal", 3, 12], ["UV", 2, 24]].map(
    ([name, size, byte]) => [gl.getAttribLocation(program, `a${name}`), size, byte],
  );

  function mesh(vertices) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    return { buffer, count: vertices.length / 8 };
  }

  function ring(radius, width, depth, rail = 0, blocks = 0) {
    const profile = Array.from({ length: 8 }, (_, i) => {
      const angle = (i + 0.5) * tau / 8;
      return [Math.cos(angle), Math.sin(angle)];
    });
    const vertices = [];
    const segments = 144;

    function point(u, j) {
      const a = u * tau;
      const [r, z] = profile[j % profile.length];
      const x = Math.cos(a);
      const y = Math.sin(a);
      const wobble = 0.019 * Math.cos(6 * a) + 0.013 * Math.sin(3 * a);
      const rr = radius + wobble + width * r;
      vertices.push(rr * x, rr * y, depth * z + rail, r * x, r * y, z, u, j / profile.length);
    }

    for (let i = 0; i < segments; i++) {
      if (blocks && (i % blocks === blocks - 1)) continue;
      const start = i / segments;
      const end = (i + 1) / segments;
      for (let j = 0; j < profile.length; j++) {
        point(start, j);
        point(end, j);
        point(start, j + 1);
        point(end, j);
        point(end, j + 1);
        point(start, j + 1);
      }
    }
    return mesh(vertices);
  }

  function core() {
    const vertices = [];
    const columns = 11;
    const rows = 6;
    const layers = Array.from({ length: rows + 1 }, (_, row) =>
      Array.from({ length: columns }, (_, column) => {
        const lat = row / rows * Math.PI;
        const lon = (column + (row % 2) * 0.46) / columns * tau;
        const shape = 0.76 + 0.09 * Math.sin(lon * 3.0 + row) + 0.045 * Math.cos(lon * 5.0 - row);
        return [Math.sin(lat) * Math.cos(lon) * shape, Math.cos(lat) * 0.78, Math.sin(lat) * Math.sin(lon) * shape];
      }),
    );

    function face(a, b, c) {
      const ab = b.map((value, i) => value - a[i]);
      const ac = c.map((value, i) => value - a[i]);
      const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
      const length = Math.hypot(...n);
      if (length < 0.00001) return;
      const direction = n.reduce((sum, value, i) => sum + value * (a[i] + b[i] + c[i]), 0) >= 0 ? 1 : -1;
      const normal = n.map((value) => value * direction / length);
      vertices.push(...a, ...normal, 0, 0, ...b, ...normal, 1, 0, ...c, ...normal, 0, 1);
    }

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const next = (column + 1) % columns;
        face(layers[row][column], layers[row + 1][column], layers[row][next]);
        face(layers[row][next], layers[row + 1][column], layers[row + 1][next]);
      }
    }
    return mesh(vertices);
  }

  const random = (value) => {
    const number = Math.sin(value * 78.233 + 0.682) * 43758.5453;
    return number - Math.floor(number);
  };
  const particles = mesh(Array.from({ length: 120 }, (_, i) => {
    const a = tau * random(i + 1);
    const r = 1.85 + 1.07 * random(i * 3 + 7);
    return [r * Math.cos(a), r * Math.sin(a), random(i * 5 + 11) * 2 - 1, 0, 0, 1, random(i + 4), random(i + 5)];
  }).flat());

  const objects = [
    { id: 1, angles: [0.85, -0.52, 0.25], parts: [
      [ring(1.7, 0.12, 0.11), [0.39, 0.21, 0.76], 1],
      [ring(1.82, 0.024, 0.027, 0.038, 12), [0.66, 0.32, 1.0], 2],
      [ring(1.59, 0.015, 0.019, -0.02), [0.65, 0.27, 1.0], 2],
    ] },
    { id: 2, angles: [-1.03, 0.36, 0.39], parts: [
      [ring(1.41, 0.12, 0.105), [0.44, 0.25, 0.85], 1],
      [ring(1.53, 0.024, 0.023, 0.027, 18), [0.63, 0.45, 1.0], 2],
    ] },
    { id: 3, angles: [0.37, 1.08, -0.36], parts: [
      [ring(1.06, 0.10, 0.085), [0.86, 0.31, 0.19], 1],
      [ring(1.18, 0.023, 0.029, 0.026, 24), [0.95, 0.36, 0.36], 2],
    ] },
    { id: 4, angles: [0.29, 0.32, -0.13], parts: [
      [core(), [0.85, 0.32, 0.095], 0],
    ] },
  ];

  function rotation(x = 0, y = 0, z = 0) {
    const a = Math.cos(x), b = Math.sin(x);
    const c = Math.cos(y), d = Math.sin(y);
    const f = Math.cos(z), g = Math.sin(z);
    return new Float32Array([
      c * f, c * g, -d, 0,
      b * d * f - a * g, b * d * g + a * f, b * c, 0,
      a * d * f + b * g, a * d * g - b * f, a * c, 0,
      0, 0, 0, 1,
    ]);
  }

  function multiply(a, b) {
    const result = new Float32Array(16);
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 4; row++) {
        const i = column * 4;
        result[i + row] = a[row] * b[i] + a[row + 4] * b[i + 1] + a[row + 8] * b[i + 2] + a[row + 12] * b[i + 3];
      }
    }
    return result;
  }

  const pickBuffer = gl.createFramebuffer();
  const texture = gl.createTexture();
  const depth = gl.createRenderbuffer();
  const pixel = new Uint8Array(4);
  const offset = clamp(Number(scene.dataset.orbitOffset) || 0, -0.31, 0.31);
  let width = 0, height = 0, aspect = 1, pickReady = false;
  let visible = true, ready = true, paused = reducedMotion.matches, frame = 0, previous = 0;
  let time = 0, hover = 0, selected = 0, pointer = null, pendingTap = null, drag = null, lastPick = 0;
  let spinX = 0, spinY = 0, pointerChanged = false;
  let progress = 0, chapter = 0, targetProgress = 0, targetChapter = 0;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.45, 1950 / Math.max(1, bounds.width));
    const w = Math.max(1, Math.round(bounds.width * dpr));
    const h = Math.max(1, Math.round(bounds.height * dpr));
    if (w === width && h === height) return;
    width = canvas.width = w;
    height = canvas.height = h;
    aspect = w / h;
    gl.viewport(0, 0, width, height);
    const scale = 1.0 / Math.tan(0.36);
    gl.uniformMatrix4fv(uniforms.Projection, false, new Float32Array([
      scale / Math.max(aspect, 1), 0, 0, 0,
      0, scale * Math.min(aspect, 1), 0, 0,
      0, 0, -1.016, -1,
      0, 0, -0.403, 0,
    ]));
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    pickReady = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function drawMesh(geometry, model, color, mode, active, pick) {
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffer);
    for (const [slot, size, byte] of attributes) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 32, byte);
    }
    gl.uniformMatrix4fv(uniforms.Model, false, model);
    gl.uniform3fv(uniforms.Color, color);
    gl.uniform1f(uniforms.Mode, mode);
    gl.uniform1f(uniforms.Active, active);
    gl.uniform1f(uniforms.Pick, pick);
    gl.drawArrays(mode === 3 ? gl.POINTS : gl.TRIANGLES, 0, geometry.count);
  }

  function draw(pose, pickPoint) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickPoint ? pickBuffer : null);
    if (pickPoint) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(pickPoint.x, pickPoint.y, 1, 1);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const active = hover || selected;
    for (const [object, model] of pose) {
      for (const [geometry, color, mode] of object.parts) {
        drawMesh(geometry, model, color, mode, active ? (active === object.id ? 1 : -0.73) : 0, pickPoint ? object.id : 0);
      }
    }
    if (pickPoint) gl.disable(gl.SCISSOR_TEST);
    else {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawMesh(particles, rotation(-0.27, 0.29, -time * 0.025), [0.69, 0.43, 0.98], 3, 0, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  function describe() {
    const active = hover || selected;
    if (label && label.textContent !== names[active]) label.textContent = names[active];
    if (helper && helper.textContent !== descriptions[active]) helper.textContent = descriptions[active];
    scene.dataset.orbitActive = active ? names[active].toLowerCase() : "all";
    for (const control of controls) control.setAttribute("aria-pressed", String(partID(control) === selected));
    reticle?.classList.toggle("visible", Boolean(hover && pointer));
  }

  function render(now) {
    frame = 0;
    if (!ready || !visible || document.hidden) return;
    resize();
    if (!paused) {
      const dt = previous ? Math.min(now - previous, 42) / 1000 : 0;
      if (!drag) time += dt;
      const blend = 1 - Math.exp(-11 * dt);
      progress += (targetProgress - progress) * blend;
      chapter += (targetChapter - chapter) * blend;
    }
    previous = now;
    const spread = Math.sin(chapter * Math.PI / 3) * 0.66;
    const global = rotation(spinY - 0.15 + progress * 0.76 + Math.sin(time * 0.57) * 0.13,
      spinX + 0.36 + progress * 2.0 + time * 0.14, -0.18 + progress * 0.4);
    const view = rotation();
    const distance = 5.40 - Math.sin(progress * Math.PI) * 0.78 + chapter * 0.08;
    const wide = clamp((aspect - 0.70) / 0.82);
    view[12] = offset * wide * distance * 2 * Math.tan(0.36) * Math.max(aspect, 1) * (1 - chapter * 0.18);
    view[13] = wide * (0.025 + Math.sin(progress * Math.PI) * 0.17);
    view[14] = -distance;
    gl.uniformMatrix4fv(uniforms.View, false, view);
    gl.uniform1f(uniforms.Time, time);

    const pose = objects.map((object) => {
      const [x, y, z] = object.angles;
      const local = rotation(x + spread * (object.id - 1.5) * 0.16, y + progress * object.id * 0.21,
        z + time * (object.id === 4 ? 0.12 : 0.035 * (object.id - 2)));
      local[12] = [0, -0.48, 0.67, -0.52, 0.10][object.id] * spread;
      local[13] = [0, 0.69, 0.25, -0.52, -0.10][object.id] * spread;
      local[14] = (2 - object.id) * spread * 0.36;
      return [object, multiply(global, local)];
    });

    const pickTarget = pendingTap || pointer;
    if (pickTarget && !drag && pickReady && (pendingTap || pointerChanged || (!paused && now - lastPick > 116))) {
      lastPick = now;
      pointerChanged = false;
      const x = clamp(Math.floor(pickTarget.u * width), 0, width - 1);
      const y = clamp(Math.floor((1 - pickTarget.v) * height), 0, height - 1);
      draw(pose, { x, y });
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const picked = pixel[0] <= 4 ? pixel[0] : 0;
      if (pendingTap) {
        selected = picked;
        pendingTap = null;
        hover = 0;
        describe();
      } else if (picked !== hover) {
        hover = picked;
        describe();
      }
    }
    draw(pose);
    if (!scene.classList.contains("ready")) {
      scene.classList.add("ready");
      scene.dataset.orbitReady = "true";
    }
    if (!paused) schedule();
  }

  function schedule() {
    if (!frame && ready && visible && !document.hidden) frame = requestAnimationFrame(render);
  }

  function setPointer(event, tap = false) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (reticle) {
      const holder = reticle.offsetParent?.getBoundingClientRect() || bounds;
      reticle.style.left = `${event.clientX - holder.left}px`;
      reticle.style.top = `${event.clientY - holder.top}px`;
    }
    const position = { u: x / bounds.width, v: y / bounds.height };
    if (tap) pendingTap = position;
    else pointer = event.pointerType === "touch" ? null : position;
    pointerChanged = true;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, spinX, spinY, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    setPointer(event);
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      if (drag.moved) {
        spinX = drag.spinX + dx * 0.008;
        spinY = clamp(drag.spinY + dy * 0.008, -1.6, 1.6);
      }
    }
    schedule();
  });
  canvas.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved && event.pointerType !== "touch" && hover) {
      selected = hover;
      describe();
    } else {
      setPointer(event, !drag.moved);
    }
    drag = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    schedule();
  });
  function clearPointer() {
    pointer = null;
    hover = 0;
    describe();
    schedule();
  }
  canvas.addEventListener("pointerleave", clearPointer);
  canvas.addEventListener("pointercancel", () => { drag = null; clearPointer(); });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });

  function partID(control) {
    const value = control.dataset.part;
    return ids[value] ?? (Object.values(ids).includes(Number(value)) ? Number(value) : 0);
  }
  for (const control of controls) {
    control.disabled = false;
    control.addEventListener("click", () => {
      selected = partID(control);
      clearPointer();
    });
  }

  function setPaused(value) {
    paused = value;
    previous = 0;
    if (motion) {
      motion.setAttribute("aria-pressed", String(paused));
      motion.setAttribute("aria-label", paused ? "Resume 3D motion" : "Pause 3D motion");
      const text = motion.querySelector("[data-motion-label]");
      if (text) text.textContent = paused ? "Resume motion" : "Pause motion";
      else if (!motion.childElementCount) motion.textContent = paused ? "Resume motion" : "Pause motion";
    }
    schedule();
  }
  if (motion) {
    motion.disabled = false;
    motion.addEventListener("click", () => setPaused(!paused));
  }
  reducedMotion.addEventListener("change", (event) => setPaused(event.matches));
  window.addEventListener("portfolio:motion", ({ detail }) => {
    if (typeof detail?.paused === "boolean" && detail.paused !== paused) setPaused(detail.paused);
  });
  window.addEventListener("portfolio:camera", ({ detail }) => {
    if (!detail || !Number.isFinite(detail.progress)) return;
    targetProgress = clamp(detail.progress);
    if (Number.isFinite(detail.chapter)) targetChapter = clamp(detail.chapter, 0, 3);
    if (!paused) schedule();
  });
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(schedule).observe(canvas);
  else window.addEventListener("resize", schedule, { passive: true });
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      previous = 0;
      schedule();
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", () => { previous = 0; schedule(); });
  canvas.addEventListener("webglcontextlost", () => {
    ready = false;
    scene.classList.remove("ready");
    delete scene.dataset.orbitReady;
    for (const control of [...controls, motion].filter(Boolean)) control.disabled = true;
  });

  describe();
  setPaused(paused);
})();
