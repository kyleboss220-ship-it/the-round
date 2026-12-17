// The opening. Big letters fill the screen; touching them breaks them into shards,
// the shards roll into a wave and wash off, and the circle comes up behind it.
// Every shard's place is worked out from the clock alone, so running the clock
// backwards puts the letters back together.
(() => {
  const stage = document.querySelector('[data-stage]');
  if (!stage) return;
  const lines = stage.querySelector('[data-lines]'), canvas = stage.querySelector('canvas'), button = stage.querySelector('button');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- dials ----
  const WIDE = ['BAY AREA', 'FOUNDERS', 'IN TURNS'], TALL = ['BAY', 'AREA', 'FOUNDERS', 'IN TURNS'];
  const LENGTH = 3.3;        // seconds from first touch to empty water
  const CIRCLE_AT = 1.55;    // when the circle starts to come up
  const REWIND = 1.9;        // how much faster the letters come back
  const FACE = '"Anybody"', WEIGHT = 900;
  const WIDTHS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded', 'extra-expanded'];

  const pen = document.createElement('canvas').getContext('2d');
  let set = [], ready = false, gl = null, count = 0, frame = 0, clock = 0, uniforms = null, box = null;
  const state = s => { stage.dataset.stage = s; };

  // ---- fit the letters to whatever screen this is ----
  const SPACE = .2;          // gap between words, as a share of the type size
  function measure(text, width) {
    pen.font = `${WEIGHT} ${width} 200px ${FACE}`;
    let x = 0, cap = 0, up = 0, down = 0;
    const parts = text.split(' ').map((t, i) => {
      const m = pen.measureText(t), l = m.actualBoundingBoxLeft / 200;
      if (i) x += SPACE;
      const part = { t, x: x + l };
      x += l + m.actualBoundingBoxRight / 200;
      cap = Math.max(cap, pen.measureText('E').actualBoundingBoxAscent / 200); up = m.fontBoundingBoxAscent / 200; down = m.fontBoundingBoxDescent / 200;
      return part;
    });
    return { parts, w: x, cap, up, down };
  }
  function fit() {
    stage.style.setProperty('--head', document.querySelector('header').offsetHeight + 'px');
    const W = lines.clientWidth, H = lines.clientHeight, words = H > W * 1.05 ? TALL : WIDE, gap = Math.max(7, Math.min(W, H) * .018);
    const room = H - gap * (words.length - 1);
    const table = words.map(t => WIDTHS.map(width => ({ t, width, ...measure(t, width) })));
    const tall = pick => pick.reduce((sum, k, i) => sum + table[i][k].cap * W / table[i][k].w, 0);
    let pick = words.map(() => WIDTHS.findIndex((_, k) => tall(words.map(() => k)) <= room));
    if (pick[0] < 0) pick = words.map(() => WIDTHS.length - 1);
    words.forEach((_, i) => { const tighter = pick.map((k, j) => j === i ? Math.max(0, k - 1) : k); if (tall(tighter) <= room) pick = tighter; });
    const shrink = Math.min(1, room / tall(pick)), slack = Math.max(0, room - tall(pick) * shrink);
    const open = gap + Math.min(gap, slack / words.length);
    let y = (H - tall(pick) * shrink - open * (words.length - 1)) / 2;
    lines.textContent = '';
    set = pick.map((k, i) => {
      const g = table[i][k], size = W / g.w * shrink, cap = g.cap * size, x = (W - g.w * size) / 2;
      const top = y + cap - ((size - (g.up + g.down) * size) / 2 + g.up * size);
      const line = { width: g.width, size, base: y + cap, top: y, w: g.w * size, x, parts: g.parts.map(p => ({ t: p.t, x: x + p.x * size })) };
      for (const p of line.parts) {
        const span = document.createElement('span');
        span.textContent = p.t;
        span.style.cssText = `font-stretch:${g.width};font-size:${size}px;left:${p.x}px;top:${top}px`;
        lines.append(span);
      }
      y += cap + open;
      return line;
    });
  }

  // ---- the shards ----
  const VERT = `
    attribute vec2 o, c; attribute vec4 r;
    uniform vec2 R, P; uniform float T, S;
    varying vec2 uv; varying vec3 tint; varying float solid, fade;
    void main() {
      float diag = length(R), dist = length(c - P);
      float t = max(0., T - dist / diag * .4);
      vec2 dir = normalize(c - P + (r.xy - .5) * 90. + .001);
      float kick = 1. - exp(-5.5 * t);
      vec2 p = c + dir * kick * diag * mix(.26, .07, smoothstep(0., .6, dist / diag)) * (.3 + r.z);
      float w = smoothstep(.35 + r.w * .3, 1.15 + r.w * .3, t);
      float ride = max(0., t - .5);
      p.x += S * R.x * .36 * ride * ride;
      float ph = S * 6.2832 * p.x / (R.x * .58 + 160.) - T * 3.4;
      float lift = sin(ph + .55 * sin(ph));
      float deep = pow(r.x, 1.5);
      float surf = R.y * (.5 + .1 * ride * ride) - min(R.y * .16, R.x * .24) * lift;
      p.y = mix(p.y, surf + deep * R.y * .4, w);
      p.x += S * w * min(R.y * .09, R.x * .07) * cos(ph) * (1. - deep);
      float a = (r.y - .5) * (7. * kick + 2.4 * t), flip = cos(t * (2. + 7. * r.z) * (r.w > .5 ? 1. : -1.));
      float size = mix(1., mix(.7, 1.75, smoothstep(0., .35, r.x)), w);
      vec2 q = vec2(o.x * mix(1., flip, .8), o.y) * size;
      p += vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
      vec3 ink = vec3(.043, .247, .769), mid = vec3(.157, .525, .886), pale = vec3(.49, .765, .949), foam = vec3(1.);
      vec3 sea = mix(foam, pale, smoothstep(.05, .2, r.x));
      sea = mix(sea, mid, smoothstep(.2, .5, r.x));
      sea = mix(sea, ink, smoothstep(.5, .95, r.x));
      tint = mix(ink, sea, smoothstep(.12, .9, t)) + (1. - abs(flip)) * .14 * min(1., t * 3.);
      solid = w; fade = 1. - smoothstep(2.35, 2.85, t);
      uv = (c + o) / R;
      gl_Position = vec4(p / R * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    }`;
  const FRAG = `
    precision mediump float; uniform sampler2D K; varying vec2 uv; varying vec3 tint; varying float solid, fade;
    void main() { float a = max(texture2D(K, uv).a, solid) * fade; gl_FragColor = vec4(min(tint, 1.) * a, a); }`;

  function prepare() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2, 4096 / Math.max(W, H));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl = gl || canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return;
    const at = canvas.getBoundingClientRect(), from = lines.getBoundingClientRect();
    box = { x: from.left - at.left, y: from.top - at.top, W, H };
    const ink = document.createElement('canvas'); ink.width = canvas.width; ink.height = canvas.height;
    const c = ink.getContext('2d', { willReadFrequently: true });
    c.scale(dpr, dpr);
    for (const l of set) { c.font = `${WEIGHT} ${l.width} ${l.size}px ${FACE}`; for (const p of l.parts) c.fillText(p.t, box.x + p.x, box.y + l.base); }
    const px = c.getImageData(0, 0, ink.width, ink.height).data;
    const inked = (x, y) => px[(Math.min(ink.height - 1, Math.max(0, y * dpr | 0)) * ink.width + Math.min(ink.width - 1, Math.max(0, x * dpr | 0))) * 4 + 3] > 8;

    const cell = Math.max(9, Math.min(20, W / 80)), nx = Math.ceil(W / cell), ny = Math.ceil(H / cell), pts = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++)
      pts.push([(i + (i && i < nx ? (Math.random() - .5) * .8 : 0)) * cell, (j + (j && j < ny ? (Math.random() - .5) * .8 : 0)) * cell]);
    const out = [];
    const shard = (A, B, C) => {
      const x = (A[0] + B[0] + C[0]) / 3, y = (A[1] + B[1] + C[1]) / 3;
      const near = [[x, y]]; for (const v of [A, B, C]) for (const k of [.45, .95]) near.push([x + (v[0] - x) * k, y + (v[1] - y) * k]);
      if (!near.some(n => inked(...n))) return;
      const r = [Math.random(), Math.random(), Math.random(), Math.random()];
      for (const v of [A, B, C]) out.push(v[0] - x, v[1] - y, x, y, ...r);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = pts[j * (nx + 1) + i], b = pts[j * (nx + 1) + i + 1], d = pts[(j + 1) * (nx + 1) + i], e = pts[(j + 1) * (nx + 1) + i + 1];
      if (Math.random() < .5) { shard(a, b, e); shard(a, e, d); } else { shard(a, b, d); shard(b, e, d); }
    }
    count = out.length / 8;

    if (!uniforms) {
      const program = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('opening:', gl.getProgramInfoLog(program)); gl = null; return; }
      gl.useProgram(program);
      uniforms = {}; for (const u of ['R', 'P', 'T', 'S']) uniforms[u] = gl.getUniformLocation(program, u);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      [['o', 2, 0], ['c', 2, 8], ['r', 4, 16]].forEach(([n, size, off]) => {
        const i = gl.getAttribLocation(program, n); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, off);
      });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.R, W, H);
  }
  function draw(t) {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (t >= LENGTH) return;
    gl.uniform1f(uniforms.T, t); gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  // ---- play it ----
  const label = () => { button.textContent = stage.dataset.stage === 'words' ? button.dataset.break : button.dataset.back; };
  function breakLetters(x, y) {
    if (!ready || stage.dataset.stage !== 'words') return;
    if (!gl || still.matches) { state('circle'); label(); return; }
    gl.uniform2f(uniforms.P, x, y); gl.uniform1f(uniforms.S, x <= box.W / 2 ? 1 : -1);
    draw(0); state('break'); label();
    let start = 0;
    const step = now => {
      start = start || now; const t = clock = (now - start) / 1000; draw(t);
      if (t > CIRCLE_AT && stage.dataset.stage === 'break') state('circle');
      frame = t < LENGTH ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  }
  function gather() {
    if (stage.dataset.stage !== 'circle' && stage.dataset.stage !== 'break') return;
    if (!gl || still.matches) { state('words'); label(); return; }
    cancelAnimationFrame(frame); state('back');
    const from = Math.min(clock, LENGTH - .35);   // works mid-wave too
    let start = 0;
    const step = now => {
      start = start || now; const t = from - (now - start) / 1000 * REWIND;
      if (t > 0) { draw(t); frame = requestAnimationFrame(step); return; }
      frame = 0; state('words'); label(); gl.clear(gl.COLOR_BUFFER_BIT); hold();
    };
    frame = requestAnimationFrame(step);
  }
  // A short hold, so a mouse already on its way across the page doesn't set it off.
  const hold = () => { ready = false; setTimeout(() => { ready = true; }, 650); };
  const touch = e => {
    if (stage.dataset.stage !== 'words') return;
    const from = lines.getBoundingClientRect(), x = e.clientX - from.left, y = e.clientY - from.top;
    if (set.some(l => x > l.x && x < l.x + l.w && y > l.top && y < l.base)) {
      const at = canvas.getBoundingClientRect(); breakLetters(e.clientX - at.left, e.clientY - at.top);
    }
  };
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') touch(e); });
  stage.addEventListener('click', e => { if (!e.target.closest('button, a')) touch(e); });
  button.addEventListener('click', () => {
    if (stage.dataset.stage === 'words') { ready = true; breakLetters(canvas.clientWidth / 2, canvas.clientHeight / 2); } else gather();
  });

  let wait = 0;
  const lay = () => { if (frame) return; fit(); prepare(); };
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(lay, 120); });
  const faces = WIDTHS.map(w => document.fonts.load(`${WEIGHT} ${w} 40px ${FACE}`, 'BAYREFOUNDSIT').catch(() => {}));
  Promise.race([Promise.all(faces), new Promise(r => setTimeout(r, 2500))]).then(() => {
    fit(); stage.classList.add('set'); label(); setTimeout(() => { prepare(); hold(); }, 30);
    document.fonts.ready.then(lay);
  });
})();
