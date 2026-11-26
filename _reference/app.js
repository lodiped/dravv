/* Naciopetro calendar: dependency-free WebGL renderer. Units: 100 mm = 1. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let canvas = $("scene"),
    gl = null;
  try {
    gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch (e) {}
  let software = !gl,
    ctx = null,
    queue = [],
    bindCanvas = null,
    resizeObs = null;
  function initSoftware() {
    software = true;
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    ctx = canvas.getContext("2d");
    const noop = () => {};
    gl = new Proxy(
      {},
      {
        get: (_, key) =>
          key === "getShaderParameter"
            ? () => true
            : key === "getAttribLocation"
              ? () => 0
              : noop,
      },
    );
    document.body.dataset.renderer = "canvas2d";
    if (bindCanvas) bindCanvas();
  }
  if (software) initSoftware();
  if (new URLSearchParams(location.search).has("embed"))
    document.body.classList.add("embed");
  if (new URLSearchParams(location.search).has("edit"))
    document.body.classList.add("edit");
  document.body.dataset.renderer = software ? "canvas2d" : "webgl";
  const VS = `attribute vec3 aPos,aNorm;attribute vec2 aUV;uniform vec3 eye,right,up,forward;uniform vec2 scale;varying vec3 n,p;varying vec2 uv;void main(){vec3 d=aPos-eye;float z=dot(d,forward);gl_Position=vec4(dot(d,right)*scale.x,dot(d,up)*scale.y,1.012*z-.12,z);n=aNorm;p=aPos;uv=aUV;}`;
  const FS = `precision mediump float;uniform sampler2D tex;uniform vec3 color,eye;uniform float useTex,holes,shine,shadow;varying vec3 n,p;varying vec2 uv;void main(){if(shadow>0.5){float r=length((uv-.5)*2.);float a=.29*exp(-r*r*4.)*(1.-smoothstep(.65,1.,r));gl_FragColor=vec4(.14,.19,.15,a);return;}if(holes>.5){float x=(uv.x-.5)*1.7;float k=abs(x-floor(x/.085+.5)*.085);if(abs(x)<.79&&k<.021&&abs(uv.y-.034)<.012)discard;}vec3 c=color;if(useTex>.5)c*=texture2D(tex,uv).rgb;vec3 nn=normalize(n);vec3 l=normalize(vec3(-.5,1.,.85));vec3 fill=normalize(vec3(.7,.5,-1.));float light=.79+.15*max(0.,dot(nn,l))+.09*max(0.,dot(nn,fill));vec3 h=normalize(l+normalize(eye-p));float spec=pow(max(dot(nn,h),0.),42.)*shine;gl_FragColor=vec4(clamp(c*light+spec,0.,1.),1.);}`;
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const U = {};
  for (const n of [
    "eye",
    "right",
    "up",
    "forward",
    "scale",
    "tex",
    "color",
    "useTex",
    "holes",
    "shine",
    "shadow",
  ])
    U[n] = gl.getUniformLocation(prog, n);
  const A = ["aPos", "aNorm", "aUV"].map((n) => gl.getAttribLocation(prog, n));
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  A.forEach((a, i) => {
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(
      a,
      i === 2 ? 2 : 3,
      gl.FLOAT,
      false,
      32,
      [0, 12, 24][i],
    );
  });
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  const V = (x, y, z) => [x, y, z],
    add = (a, b) => a.map((x, i) => x + b[i]),
    sub = (a, b) => a.map((x, i) => x - b[i]),
    mul = (a, k) => a.map((x) => x * k),
    dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
    cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
  const textures = {},
    original = {};
  const keys = [
    "base-front",
    "base-bottom",
    "base-back",
    ...Array.from(
      { length: 26 },
      (_, i) => "page-" + String(i + 1).padStart(2, "0"),
    ),
  ];
  const source = (k) => window.INLINE_ART?.[k] || `assets/${k}.jpg`;
  function loadTexture(url) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        if (software) {
          resolve(im);
          return;
        }
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        try {
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            im,
          );
        } catch (err) {
          if (
            err?.name === "SecurityError" ||
            /insecure/i.test(err?.message || "")
          ) {
            gl.deleteTexture(t);
            initSoftware();
            resolve(im);
            return;
          }
          reject(err);
          return;
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        resolve(t);
      };
      im.onerror = reject;
      im.src = url;
    });
  }
  const white = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, white);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([255, 255, 255, 255]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  let yaw = 0.38,
    pitch = 0.2,
    zoom = 1,
    opening = 1,
    turned = 0,
    flip = null,
    view = "perspective",
    cam = null,
    ready = false,
    dirty = true,
    last = 0;
  const months = [
    "Capa",
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
    "Janeiro 2028",
  ];
  const W = 1.7,
    L = 1.7,
    board = 0.022,
    paper = 0.002,
    TAU = Math.PI * 2;
  function dims() {
    const d = 0.075 + 0.925 * opening,
      h = Math.sqrt(L * L - (d * d) / 4);
    return { d, h, a: Math.asin(d / (2 * L)), top: h + 0.035 };
  }
  function vertex(arr, p, n, u, v) {
    arr.push(...p, ...n, u, v);
  }
  function quad(
    arr,
    ps,
    ns,
    uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ) {
    for (const i of [0, 1, 2, 0, 2, 3])
      vertex(arr, ps[i], Array.isArray(ns[0]) ? ns[i] : ns, ...uv[i]);
  }
  function draw(arr, key, color = [1, 1, 1], holes = 0, shine = 0, shadow = 0) {
    if (software) {
      if (shadow) {
        softShadow();
        return;
      }
      queue.push({ arr, key, color, holes, shine, wire: shine > 0.15 });
      return;
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, textures[key] || white);
    gl.uniform3fv(U.color, color);
    gl.uniform1f(U.useTex, key && textures[key] ? 1 : 0);
    gl.uniform1f(U.holes, holes);
    gl.uniform1f(U.shine, shine);
    gl.uniform1f(U.shadow, shadow);
    gl.drawArrays(gl.TRIANGLES, 0, arr.length / 8);
  }
  function face(
    top,
    bottom,
    normal,
    key,
    depth = 0,
    mirror = false,
    holes = 0,
    shine = 0,
    color = [1, 1, 1],
    u0 = 0,
    u1 = 1,
    v0 = 0,
    v1 = 1,
  ) {
    const t = add(top, mul(normal, depth)),
      b = add(bottom, mul(normal, depth));
    const ps = [
      add(t, V(-W / 2, 0, 0)),
      add(t, V(W / 2, 0, 0)),
      add(b, V(W / 2, 0, 0)),
      add(b, V(-W / 2, 0, 0)),
    ];
    const us = mirror ? [u1, u0] : [u0, u1];
    const arr = [];
    quad(arr, ps, normal, [
      [us[0], v0],
      [us[1], v0],
      [us[1], v1],
      [us[0], v1],
    ]);
    draw(arr, key, color, holes, shine);
    return ps;
  }
  function edges(a, b, color) {
    const arr = [];
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4;
      const n = unit(cross(sub(a[j], a[i]), sub(b[i], a[i])));
      quad(arr, [a[i], a[j], b[j], b[i]], n);
    }
    draw(arr, null, color);
  }
  function boardPanel(t, b, n, key, mirror) {
    const out = face(t, b, n, key, board / 2, mirror, 1, 0.018);
    const inside = face(
      t,
      b,
      mul(n, -1),
      null,
      board / 2,
      !mirror,
      1,
      0,
      [0.55, 0.57, 0.53],
    );
    edges(out, inside, [0.16, 0.3, 0.21]);
  }
  function base(d) {
    const { h, a } = d,
      top = V(0, h, 0.0),
      f = V(0, 0.017, d.d / 2),
      b = V(0, 0.017, -d.d / 2);
    boardPanel(top, f, V(0, Math.sin(a), Math.cos(a)), "base-front", false);
    boardPanel(top, b, V(0, Math.sin(a), -Math.cos(a)), "base-back", true);
    const mid = V(0, 0.017 + Math.sqrt(Math.max(0, 0.25 - (d.d * d.d) / 4)), 0);
    for (const [t, q, v0, v1] of [
      [f, mid, 0, 0.5],
      [mid, b, 0.5, 1],
    ]) {
      const v = unit(sub(q, t)),
        n = unit(cross(V(1, 0, 0), v));
      const out = face(
        t,
        q,
        mul(n, -1),
        "base-bottom",
        board / 2,
        false,
        0,
        0.01,
        [1, 1, 1],
        0,
        1,
        v0,
        v1,
      );
      const ins = face(
        t,
        q,
        n,
        null,
        board / 2,
        false,
        0,
        0,
        [0.53, 0.56, 0.51],
      );
      edges(out, ins, [0.18, 0.29, 0.2]);
    }
  }
  function pageKey(i) {
    return "page-" + String(i + 1).padStart(2, "0");
  }
  function pageGeom(i, d) {
    let angle,
      offset,
      bend = 0;
    const isBack = i < turned;
    angle = isBack ? TAU - d.a : d.a;
    offset = isBack ? -(0.022 + (i + 1) * paper) : 0.022 + (13 - i) * paper;
    if (flip && i === flip.i) {
      const t = flip.t;
      angle = d.a + (TAU - 2 * d.a) * t;
      offset =
        (1 - t) * (0.022 + (13 - i) * paper) - t * (0.022 + (i + 1) * paper);
      bend = 0.26 * Math.sin(Math.PI * t);
    }
    const pivot = V(0, d.top, 0);
    const steps = bend ? 22 : 1,
      rows = [];
    let pos = add(pivot, mul(V(0, -Math.cos(angle), Math.sin(angle)), 0.025));
    for (let j = 0; j <= steps; j++) {
      let v = j / steps,
        ang = angle + bend * Math.sin(Math.PI * v);
      let norm = V(0, Math.sin(ang), Math.cos(ang));
      if (j) {
        const prev = (j - 0.5) / steps,
          aa = angle + bend * Math.sin(Math.PI * prev);
        pos = add(pos, mul(V(0, -Math.cos(aa), Math.sin(aa)), L / steps));
      }
      rows.push({ p: add(pos, mul(norm, offset)), n: norm, v });
    }
    return rows;
  }
  function sheet(i, d) {
    const rows = pageGeom(i, d),
      arr1 = [],
      arr2 = [],
      edge = [];
    function pt(row, x, sign) {
      return add(add(row.p, V(x, 0, 0)), mul(row.n, (sign * paper) / 2));
    }
    for (let j = 0; j < rows.length - 1; j++) {
      const r = rows[j],
        s = rows[j + 1];
      for (const [sign, arr] of [
        [1, arr1],
        [-1, arr2],
      ]) {
        const ps = [
            pt(r, -W / 2, sign),
            pt(r, W / 2, sign),
            pt(s, W / 2, sign),
            pt(s, -W / 2, sign),
          ],
          ns = [r.n, r.n, s.n, s.n].map((n) => mul(n, sign));
        quad(arr, ps, ns, [
          [sign === 1 ? 0 : 1, r.v],
          [sign === 1 ? 1 : 0, r.v],
          [sign === 1 ? 1 : 0, s.v],
          [sign === 1 ? 0 : 1, s.v],
        ]);
      }
      for (const x of [-W / 2, W / 2])
        quad(
          edge,
          [pt(r, x, 1), pt(s, x, 1), pt(s, x, -1), pt(r, x, -1)],
          V(Math.sign(x), 0, 0),
        );
    }
    if (
      !software ||
      i === turned ||
      i === turned - 1 ||
      (flip && Math.abs(i - flip.i) <= 1)
    ) {
      draw(arr1, pageKey(i * 2), [1, 1, 1], 1, 0.045);
      draw(arr2, pageKey(i * 2 + 1), [1, 1, 1], 1, 0.045);
    }
    for (const r of [rows[0], rows.at(-1)])
      quad(
        edge,
        [
          pt(r, -W / 2, 1),
          pt(r, W / 2, 1),
          pt(r, W / 2, -1),
          pt(r, -W / 2, -1),
        ],
        V(0, -1, 0),
      );
    draw(edge, null, [0.87, 0.87, 0.83]);
  }
  function wire(d) {
    const arr = [],
      R = 0.068,
      r = 0.0058,
      centerY = d.top - 0.022;
    function p(x, t, s) {
      const rr = R + r * Math.cos(s);
      return V(
        x + r * Math.sin(s),
        centerY + rr * Math.cos(t),
        rr * Math.sin(t),
      );
    }
    function n(t, s) {
      return V(
        Math.sin(s),
        Math.cos(s) * Math.cos(t),
        Math.cos(s) * Math.sin(t),
      );
    }
    for (let i = -9; i <= 9; i++) {
      for (const x of [i * 0.085 - 0.012, i * 0.085 + 0.012])
        for (let j = 0; j < (software ? 16 : 28); j++)
          for (let k = 0; k < (software ? 5 : 7); k++) {
            const J = software ? 16 : 28,
              K = software ? 5 : 7,
              t0 = (TAU * j) / J,
              t1 = (TAU * (j + 1)) / J,
              s0 = (TAU * k) / K,
              s1 = (TAU * (k + 1)) / K;
            quad(
              arr,
              [p(x, t0, s0), p(x, t1, s0), p(x, t1, s1), p(x, t0, s1)],
              [n(t0, s0), n(t1, s0), n(t1, s1), n(t0, s1)],
            );
          } // paired wire bridge
      const x = i * 0.085;
      const a = V(x - 0.012, centerY - R, 0),
        b = V(x + 0.012, centerY - R, 0);
      quad(
        arr,
        [
          add(a, V(0, 0, -r)),
          add(b, V(0, 0, -r)),
          add(b, V(0, 0, r)),
          add(a, V(0, 0, r)),
        ],
        V(0, -1, 0),
      );
    }
    draw(arr, null, [0.95, 0.96, 0.95], 0, 0.22);
  }
  function shadow(d) {
    const a = [];
    const z = 1.15 + d.d * 0.5;
    quad(
      a,
      [
        V(-1.5, 0.001, -z),
        V(1.5, 0.001, -z),
        V(1.5, 0.001, z),
        V(-1.5, 0.001, z),
      ],
      V(0, 1, 0),
    );
    gl.depthMask(false);
    draw(a, null, [1, 1, 1], 0, 0, 1);
    gl.depthMask(true);
  }
  function camera(d) {
    const aspect = canvas.width / canvas.height,
      dist = (4.35 / zoom) * Math.max(1, 0.78 / aspect),
      target = V(0, d.h * 0.51, 0);
    const eye = add(
      target,
      V(
        dist * Math.cos(pitch) * Math.sin(yaw),
        dist * Math.sin(pitch),
        dist * Math.cos(pitch) * Math.cos(yaw),
      ),
    );
    const fw = unit(sub(target, eye)),
      rt = unit(cross(fw, V(0, 1, 0))),
      up = cross(rt, fw),
      s = 1 / Math.tan(Math.PI / 9);
    cam = { eye, fw, rt, up, sx: s / aspect, sy: s };
    gl.uniform3fv(U.eye, eye);
    gl.uniform3fv(U.forward, fw);
    gl.uniform3fv(U.right, rt);
    gl.uniform3fv(U.up, up);
    gl.uniform2f(U.scale, cam.sx, cam.sy);
  }
  function softShadow() {
    const center = project(V(0, 0.001, 0)),
      a = project(V(1.38, 0.001, 0)),
      b = project(V(0, 0.001, 1.4)),
      rx = Math.max(20, Math.hypot(a[0] - center[0], a[1] - center[1])),
      ry = Math.max(12, Math.abs(b[1] - center[1]));
    ctx.save();
    ctx.translate(...center);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(29,42,33,.25)");
    g.addColorStop(0.5, "rgba(29,42,33,.10)");
    g.addColorStop(1, "rgba(29,42,33,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const punchCache = new WeakMap();
  function punched(im) {
    if (punchCache.has(im)) return punchCache.get(im);
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const q = c.getContext("2d");
    q.drawImage(im, 0, 0);
    for (let j = -9; j <= 9; j++) {
      q.clearRect(
        (0.5 + (j * 0.085) / 1.7 - 0.021 / 1.7) * c.width,
        0.022 * c.height,
        (0.042 / 1.7) * c.width,
        0.024 * c.height,
      );
    }
    punchCache.set(im, c);
    return c;
  }
  function softwareRender() {
    let triangles = [];
    for (const item of queue) {
      const { arr, key, color, holes, shine, wire } = item;
      const im =
        key && textures[key]
          ? holes
            ? punched(textures[key])
            : textures[key]
          : null;
      let groupZ = 0,
        avgY = 0;
      for (let i = 0; i < arr.length; i += 8) {
        groupZ += dot(sub(arr.slice(i, i + 3), cam.eye), cam.fw);
        avgY += arr[i + 1];
      }
      groupZ /= arr.length / 8;
      avgY /= arr.length / 8;
      const floorGroup = avgY < 0.28;
      for (let i = 0; i < arr.length; i += 24) {
        const vs = [0, 8, 16].map((j) => ({
          p: arr.slice(i + j, i + j + 3),
          n: arr.slice(i + j + 3, i + j + 6),
          uv: arr.slice(i + j + 6, i + j + 8),
        }));
        const ctr = mul(
            vs.reduce((a, v) => add(a, v.p), V(0, 0, 0)),
            1 / 3,
          ),
          n = unit(vs.reduce((a, v) => add(a, v.n), V(0, 0, 0)));
        if (dot(n, sub(cam.eye, ctr)) < -0.005 && !wire) continue;
        const z = dot(sub(ctr, cam.eye), cam.fw);
        if (z < 0.1) continue;
        const light =
          0.79 +
          0.15 * Math.max(0, dot(n, unit(V(-0.5, 1, 0.85)))) +
          0.09 * Math.max(0, dot(n, unit(V(0.7, 0.5, -1))));
        const sortZ = wire ? z - 10 : floorGroup ? groupZ + 10 : groupZ;
        function emit(vv) {
          triangles.push({ vs: vv, im, z: sortZ, light, color });
        }
        if (im && arr.length === 48) {
          const N = 7,
            interp = (a, b) => ({
              p: add(
                vs[0].p,
                add(
                  mul(sub(vs[1].p, vs[0].p), a / N),
                  mul(sub(vs[2].p, vs[0].p), b / N),
                ),
              ),
              uv: add(
                vs[0].uv,
                add(
                  mul(sub(vs[1].uv, vs[0].uv), a / N),
                  mul(sub(vs[2].uv, vs[0].uv), b / N),
                ),
              ),
            });
          for (let a = 0; a < N; a++)
            for (let b = 0; b < N - a; b++) {
              emit([interp(a, b), interp(a + 1, b), interp(a, b + 1)]);
              if (a + b < N - 1)
                emit([
                  interp(a + 1, b),
                  interp(a + 1, b + 1),
                  interp(a, b + 1),
                ]);
            }
        } else emit(vs);
      }
    }
    triangles.sort((a, b) => b.z - a.z);
    for (const t of triangles) {
      const p = t.vs.map((v) => project(v.p));
      let clip = p;
      if (t.im) {
        const c = [
          (p[0][0] + p[1][0] + p[2][0]) / 3,
          (p[0][1] + p[1][1] + p[2][1]) / 3,
        ];
        clip = p.map((v) => {
          const d = sub(v, c);
          return add(v, mul(d, 0.4 / (Math.hypot(...d) || 1)));
        });
      }
      ctx.beginPath();
      ctx.moveTo(...clip[0]);
      ctx.lineTo(...clip[1]);
      ctx.lineTo(...clip[2]);
      ctx.closePath();
      if (t.im) {
        const uv = t.vs.map((v) => [
          v.uv[0] * t.im.width,
          v.uv[1] * t.im.height,
        ]);
        const [a, b, c] = uv,
          [x, y, z] = p,
          du = b[0] - a[0],
          dv = b[1] - a[1],
          eu = c[0] - a[0],
          ev = c[1] - a[1],
          det = du * ev - dv * eu;
        if (Math.abs(det) < 0.001) continue;
        const A = ((y[0] - x[0]) * ev - (z[0] - x[0]) * dv) / det,
          C = ((z[0] - x[0]) * du - (y[0] - x[0]) * eu) / det,
          B = ((y[1] - x[1]) * ev - (z[1] - x[1]) * dv) / det,
          D = ((z[1] - x[1]) * du - (y[1] - x[1]) * eu) / det;
        ctx.save();
        ctx.clip();
        ctx.transform(
          A,
          B,
          C,
          D,
          x[0] - A * a[0] - C * a[1],
          x[1] - B * a[0] - D * a[1],
        );
        ctx.filter = "brightness(" + t.light + ")";
        ctx.drawImage(t.im, 0, 0);
        ctx.restore();
      } else {
        ctx.fillStyle =
          "rgb(" +
          t.color
            .map((c) => Math.round(Math.min(1, c * t.light) * 255))
            .join(",") +
          ")";
        ctx.fill();
      }
    }
    queue = [];
  }
  function render() {
    const w = Math.max(
        1,
        Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)),
      ),
      h = Math.max(
        1,
        Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2)),
      );
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (software) {
      ctx.setTransform(
        w / canvas.clientWidth,
        0,
        0,
        h / canvas.clientHeight,
        0,
        0,
      );
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      queue = [];
    }
    const d = dims();
    camera(d);
    shadow(d);
    base(d);
    for (let i = 0; i < 13; i++) sheet(i, d);
    wire(d);
    if (software) softwareRender();
    dirty = false;
  }
  function loop(t) {
    if (flip && !flip.manual) {
      const p = Math.min(1, (t - flip.start) / flip.duration),
        e = p * p * (3 - 2 * p);
      flip.t = flip.from + (flip.to - flip.from) * e;
      dirty = true;
      if (p === 1) {
        turned = flip.to === 1 ? flip.i + 1 : flip.i;
        flip = null;
        update();
      }
    }
    if (dirty && ready) render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  function update() {
    const back = Math.cos(yaw) < 0;
    $("pageTitle").textContent = back
      ? turned === 0
        ? "Verso da base"
        : `Verso · folha ${turned}`
      : months[turned];
    $("pageDetail").textContent = `Folhas viradas: ${turned} de 13`;
    $("counter").textContent = String(turned).padStart(2, "0") + " / 13";
    $("progress").style.width = (turned / 13) * 100 + "%";
    $("prev").disabled = turned === 0 || !!flip;
    $("next").disabled = turned === 13 || !!flip;
    $("zoom").value = Math.round(zoom * 100);
    $("zoomValue").value = Math.round(zoom * 100) + "%";
    $("opening").value = Math.round(opening * 100);
    $("openValue").value = Math.round(opening * 100) + "%";
    $("viewLabel").textContent = {
      front: "Frente",
      back: "Verso",
      side: "Lateral",
      perspective: "Perspectiva",
      free: "Rotação livre",
    }[view];
    document
      .querySelectorAll("[data-view]")
      .forEach((b) => b.classList.toggle("selected", b.dataset.view === view));
    dirty = true;
  }
  function startFlip(dir) {
    if (flip || (dir > 0 && turned === 13) || (dir < 0 && turned === 0)) return;
    flip = {
      i: dir > 0 ? turned : turned - 1,
      t: dir > 0 ? 0 : 1,
      from: dir > 0 ? 0 : 1,
      to: dir > 0 ? 1 : 0,
      start: performance.now(),
      duration: 750,
      manual: false,
    };
    update();
  }
  function setView(v) {
    view = v;
    [yaw, pitch] = {
      front: [0, 0.07],
      back: [Math.PI, 0.07],
      side: [Math.PI / 2, 0.14],
      perspective: [0.38, 0.2],
    }[v];
    update();
  }
  function setZoom(v) {
    zoom = Math.max(0.65, Math.min(2.2, v));
    update();
  }
  function setOpen(v) {
    if (flip) return;
    opening = Math.max(0, Math.min(1, v));
    update();
  }
  $("prev").onclick = () => startFlip(-1);
  $("next").onclick = () => startFlip(1);
  $("reset").onclick = () => {
    setView("perspective");
    setZoom(1);
    setOpen(1);
  };
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => (b.onclick = () => setView(b.dataset.view)));
  $("zoom").oninput = (e) => setZoom(+e.target.value / 100);
  $("opening").oninput = (e) => setOpen(+e.target.value / 100);
  $("closeBase").onclick = () => setOpen(0);
  $("openBase").onclick = () => setOpen(1);
  function project(p) {
    const d = sub(p, cam.eye),
      z = dot(d, cam.fw);
    return [
      (((dot(d, cam.rt) * cam.sx) / z + 1) * canvas.clientWidth) / 2,
      ((1 - (dot(d, cam.up) * cam.sy) / z) * canvas.clientHeight) / 2,
    ];
  }
  function hit(x, y) {
    if (!cam || flip) return null;
    const back = Math.cos(yaw) < 0,
      i = back ? turned - 1 : turned;
    if (i < 0 || i > 12) return null;
    const rows = pageGeom(i, dims()),
      t = rows[0],
      b = rows.at(-1);
    const ps = [
      project(add(t.p, V(-W / 2, 0, 0))),
      project(add(t.p, V(W / 2, 0, 0))),
      project(add(b.p, V(W / 2, 0, 0))),
      project(add(b.p, V(-W / 2, 0, 0))),
    ];
    let signs = ps.map((p, j) => {
      const q = ps[(j + 1) % 4];
      return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    });
    if (!(signs.every((v) => v >= 0) || signs.every((v) => v <= 0)))
      return null;
    return {
      dir: back ? -1 : 1,
      corner:
        Math.min(...[ps[2], ps[3]].map((p) => Math.hypot(x - p[0], y - p[1]))) <
        70,
    };
  }
  let gesture = null;
  const pointers = new Map();
  let pinch = 0;
  function loc(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function finish(e, cancel = false) {
    pointers.delete(e.pointerId);
    if (pointers.size) {
      gesture = null;
      return;
    }
    if (flip?.manual) {
      let f = flip,
        commit = !cancel && (f.dir > 0 ? f.t > 0.22 : f.t < 0.78);
      f.from = f.t;
      f.to = commit ? (f.dir > 0 ? 1 : 0) : f.dir > 0 ? 0 : 1;
      f.manual = false;
      f.start = performance.now();
      f.duration = 400;
      update();
    } else if (!cancel && gesture && !gesture.moved && gesture.hit)
      startFlip(gesture.hit.dir);
    gesture = null;
    pinch = 0;
  }
  bindCanvas = () => {
    resizeObs?.disconnect();
    resizeObs = new ResizeObserver(() => (dirty = true));
    resizeObs.observe(canvas);
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      const [x, y] = loc(e);
      pointers.set(e.pointerId, [x, y]);
      if (pointers.size === 2) {
        if (flip?.manual) flip = null;
        gesture = null;
        pinch = Math.hypot(...sub(...pointers.values()));
        return;
      }
      const h = hit(x, y);
      gesture = {
        x,
        y,
        lx: x,
        ly: y,
        moved: false,
        hit: h,
        mode: h?.corner ? "leaf" : "orbit",
      };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      const [x, y] = loc(e);
      pointers.set(e.pointerId, [x, y]);
      if (pointers.size === 2) {
        const q = Math.hypot(...sub(...pointers.values()));
        if (pinch) setZoom((zoom * q) / pinch);
        pinch = q;
        return;
      }
      if (!gesture) return;
      const g = gesture,
        dx = x - g.lx,
        dy = y - g.ly;
      g.lx = x;
      g.ly = y;
      const distance = Math.hypot(x - g.x, y - g.y);
      if (distance > 6) g.moved = true;
      if (!g.moved) return;
      if (g.mode === "leaf" && g.hit) {
        if (!flip) {
          let dir = g.hit.dir;
          flip = {
            i: dir > 0 ? turned : turned - 1,
            t: dir > 0 ? 0 : 1,
            manual: true,
            dir,
          };
        }
        const progress = Math.min(0.99, distance / 220);
        flip.t = flip.dir > 0 ? progress : 1 - progress;
        dirty = true;
      } else {
        yaw -= dx * 0.008;
        pitch = Math.max(-1.2, Math.min(1.35, pitch + dy * 0.007));
        view = "free";
        update();
      }
    });
    canvas.addEventListener("pointerup", (e) => finish(e));
    canvas.addEventListener("pointercancel", (e) => finish(e, true));
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        setZoom(zoom * Math.exp(-e.deltaY * 0.001));
      },
      { passive: false },
    );
  };
  bindCanvas();
  document.addEventListener("keydown", (e) => {
    if (
      ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(
        document.activeElement.tagName,
      )
    )
      return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      startFlip(1);
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      startFlip(-1);
    }
  });
  $("export").onclick = () => {
    render();
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const c = out.getContext("2d"),
      g = c.createLinearGradient(0, 0, out.width, out.height);
    g.addColorStop(0, "#e6eae7");
    g.addColorStop(0.6, "#f9faf8");
    g.addColorStop(1, "#e3e8e3");
    c.fillStyle = g;
    c.fillRect(0, 0, out.width, out.height);
    c.drawImage(canvas, 0, 0);
    try {
      out.toBlob((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `naciopetro-calendario-${String(turned).padStart(2, "0")}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    } catch (e) {
      status(
        "Exportação indisponível ao abrir via file://. Use um servidor local.",
      );
    }
  };
  // Artwork editing. PDF.js is optional and only loaded on PDF import.
  const status = (s) => ($("status").textContent = s);
  keys.forEach((k, i) => {
    const o = document.createElement("option");
    o.value = k;
    o.textContent =
      i < 3
        ? ["Base · frente", "Base · fundo", "Base · verso"][i]
        : `Miolo · página ${i - 2} (${(i - 3) % 2 ? "verso" : "frente"})`;
    $("face").append(o);
  });
  async function replace(k, url) {
    const t = await loadTexture(url);
    if (textures[k] && textures[k] !== original[k])
      gl.deleteTexture(textures[k]);
    textures[k] = t;
    dirty = true;
  }
  $("imageUpload").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      await replace($("face").value, url);
      status("Imagem substituída. Alteração válida nesta sessão.");
    } catch (err) {
      status("Não foi possível ler a imagem.");
    } finally {
      URL.revokeObjectURL(url);
      e.target.value = "";
    }
  };
  $("restoreArt").onclick = () => {
    for (const k of keys) {
      if (textures[k] && textures[k] !== original[k])
        gl.deleteTexture(textures[k]);
      textures[k] = original[k];
    }
    dirty = true;
    status("Artes originais restauradas.");
  };
  let pdfLib;
  async function pdfjs() {
    if (!pdfLib) {
      pdfLib =
        await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
      pdfLib.GlobalWorkerOptions.workerSrc =
        "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
    }
    return pdfLib;
  }
  function crop(src, x, y, w, h, rotation = 0) {
    const c = document.createElement("canvas");
    c.width = rotation ? Math.round(h) : Math.round(w);
    c.height = rotation ? Math.round(w) : Math.round(h);
    const ctx = c.getContext("2d");
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(rotation);
    ctx.drawImage(src, x, y, w, h, -w / 2, -h / 2, w, h);
    return c;
  }
  async function importPdf(file, isBase) {
    const inputId = isBase ? "basePDF" : "pagesPDF";
    const otherId = isBase ? "pagesPDF" : "basePDF";
    $(inputId).disabled = $(otherId).disabled = true;
    try {
      status("Carregando leitor de PDF…");
      const pdf = await (
        await pdfjs()
      ).getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const count = isBase ? 1 : 26;
      if (pdf.numPages !== count)
        throw Error(`O PDF precisa ter ${count} página(s).`);
      const prepared = [];
      for (let i = 1; i <= count; i++) {
        status(`Preparando página ${i} de ${count}…`);
        const p = await pdf.getPage(i),
          v = p.getViewport({ scale: 2.4 }),
          c = document.createElement("canvas");
        c.width = Math.ceil(v.width);
        c.height = Math.ceil(v.height);
        await p.render({ canvasContext: c.getContext("2d"), viewport: v })
          .promise;
        const m = ((Number($("margin").value) * 72) / 25.4) * 2.4,
          w = v.width - 2 * m,
          h = v.height - 2 * m;
        if (
          w <= 0 ||
          h <= 0 ||
          Math.abs(w / h - (isBase ? 440 / 170 : 1)) > 0.025
        )
          throw Error(
            "Proporção fora do esperado. Confira o formato e a margem de corte.",
          );
        if (isBase) {
          const a = (w * 170) / 440,
            b = (w * 100) / 440;
          for (const [k, x, ww, r] of [
            ["base-front", 0, a, Math.PI / 2],
            ["base-bottom", a, b, Math.PI / 2],
            ["base-back", a + b, a, -Math.PI / 2],
          ])
            prepared.push([
              k,
              crop(c, m + x, m, ww, h, r).toDataURL("image/jpeg", 0.95),
            ]);
        } else
          prepared.push([
            pageKey(i - 1),
            crop(c, m, m, w, h).toDataURL("image/jpeg", 0.95),
          ]);
        p.cleanup();
      }
      for (const [k, url] of prepared) await replace(k, url);
      await pdf.destroy();
      status("PDF aplicado. Alterações válidas nesta sessão.");
    } catch (err) {
      status(
        "Não foi possível importar: " +
          (err.message || err) +
          ". Confira a conexão e as margens.",
      );
    } finally {
      $(inputId).disabled = $(otherId).disabled = false;
      $(inputId).value = "";
    }
  }
  $("basePDF").onchange = (e) => {
    if (e.target.files[0]) importPdf(e.target.files[0], true);
  };
  $("pagesPDF").onchange = (e) => {
    if (e.target.files[0]) importPdf(e.target.files[0], false);
  };
  Promise.all(
    keys.map(async (k) => {
      textures[k] = original[k] = await loadTexture(source(k));
    }),
  )
    .then(() => {
      ready = true;
      update();
    })
    .catch(() => {
      $("error").hidden = false;
      $("error").textContent =
        "Não foi possível carregar as artes. Mantenha a pasta assets junto ao arquivo HTML.";
    });
})();
