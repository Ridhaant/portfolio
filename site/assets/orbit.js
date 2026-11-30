(() => {
  "use strict";

  const panel = document.querySelector("[data-stage]");
  if (!panel) return;
  const canvas = panel.querySelector("[data-orbit]");
  const status = panel.querySelector("[data-stage-state]");
  const selection = panel.querySelector("[data-selection]");
  const helper = panel.querySelector("[data-helper]");
  const reticle = panel.querySelector("[data-reticle]");
  const partButtons = [...panel.querySelectorAll("[data-part]")];
  const motionButton = panel.querySelector("[data-motion]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const touch = matchMedia("(hover: none)");
  const parts = [
    [
      "All components",
      touch.matches
        ? "Drag to rotate. Choose a component below."
        : "Hover a ring to identify it. Drag to rotate.",
    ],
    ["Ingest", "The outer ring represents collecting and normalizing inputs."],
    ["Route", "The middle ring represents distributing events to consumers."],
    ["Compute", "The inner ring represents analysis and parallel workers."],
    ["Core", "The central solid represents shared state and coordination."],
  ];

  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });
  if (!gl) {
    helper.textContent =
      "Static render of the ingest, routing, compute, and core components.";
    return;
  }

  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aUV;
    uniform mat4 uProjection;
    uniform mat4 uView;
    uniform mat4 uModel;
    varying vec3 vNormal;
    varying vec3 vPosition;
    varying vec2 vUV;
    void main() {
      vec4 position = uModel * vec4(aPosition, 1.0);
      vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
      vPosition = position.xyz;
      vUV = aUV;
      gl_Position = uProjection * uView * position;
    }
  `;
  const fragmentSource = `
    precision mediump float;
    uniform vec3 uColor;
    uniform float uActive;
    uniform float uPick;
    uniform float uRing;
    varying vec3 vNormal;
    varying vec3 vPosition;
    varying vec2 vUV;
    void main() {
      if (uPick > 0.0) {
        gl_FragColor = vec4(uPick / 255.0, 0.0, 0.0, 1.0);
        return;
      }
      vec3 normal = normalize(vNormal);
      vec3 sun = normalize(vec3(-2.4, 4.0, 6.0));
      vec3 fill = normalize(vec3(3.0, -2.0, 1.0));
      vec3 camera = normalize(vec3(0.0, 0.0, 5.7) - vPosition);
      float light = max(dot(normal, sun), 0.0);
      float back = max(dot(normal, fill), 0.0);
      float specular = pow(max(dot(normal, normalize(sun + camera)), 0.0), 29.0);
      float edge = pow(1.0 - max(dot(normal, camera), 0.0), 3.0);
      float seam = (1.0 - smoothstep(0.026, 0.065, abs(fract(vUV.x * 24.0) - 0.5))) * uRing;
      float groove = smoothstep(0.31, 0.42, vUV.y) * (1.0 - smoothstep(0.53, 0.63, vUV.y)) * uRing;
      vec3 base = uColor * (0.32 + light * 0.69 + back * 0.18);
      base += vec3(0.35, 0.23, 0.69) * edge * 0.53;
      base += vec3(0.74, 0.77, 1.0) * specular * 0.72;
      base *= 1.0 - seam * 0.25 - groove * 0.12;
      base *= max(0.49, 1.0 + uActive * 0.38);
      gl_FragColor = vec4(base, 1.0);
    }
  `;

  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(result));
    return result;
  }

  const program = gl.createProgram();
  try {
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
  } catch {
    helper.textContent =
      "Static render of the ingest, routing, compute, and core components.";
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.DITHER);

  const attributes = ["aPosition", "aNormal", "aUV"].map((name) =>
    gl.getAttribLocation(program, name),
  );
  const uniforms = Object.fromEntries(
    ["Projection", "View", "Model", "Color", "Active", "Pick", "Ring"].map(
      (name) => [name, gl.getUniformLocation(program, `u${name}`)],
    ),
  );
  const tau = Math.PI * 2;

  function mesh(vertices) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    return { buffer, count: vertices.length / 8 };
  }

  function ring(radius, width, depth) {
    const profile = [
      [width, depth * 0.54, 1, 0],
      [width * 0.68, depth, 0.58, 0.81],
      [-width * 0.68, depth, -0.58, 0.81],
      [-width, depth * 0.54, -1, 0],
      [-width, -depth * 0.54, -1, 0],
      [-width * 0.68, -depth, -0.58, -0.81],
      [width * 0.68, -depth, 0.58, -0.81],
      [width, -depth * 0.54, 1, 0],
    ];
    const vertices = [];
    const segments = 96;
    function point(i, j) {
      const u = i / segments;
      const angle = u * tau;
      const [r, z, nr, nz] = profile[j % profile.length];
      const cx = Math.cos(angle),
        sy = Math.sin(angle);
      const radiusAtPoint = radius + r + 0.018 * Math.cos(6 * angle);
      vertices.push(
        radiusAtPoint * cx,
        radiusAtPoint * sy,
        z,
        nr * cx,
        nr * sy,
        nz,
        u,
        j / profile.length,
      );
    }
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < profile.length; j++) {
        point(i, j);
        point(i + 1, j);
        point(i, j + 1);
        point(i + 1, j);
        point(i + 1, j + 1);
        point(i, j + 1);
      }
    }
    return mesh(vertices);
  }

  function crystal() {
    const top = [0, 0.53, 0],
      bottom = [0, -0.63, 0];
    const middle = Array.from({ length: 8 }, (_, i) => [
      0.57 * Math.cos((i * tau) / 8),
      0,
      0.57 * Math.sin((i * tau) / 8),
    ]);
    const vertices = [];
    function face(a, b, c) {
      const ab = b.map((p, i) => p - a[i]),
        ac = c.map((p, i) => p - a[i]);
      const n = [
        ab[1] * ac[2] - ab[2] * ac[1],
        ab[2] * ac[0] - ab[0] * ac[2],
        ab[0] * ac[1] - ab[1] * ac[0],
      ];
      const length = Math.hypot(...n);
      for (const p of [a, b, c])
        vertices.push(...p, ...n.map((x) => x / length), 0, 0);
    }
    for (let i = 0; i < middle.length; i++) {
      const a = middle[i],
        b = middle[(i + 1) % middle.length];
      face(top, b, a);
      face(bottom, a, b);
    }
    return mesh(vertices);
  }

  function rotation(x, y, z) {
    const a = Math.cos(x),
      b = Math.sin(x),
      c = Math.cos(y),
      d = Math.sin(y),
      f = Math.cos(z),
      g = Math.sin(z);
    return new Float32Array([
      c * f,
      c * g,
      -d,
      0,
      b * d * f - a * g,
      b * d * g + a * f,
      b * c,
      0,
      a * d * f + b * g,
      a * d * g - b * f,
      a * c,
      0,
      0,
      0,
      0,
      1,
    ]);
  }

  function multiply(a, b) {
    const result = new Float32Array(16);
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 4; row++) {
        result[column * 4 + row] =
          a[row] * b[column * 4] +
          a[4 + row] * b[column * 4 + 1] +
          a[8 + row] * b[column * 4 + 2] +
          a[12 + row] * b[column * 4 + 3];
      }
    }
    return result;
  }

  const objects = [
    {
      ...ring(1.59, 0.105, 0.105),
      color: [0.65, 0.48, 1.0],
      model: rotation(0.89, -0.49, 0.22),
    },
    {
      ...ring(1.22, 0.09, 0.084),
      color: [0.35, 0.64, 1.0],
      model: rotation(-0.91, 0.57, 0.35),
    },
    {
      ...ring(0.87, 0.075, 0.076),
      color: [1.0, 0.43, 0.24],
      model: rotation(0.36, 1.06, -0.58),
    },
    {
      ...crystal(),
      color: [0.82, 0.66, 1.0],
      model: rotation(0.3, 0.45, 0.22),
    },
  ];
  const view = rotation(0, 0, 0);
  view[14] = -5.7;
  gl.uniformMatrix4fv(uniforms.View, false, view);
  const pickBuffer = gl.createFramebuffer();
  const texture = gl.createTexture();
  const depth = gl.createRenderbuffer();
  const pixel = new Uint8Array(4);
  let width = 0,
    height = 0,
    pickAvailable = false;
  let selected = 0,
    hover = 0,
    frame = 0,
    ticks = 0,
    previousFrame = 0;
  let lastPick = 0,
    pointer = null,
    drag = null;
  let pointerMoved = false;
  let offsetX = 0,
    offsetY = 0,
    scrollSpin = 0;
  let inView = true,
    paused = reduce.matches,
    ready = true;

  function resize() {
    const box = canvas.getBoundingClientRect();
    const resolution = Math.min(devicePixelRatio || 1, 1.65);
    const nextWidth = Math.max(1, Math.round(box.width * resolution));
    const nextHeight = Math.max(1, Math.round(box.height * resolution));
    if (nextWidth === width && nextHeight === height) return;
    width = canvas.width = nextWidth;
    height = canvas.height = nextHeight;
    gl.viewport(0, 0, width, height);
    const aspect = width / height;
    const scale = 1 / Math.tan(0.68 / 2);
    gl.uniformMatrix4fv(
      uniforms.Projection,
      false,
      new Float32Array([
        scale / Math.max(aspect, 1),
        0,
        0,
        0,
        0,
        scale * Math.min(aspect, 1),
        0,
        0,
        0,
        0,
        -1.016,
        -1,
        0,
        0,
        -0.403,
        0,
      ]),
    );

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      width,
      height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(
      gl.RENDERBUFFER,
      gl.DEPTH_COMPONENT16,
      width,
      height,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickBuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.RENDERBUFFER,
      depth,
    );
    pickAvailable =
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function draw(global, picking = false) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, picking ? pickBuffer : null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const active = hover || selected;
    for (const [i, object] of objects.entries()) {
      const id = i + 1;
      gl.bindBuffer(gl.ARRAY_BUFFER, object.buffer);
      for (const [slot, size, byte] of [
        [0, 3, 0],
        [1, 3, 12],
        [2, 2, 24],
      ]) {
        gl.enableVertexAttribArray(attributes[slot]);
        gl.vertexAttribPointer(
          attributes[slot],
          size,
          gl.FLOAT,
          false,
          32,
          byte,
        );
      }
      gl.uniformMatrix4fv(
        uniforms.Model,
        false,
        multiply(global, object.model),
      );
      gl.uniform3fv(uniforms.Color, object.color);
      gl.uniform1f(uniforms.Active, active ? (active === id ? 1 : -1) : 0);
      gl.uniform1f(uniforms.Pick, picking ? id : 0);
      gl.uniform1f(uniforms.Ring, id === 4 ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, object.count);
    }
  }

  function describe() {
    const [name, description] = parts[hover || selected];
    if (selection.textContent !== name) selection.textContent = name;
    helper.textContent = description;
    for (const button of partButtons)
      button.setAttribute(
        "aria-pressed",
        String(+button.dataset.part === selected),
      );
    reticle.classList.toggle("visible", !!hover && !!pointer);
  }

  function render(now) {
    frame = 0;
    if (!ready || !inView || document.hidden) return;
    resize();
    if (!paused && !drag && previousFrame)
      ticks += Math.min(now - previousFrame, 42) / 1000;
    previousFrame = now;
    const global = rotation(
      0.06 + offsetY + scrollSpin * 0.34 + Math.sin(ticks * 0.44) * 0.15,
      -0.21 + offsetX + ticks * 0.18 + scrollSpin * 0.89,
      -0.19 + Math.sin(ticks * 0.37) * 0.12,
    );
    if (
      pointer &&
      !drag &&
      pickAvailable &&
      (pointerMoved || (!paused && now - lastPick > 54))
    ) {
      lastPick = now;
      pointerMoved = false;
      draw(global, true);
      const x = Math.min(width - 1, Math.max(0, Math.floor(pointer.u * width)));
      const y = Math.min(
        height - 1,
        Math.max(0, Math.floor((1 - pointer.v) * height)),
      );
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const id = pixel[0] <= 4 ? pixel[0] : 0;
      if (hover !== id) {
        hover = id;
        describe();
      }
    }
    draw(global);
    if (!paused) schedule();
  }

  function schedule() {
    if (!frame && ready && inView && !document.hidden)
      frame = requestAnimationFrame(render);
  }

  function positionPointer(event) {
    const r = canvas.getBoundingClientRect();
    const x = event.clientX - r.left,
      y = event.clientY - r.top;
    reticle.style.left = `${x}px`;
    reticle.style.top = `${y}px`;
    pointer =
      event.pointerType === "mouse"
        ? { u: x / r.width, v: y / r.height }
        : null;
  }

  canvas.addEventListener("pointermove", (event) => {
    positionPointer(event);
    pointerMoved = true;
    if (
      drag &&
      Math.abs(event.clientX - drag.startX) +
        Math.abs(event.clientY - drag.startY) >
        3
    )
      drag.moved = true;
    if (drag && drag.moved) {
      offsetX = drag.x + (event.clientX - drag.startX) * 0.009;
      offsetY = drag.y + (event.clientY - drag.startY) * 0.009;
    }
    schedule();
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {
      startX: event.clientX,
      startY: event.clientY,
      x: offsetX,
      y: offsetY,
      moved: false,
    };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (drag && !drag.moved && hover) select(hover);
    drag = null;
    if (canvas.hasPointerCapture(event.pointerId))
      canvas.releasePointerCapture(event.pointerId);
    schedule();
  });
  canvas.addEventListener("pointercancel", clearPointer);
  canvas.addEventListener("pointerleave", clearPointer);

  function clearPointer() {
    pointer = null;
    hover = 0;
    drag = null;
    describe();
    schedule();
  }

  function select(id) {
    selected = id;
    hover = 0;
    describe();
    schedule();
  }

  function setMotion(value) {
    paused = value;
    previousFrame = 0;
    motionButton.textContent = paused ? "Resume motion" : "Pause motion";
    motionButton.setAttribute("aria-pressed", String(paused));
    schedule();
  }

  function bindControls(enabled) {
    for (const button of [...partButtons, motionButton])
      button.disabled = !enabled;
  }

  for (const button of partButtons)
    button.addEventListener("click", () => select(+button.dataset.part));
  motionButton.addEventListener("click", () => setMotion(!paused));
  reduce.addEventListener("change", (event) => setMotion(event.matches));
  new ResizeObserver(schedule).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    previousFrame = 0;
    schedule();
  }).observe(panel);
  document.addEventListener("visibilitychange", () => {
    previousFrame = 0;
    schedule();
  });
  window.addEventListener(
    "scroll",
    () => {
      if (paused) return;
      const distance = Math.max(0, panel.closest(".hero").offsetHeight || 1);
      scrollSpin = Math.max(0, Math.min(1, window.scrollY / distance));
      schedule();
    },
    { passive: true },
  );

  canvas.addEventListener("webglcontextlost", () => {
    ready = false;
    panel.classList.remove("ready");
    bindControls(false);
    status.textContent = "Static model";
    helper.textContent =
      "Static render of the ingest, routing, compute, and core components.";
  });

  bindControls(true);
  panel.classList.add("ready");
  status.textContent = "WebGL";
  describe();
  setMotion(paused);
})();
