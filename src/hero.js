// Cảnh đầu trang: mặt sàn khối vuông, tên studio nhô lên từ sàn. Viết thẳng bằng WebGL2, không dùng thư viện ngoài.
// Máy không có WebGL2 thì trang tự hiện chữ thường thay thế. Khi có media/studio/hero.jpg thì tệp này không được tải.
(() => {
  // Mỗi chữ là một lưới ô vuông: "bề rộng:các hàng viết ở hệ 16"
  const BIG = {
    H: '16:f81f.f81f.f81f.f81f.f81f.f81f.f81f.ffff.ffff.ffff.f81f.f81f.f81f.f81f.f81f.f81f',
    A: '18:fc0.fc0.1fe0.1fe0.1fe0.3ff0.3ff0.7cf8.7cf8.7cf8.fffc.fffc.fffc.1fffe.1f03e.3f03f',
    I: '5:1f.1f.1f.1f.1f.1f.1f.1f.1f.1f.1f.1f.1f.1f.1f.1f',
    C: '16:7e0.1ffc.3ffe.7ffe.7c3f.7c1f.fc1f.f800.f800.fc0f.7c1f.7c1f.7ffe.3ffe.1ffc.7f0',
    O: '18:1fe0.7ff8.fffc.1fffe.1f87e.3f03f.3f03f.3f03f.3f03f.3f03f.3f03f.1f87e.1fffe.fffc.7ff8.1fe0',
    S: '15:7f0.1ffc.3ffe.3f7e.3e1f.3f00.3ff0.3ffc.1ffe.3ff.3f.7c1f.3fff.3ffe.1ffc.7f0',
    T: '16:ffff.ffff.ffff.ffff.7e0.7e0.7e0.7e0.7e0.7e0.7e0.7e0.7e0.7e0.7e0.7e0',
    U: '16:f81f.f81f.f81f.f81f.f81f.f81f.f81f.f81f.f81f.f81f.f81f.fc3f.7ffe.7ffe.3ffc.ff0',
    D: '16:7f80.fff8.fffc.fffe.fc7e.fc3f.fc1f.fc1f.fc1f.fc1f.fc3f.fc3e.fffe.fffc.fff8.ffe0'
  };
  const SMALL = {
    S: '9:7c.fe.1e7.1f8.fe.1f.1c7.ff.7c',
    T: '9:1ff.1ff.38.38.38.38.38.38.38',
    U: '9:1c7.1c7.1c7.1c7.1c7.1c7.1ef.fe.7c',
    D: '9:1f8.1fe.1cf.1c7.1c7.1c7.1cf.1fe.1fc',
    I: '3:7.7.7.7.7.7.7.7.7',
    O: '10:78.1fe.3cf.387.387.387.3cf.1fe.fc'
  };
  const box = document.querySelector('.hero');
  const canvas = box?.querySelector('canvas');
  if (!canvas) return;
  // Trình duyệt không dùng được card đồ hoạ thì phải vẽ bằng CPU: bỏ khử răng cưa và giảm số điểm ảnh ngay từ đầu
  const probe = document.createElement('canvas').getContext('webgl2');
  const name = probe ? String(probe.getParameter(probe.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || probe.RENDERER)) : '';
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  const cpu = /basic render|swiftshader|llvmpipe|software/i.test(name);
  const gl = canvas.getContext('webgl2', { antialias: !cpu, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const VS = `#version 300 es
  precision highp float; precision highp int;
  uniform highp sampler2D uMask; uniform ivec2 uSize; uniform mat4 uCam; in float aCell; uniform vec3 uPtr, uEye; uniform float uTime, uRise, uTall;
  out vec3 vPos; out vec2 vUv; flat out vec3 vN; flat out float vKind, vTop, vRnd;
  void main() {
    ivec2 g = ivec2(int(aCell) % uSize.x, int(aCell) / uSize.x);
    float kind = floor(texelFetch(uMask, g, 0).r * 255. + .5), r = fract(aCell); // phần nguyên là số thứ tự ô, phần lẻ là số ngẫu nhiên của ô
    vec2 c = vec2(g) - vec2(uSize) * .5 + .5;
    // Chữ trồi lên lần lượt từ trái sang phải
    float k = clamp((uRise - (c.x / float(uSize.x) + .5) * .9 - r * .35) / .55, 0., 1.);
    float up = 1. - pow(1. - k, 3.) * cos(k * 5.);
    float h = .9 * sin(c.x * .09 + uTime * .7) * sin(c.y * .11 - uTime * .5) * (kind > 0. ? .3 : 1.);
    h += step(.97, r) * (.6 + .6 * sin(uTime * .9 + r * 900.)) * (kind > 0. ? .25 : 1.);
    float d = distance(c, uPtr.xy);
    h += uPtr.z * (kind > 0. ? 1.1 : 2.6) * exp(-d * d / 46.);
    h += kind > 0. ? up * uTall : 0.;
    int f = gl_VertexID / 6, v = gl_VertexID % 6;
    vec2 q = vec2(v == 1 || v == 2 || v == 4 ? 1. : 0., v == 2 || v == 4 || v == 5 ? 1. : 0.);
    const float a = .5; vec3 p;
    if (f == 0) { p = vec3(mix(-a, a, q.x), 0., mix(a, -a, q.y)); vN = vec3(0., 1., 0.); }
    else if (f == 1) { p = vec3(mix(-a, a, q.x), (q.y - 1.) * (h + 3.), a); vN = vec3(0., 0., 1.); }
    else { float s = uEye.x > c.x ? 1. : -1.; // chỉ dựng mặt bên đang quay về phía máy quay
      p = vec3(a * s, (q.y - 1.) * (h + 3.), mix(a, -a, q.x) * s); vN = vec3(s, 0., 0.); }
    p += vec3(c.x, h, c.y);
    vPos = p; vUv = q; vKind = kind; vTop = h; vRnd = r;
    gl_Position = uCam * vec4(p, 1.);
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  uniform highp sampler2D uShade; uniform ivec2 uSize; uniform vec3 uPtr; uniform vec2 uFade; uniform float uRise;
  in vec3 vPos; in vec2 vUv; flat in vec3 vN; flat in float vKind, vTop, vRnd;
  out vec4 o;
  void main() {
    vec3 col = vec3(.03, .0335, .036) * (.7 + .7 * vRnd);
    if (vKind > 1.5) col = vec3(.8, .81, .79); else if (vKind > .5) col = vec3(.93, .5, .014);
    const vec3 L = vec3(-.606, .723, -.332);
    float top = step(.5, vN.y), floorTop = top * step(vKind, .5);
    float lit = mix(1., 1. - texture(uShade, vPos.xz / vec2(uSize) + .5).r, floorTop * min(uRise, 1.));
    vec3 P = vec3(uPtr.x, 9., uPtr.y) - vPos; float pd = length(P);
    float lamp = uPtr.z * max(dot(vN, P / pd), 0.) * 260. / (60. + pd * pd);
    float shade = .1 + 1.2 * max(dot(vN, L), 0.) * lit;
    vec3 c = col * (shade * vec3(1., .985, .95) + lamp * vec3(1., .86, .62) * (vKind > .5 ? .16 : 2.6));
    c *= mix(clamp(.42 + (vPos.y + .6) / 7., .3, 1.), 1., top);
    // Khe giữa các ô, tự mờ đi khi ô quá nhỏ để không bị nhiễu hạt
    vec2 q = top > .5 ? vUv : vec2(vUv.x, .5), w = fwidth(q), e = min(q, 1. - q);
    vec2 line = (1. - smoothstep(vec2(.02), vec2(.05) + w, e)) * clamp(.3 - w, 0., .2) * 5.;
    c *= 1. - .72 * max(line.x, line.y);
    vec2 m = vPos.xz / uFade; c *= 1. - smoothstep(.35, 1., length(m));
    o = vec4(pow(c, vec3(1. / 2.2)), 1.);
  }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(prog, 0, 'aCell');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  const U = Object.fromEntries(['uMask', 'uShade', 'uSize', 'uCam', 'uPtr', 'uTime', 'uRise', 'uTall', 'uEye', 'uFade'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.enable(gl.DEPTH_TEST);
  gl.uniform1i(U.uMask, 0); gl.uniform1i(U.uShade, 1);
  // Hai nhóm ô: sàn chỉ cần mặt trên, chữ và ô nhô cao cần thêm mặt bên
  const group = () => { const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); return { vao, buf, n: 0 }; };
  const flats = group(), talls = group();
  const fill = (g, list) => { gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW); g.n = list.length; };
  const fract = (v) => v - Math.floor(v), hash = (x, y) => fract(Math.sin(x * 41.3 + y * 289.1) * 43758.5453);
  const texture = (unit, w, h, data, filter) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  };

  // ---------- Xếp chữ lên sàn ----------
  let W, D, word, tall;
  const GAP = (font) => (font === BIG ? 2 : 1);
  const widthOf = (font, text) => [...text].reduce((n, ch) => n + parseInt(font[ch], 10) + GAP(font), -GAP(font));
  
  function layout(portrait) {
    const lines = portrait ? [['HAI', BIG, 1], ['CHO', BIG, 1], ['STUDIO', SMALL, 2]] : [['HAICHO', BIG, 1], ['STUDIO', BIG, 2]];
    const rows = lines.map(([, f]) => (f === BIG ? 16 : 9)), w = Math.max(...lines.map(([t, f]) => widthOf(f, t)));
    const h = rows.reduce((a, b) => a + b + 4, -4);
    W = portrait ? w + 60 : w + 112; D = portrait ? h + 110 : h + 100;
    word = { w, h }; tall = portrait ? 4 : 5;
    const map = new Uint8Array(W * D);
    let y = Math.round((D - h) / 2);
    lines.forEach(([text, font, kind], n) => {
      const gap = GAP(font) + (portrait ? 0 : (w - widthOf(font, text)) / (text.length - 1));
      let x = (W - w) / 2;
      for (const ch of text) {
        const [cw, body] = font[ch].split(':');
        body.split('.').forEach((hex, j) => { const bits = parseInt(hex, 16); for (let i = 0; i < cw; i++) if ((bits >> (cw - 1 - i)) & 1) map[(y + j) * W + Math.round(x) + i] = kind; });
        x += +cw + gap;
      }
      y += rows[n] + 4;
    });
    texture(0, W, D, map, gl.NEAREST);
    // Bóng chữ đổ xuống sàn, tính sẵn một lần: dò ngược về phía nguồn sáng xem có chữ nào che không
    const Q = 4, shade = new Uint8Array(W * Q * D * Q), lx = -.606 / .723, lz = -.332 / .723;
    for (let b = 0; b < D * Q; b++) for (let a = 0; a < W * Q; a++) {
      for (let up = .2; up < tall; up += .45) {
        const x = Math.floor((a + .5) / Q + lx * up), z = Math.floor((b + .5) / Q + lz * up);
        if (x >= 0 && z >= 0 && x < W && z < D && map[z * W + x]) { shade[b * W * Q + a] = 255; break; }
      }
    }
    texture(1, W * Q, D * Q, shade, gl.LINEAR);
    const a = [], b = [];
    for (let n = 0; n < W * D; n++) {
      const x = n % W, z = Math.floor(n / W);
      if (Math.hypot((x - W / 2) / W, (z - D / 2) / D) > .53) continue; // ngoài vùng tối hẳn thì khỏi vẽ
      const r = hash(x, z) * .99;
      (map[n] || r > .96 ? b : a).push(n + r);
    }
    fill(flats, a); fill(talls, b);
    gl.uniform2i(U.uSize, W, D);
    gl.uniform2f(U.uFade, W * .52, D * .52);
  }

  // ---------- Máy quay ----------
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const TAN = Math.tan(13 * Math.PI / 180);
  let aspect = 1, dist = 100, cam;
  function look(yaw, pitch, far, tz) {
    const t = [0, 0, tz], e = [Math.sin(yaw) * Math.cos(pitch) * far, Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far + tz];
    const f = unit(sub(t, e)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
    return { e, f, r, u };
  }
  const project = (c, p) => { const d = sub(p, c.e), z = dot(d, c.f); return [dot(d, c.r) / (z * TAN * aspect), dot(d, c.u) / (z * TAN)]; };
  function matrix({ e, f, r, u }) {
    const n = 5, far = 900, a = 1 / (TAN * aspect), b = 1 / TAN, A = (far + n) / (far - n), B = -2 * far * n / (far - n);
    return new Float32Array([r[0] * a, u[0] * b, f[0] * A, f[0], r[1] * a, u[1] * b, f[1] * A, f[1], r[2] * a, u[2] * b, f[2] * A, f[2], -dot(r, e) * a, -dot(u, e) * b, -dot(f, e) * A + B, -dot(f, e)]);
  }
  let portrait = null, base, budget = cpu ? 3.4e5 : 3.2e6, slow = 0, prev = 0; // budget: số điểm ảnh tối đa mỗi khung
  function resize() {
    const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt((calm ? 3.2e6 : budget) / (w * h)));
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    aspect = w / h;
    if (portrait !== aspect < .95) layout(portrait = aspect < .95);
    base = portrait ? { yaw: -.22, pitch: 1.02, tz: 7 } : { yaw: -.27, pitch: .9, tz: 6 };
    // Lùi máy quay tới khi cả cụm chữ nằm gọn trong khung
    for (dist = 60; dist < 600; dist += 2) {
      const c = look(base.yaw, base.pitch, dist, base.tz);
      const pts = [-1, 1].flatMap((i) => [-1, 1].map((j) => project(c, [i * word.w / 2, tall, j * word.h / 2])));
      if (pts.every(([x, y]) => Math.abs(x) < (portrait ? .92 : .9) && y < .84 && y > (portrait ? -.42 : -.6))) break;
    }
  }

  // ---------- Con trỏ và vòng vẽ ----------
  const ptr = { x: 0, y: 0, p: 0, tx: -30, ty: -10, tp: 1, sx: 0, sy: 0, last: -9e9 };
  box.addEventListener('pointermove', (ev) => {
    const b = canvas.getBoundingClientRect(), nx = (ev.clientX - b.left) / b.width * 2 - 1, ny = 1 - (ev.clientY - b.top) / b.height * 2;
    const d = cam.f.map((v, i) => v + cam.r[i] * nx * TAN * aspect + cam.u[i] * ny * TAN), k = -cam.e[1] / d[1];
    ptr.tx = cam.e[0] + d[0] * k; ptr.ty = cam.e[2] + d[2] * k; ptr.sx = nx; ptr.sy = ny; ptr.last = performance.now();
  }, { passive: true });
  let t0 = 0, cx = 0, cy = 0, raf = 0, seen = true;
  function draw(now) {
    raf = 0;
    if (!t0) t0 = now;
    // Khung hình chậm liên tục thì giảm độ nét; đã giảm hết mức mà vẫn chậm thì dừng ở một khung tĩnh nét
    if (!calm && prev && now - prev < 400) {
      slow = now - prev > 30 ? slow + (now - prev) / 30 : Math.max(0, slow - 1);
      if (slow > 30) { slow = 0; if (budget > 2e5) budget *= .6; else calm = true; resize(); }
    }
    prev = now;
    const t = calm ? 3 : (now - t0) / 1000;
    if (now - ptr.last > 3500) { ptr.tx = Math.sin(t * .45 - 1) * word.w * .5; ptr.ty = Math.sin(t * .31) * word.h * .5; ptr.sx *= .98; ptr.sy *= .98; }
    ptr.x += (ptr.tx - ptr.x) * .09; ptr.y += (ptr.ty - ptr.y) * .09; cx += (ptr.sx - cx) * .05; cy += (ptr.sy - cy) * .05;
    const out = Math.min(Math.max(scrollY / box.clientHeight, 0), 1), rise = calm ? 9 : Math.max(0, t - .15) * 1.15;
    cam = look(base.yaw + cx * .07 + out * .25, base.pitch - cy * .04 - out * .3, dist * (1 + .16 * Math.max(0, 1 - t / 2.2) ** 3) * (1 - out * .18), base.tz);
    gl.uniformMatrix4fv(U.uCam, false, matrix(cam));
    gl.uniform3f(U.uPtr, ptr.x, ptr.y, Math.min(t / 2, 1)); gl.uniform3f(U.uEye, ...cam.e);
    gl.uniform1f(U.uTime, t); gl.uniform1f(U.uRise, rise); gl.uniform1f(U.uTall, tall * (1 - out * .55));
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(flats.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, flats.n);
    gl.bindVertexArray(talls.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, talls.n);
    box.classList.add('gl');
    if (!calm) next();
  }
  const next = () => { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(draw); };
  canvas.addEventListener('webglcontextlost', () => { seen = false; box.classList.remove('gl'); });
  new ResizeObserver(() => { resize(); next(); }).observe(box);
  new IntersectionObserver(([x]) => { seen = x.isIntersecting; next(); }).observe(box);
  document.addEventListener('visibilitychange', next);
})();
