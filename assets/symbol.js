// The big symbol at the top of a paper. Touch it and it breaks into shards that move the way that paper's
// founders do (steam off a menu, a shop rolling away, a heartbeat), then it puts itself back together.
// The motion's name comes from symbols.py. Every shard's place is worked out from the clock alone.
(() => {
  const hero = document.querySelector('[data-hero]');
  if (!hero) return;
  const spot = hero.querySelector('[data-sym]'), canvas = hero.querySelector('canvas'), art = spot.querySelector('svg');
  const MOTIONS = ['lines', 'steam', 'gap', 'stir', 'rings', 'leaves', 'roll', 'blocks', 'heart'];
  const LENGTH = 2.1, HOLD = { lines: .9, gap: .5, rings: 1, heart: 1.6, blocks: .5 }[spot.dataset.sym] || 0, REWIND = 1.5;
  const mode = Math.max(0, MOTIONS.indexOf(spot.dataset.sym));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const VERT = `
    attribute vec2 o, c; attribute vec4 r;
    uniform vec2 R, B; uniform float T, N, Z, M;
    varying vec2 uv; varying float fade, glint;
    float is(float m) { return step(abs(M - m), .5); }
    vec2 turn(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
    void main() {
      vec2 d = c - B, p = c, s = vec2(1.); float n = length(d) / Z, e, spin = 0., flip = 1.; fade = 1.;
      float wait = r.w * .25;
      if (M < .5) {                       // lines: pieces file themselves into rows of text
        float row = floor(r.x * 7.); e = smoothstep(0., 1., T - row * .09 - r.w * .15);
        p = mix(c, B + Z * vec2((r.y - .5) * (row == 3. ? 1. : 1.75), (row - 3.) * .155 + sin(N * 2. + r.y * 5. + row) * .012), e);
        s = mix(vec2(1.), vec2(1.7, .55), e);
      } else if (M < 1.5) {               // steam: up and swaying
        float t = max(0., T - wait - (.5 - d.y / Z) * .35); e = t;
        p += Z * vec2(sin(t * 3.2 + r.x * 6.28 + c.y / Z * 5.) * .2 * t, -(.28 + r.z * .5) * t * t);
        spin = (r.y - .5) * 3. * t; fade = 1. - smoothstep(.9, 1.6, t);
      } else if (M < 2.5) {               // gap: the halves pull apart
        e = smoothstep(0., 1., T - r.w * .3); float side = d.x < 0. ? -1. : 1.;
        p += Z * e * vec2(side * (.34 + r.z * .22) , (r.y - .5) * .16 + sin(N * 2.4 + r.x * 6.28) * .014);
        spin = (r.y - .5) * 1.3 * e;
      } else if (M < 3.5) {               // stir: round the bowl
        e = smoothstep(0., 1.7, T - r.w * .2);
        p = B + turn(d, e * (8. - 7. * min(1., n))) * (1. + e * (.35 + r.z * .8));
        spin = e * 4. * (r.y - .5); fade = 1. - .25 * e;
      } else if (M < 4.5) {               // rings: sound going out
        float ring = floor(r.x * 4.); e = smoothstep(0., .9, T - ring * .13 - r.w * .1);
        float a = r.y * 6.2832 + N * .25 * (mod(ring, 2.) < 1. ? 1. : -1.);
        p = mix(c, B + Z * (.2 + ring * .17 + .025 * sin(N * 7. - ring * 1.5)) * vec2(cos(a), sin(a)), e);
        s = mix(vec2(1.), vec2(1.25, .8), e); spin = (a + 1.57) * e;
      } else if (M < 5.5) {               // leaves: carried off by the wind
        float t = max(0., T - wait - (.5 - d.x / Z) * .5); e = t;
        p += Z * vec2((.35 + r.z * .5) * t * t + sin(t * 4. + r.x * 6.28) * .1 * t, sin(t * 2.6 + r.y * 6.28) * .17 * t + .16 * t * t * (r.y - .15));
        spin = (r.x - .5) * 6. * t; flip = cos(t * (2. + r.z * 6.)); fade = 1. - smoothstep(1.1, 1.75, t);
      } else if (M < 6.5) {               // roll: the whole shop wheels away
        float t = max(0., T - r.w * r.w * .3), a = 1.5 * t * t; e = t;
        p = B + turn(d, a) * (1. + .12 * t * r.z) + vec2(-a * Z * .46, 0.); spin = a;
        fade = 1. - smoothstep(1.45, 1.8, t);
      } else if (M < 7.5) {               // blocks: down they come, with a bounce
        float t = max(0., T - (.5 - d.y / Z) * .45 - r.w * .12), floorY = B.y + Z * (.56 - r.x * r.x * .24);
        float fall = c.y + Z * 2.1 * t * t, hit = sqrt(max(0., (floorY - c.y) / (Z * 2.1))); e = t;
        p.y = t < hit ? fall : floorY - Z * .12 * abs(sin((t - hit) * 7.)) * exp(-(t - hit) * 4.);
        p.x += Z * (r.y - .5) * .95 * smoothstep(0., .9, t); spin = (r.z - .5) * 5. * min(t, hit + .25);
      } else {                            // heart: two beats
        e = smoothstep(0., .9, T - r.w * .25); float a = r.x * 6.2832, k = fract(N * .95);
        float beat = exp(-pow((k - .12) * 14., 2.)) + .7 * exp(-pow((k - .34) * 14., 2.));
        vec2 h = vec2(16. * pow(sin(a), 3.), -(13. * cos(a) - 5. * cos(2. * a) - 2. * cos(3. * a) - cos(4. * a))) / 16.;
        p = mix(c, B + Z * .46 * h * mix(.18, 1., sqrt(r.y)) * (1. + .13 * beat), e); spin = (r.z - .5) * 2. * e;
      }
      vec2 q = turn(vec2(o.x * mix(1., flip, .85), o.y) * s, spin);
      glint = (1. - abs(flip)) * .2; uv = (c + o) / R;
      gl_Position = vec4((p + q) / R * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    }`;
  const FRAG = `
    precision mediump float; uniform sampler2D K; varying vec2 uv; varying float fade, glint;
    void main() { vec4 k = texture2D(K, uv); gl_FragColor = vec4(min(k.rgb + glint * k.a, vec3(k.a)), k.a) * fade; }`;

  let gl, u, count = 0, frame = 0, box, busy = false, limit = 0;
  const picture = new Image();
  picture.src = 'data:image/svg+xml,' + encodeURIComponent(art.outerHTML.replace('<svg', '<svg width="800" height="800"'));

  function prepare() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2, 4096 / Math.max(W, H));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl = gl || canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return false;
    const at = canvas.getBoundingClientRect(), a = art.getBoundingClientRect();
    box = { x: a.left - at.left, y: a.top - at.top, s: a.width };
    const ink = document.createElement('canvas'); ink.width = canvas.width; ink.height = canvas.height;
    const pen = ink.getContext('2d', { willReadFrequently: true });
    pen.drawImage(picture, box.x * dpr, box.y * dpr, box.s * dpr, box.s * dpr);
    const px = pen.getImageData(0, 0, ink.width, ink.height).data;
    const inked = (x, y) => px[(Math.min(ink.height - 1, Math.max(0, y * dpr | 0)) * ink.width + Math.min(ink.width - 1, Math.max(0, x * dpr | 0))) * 4 + 3] > 8;
    const n = Math.round(Math.max(22, Math.min(40, box.s / 12))), cell = box.s / n, pts = [], out = [];
    const j = i => i && i < n ? (Math.random() - .5) * .8 : 0;
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) pts.push([box.x + (x + j(x)) * cell, box.y + (y + j(y)) * cell]);
    const shard = (A, B, C) => {
      const x = (A[0] + B[0] + C[0]) / 3, y = (A[1] + B[1] + C[1]) / 3;
      if (![[x, y], ...[A, B, C].flatMap(v => [.5, .95].map(k => [x + (v[0] - x) * k, y + (v[1] - y) * k]))].some(p => inked(...p))) return;
      const r = [0, 0, 0, 0].map(Math.random);
      for (const v of [A, B, C]) out.push(v[0] - x, v[1] - y, x, y, ...r);
    };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * (n + 1) + x, [a, b, d, e] = [pts[i], pts[i + 1], pts[i + n + 1], pts[i + n + 2]];
      if (Math.random() < .5) { shard(a, b, e); shard(a, e, d); } else { shard(a, b, d); shard(b, e, d); }
    }
    count = out.length / 8;
    if (!u) {
      const program = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('symbol:', gl.getProgramInfoLog(program)); return false; }
      gl.useProgram(program);
      u = {}; for (const k of ['R', 'B', 'T', 'N', 'Z', 'M']) u[k] = gl.getUniformLocation(program, k);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      [['o', 2, 0], ['c', 2, 8], ['r', 4, 16]].forEach(([k, size, off]) => {
        const i = gl.getAttribLocation(program, k); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, off);
      });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.R, W, H); gl.uniform2f(u.B, box.x + box.s / 2, box.y + box.s / 2); gl.uniform1f(u.Z, box.s); gl.uniform1f(u.M, mode);
    return true;
  }
  const draw = (t, now) => {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.T, t); gl.uniform1f(u.N, now); gl.drawArrays(gl.TRIANGLES, 0, count);
  };
  const rest = () => { clearTimeout(limit); cancelAnimationFrame(frame); busy = false; hero.classList.remove('broken'); if (gl) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };
  function play(backwards) {
    if (busy || !prepare()) return;
    busy = true; hero.classList.add('broken');
    limit = setTimeout(rest, (backwards ? LENGTH / REWIND : LENGTH + HOLD + LENGTH / REWIND) * 1000 + 700); // a paused tab never leaves the symbol missing
    let start = 0;
    const step = ms => {
      start = start || ms; const n = (ms - start) / 1000;
      const t = backwards ? LENGTH - n * REWIND : n < LENGTH + HOLD ? Math.min(n, LENGTH) : LENGTH - (n - LENGTH - HOLD) * REWIND;
      if (t <= 0 && n > .1) { rest(); return; }
      draw(Math.max(0, t), n); frame = requestAnimationFrame(step);
    };
    draw(backwards ? LENGTH : 0, 0); frame = requestAnimationFrame(step);
  }
  const go = () => play(false);
  spot.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') go(); });
  spot.addEventListener('click', go);
  addEventListener('resize', () => { if (busy) rest(); });
  // On the way in, the symbol builds itself once from its own pieces.
  picture.decode().then(() => { if (!document.hidden && scrollY < innerHeight / 2) play(true); }).catch(() => {});
})();
