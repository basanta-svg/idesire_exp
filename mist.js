/* Smoke that swirls behind the mouse: a small "stable fluids" simulation on the graphics card.
   Skipped on touch screens, for reduced motion, and where WebGL 2 float textures are missing. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'mist';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;
  document.body.append(canvas);

  // Look of the smoke
  const SNOW = [.96, .953, .933];   // off white, the site's #F5F3EE
  const STRENGTH = .14;      // colour added by each puff
  const FADE = 2.6;          // how fast smoke thins out
  const CALM = 1.4;          // how fast the air settles
  const SWIRL = 26;          // strength of the curls
  const RADIUS = .0009;      // puff size
  const PUSH = 4000;         // how hard the mouse stirs

  const vertex = `#version 300 es
    in vec2 position;
    uniform vec2 texel;
    out vec2 uv, left, right, top, bottom;
    void main() {
      uv = position * .5 + .5;
      left = uv - vec2(texel.x, 0.); right = uv + vec2(texel.x, 0.);
      top = uv + vec2(0., texel.y); bottom = uv - vec2(0., texel.y);
      gl_Position = vec4(position, 0., 1.);
    }`;
  const head = `#version 300 es
    precision highp float;
    in vec2 uv, left, right, top, bottom;
    out vec4 result;`;

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, vertex);
  const program = (body) => {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, head + body));
    gl.bindAttribLocation(p, 0, 'position');
    gl.linkProgram(p);
    const at = {};
    return { p, at: (name) => (at[name] ??= gl.getUniformLocation(p, name)) };
  };

  const splatShader = program(`
    uniform sampler2D source; uniform vec2 point; uniform vec3 value; uniform float radius, aspect;
    void main() {
      vec2 d = uv - point; d.x *= aspect;
      result = vec4(texture(source, uv).rgb + value * exp(-dot(d, d) / radius), 1.);
    }`);
  const advectShader = program(`
    uniform sampler2D velocity, source; uniform vec2 velocityTexel; uniform float dt, fade;
    void main() {
      vec2 from = uv - dt * texture(velocity, uv).xy * velocityTexel;
      result = texture(source, from) / (1. + fade * dt);
    }`);
  const curlShader = program(`
    uniform sampler2D velocity;
    void main() {
      float c = texture(velocity, right).y - texture(velocity, left).y - texture(velocity, top).x + texture(velocity, bottom).x;
      result = vec4(.5 * c, 0., 0., 1.);
    }`);
  const swirlShader = program(`
    uniform sampler2D velocity, curl; uniform float amount, dt;
    void main() {
      vec2 f = .5 * vec2(abs(texture(curl, top).x) - abs(texture(curl, bottom).x),
                         abs(texture(curl, right).x) - abs(texture(curl, left).x));
      f /= length(f) + .0001;
      f *= amount * texture(curl, uv).x;
      f.y *= -1.;
      result = vec4(clamp(texture(velocity, uv).xy + f * dt, -1000., 1000.), 0., 1.);
    }`);
  const divergenceShader = program(`
    uniform sampler2D velocity;
    void main() {
      vec2 c = texture(velocity, uv).xy;
      float l = left.x < 0. ? -c.x : texture(velocity, left).x;
      float r = right.x > 1. ? -c.x : texture(velocity, right).x;
      float t = top.y > 1. ? -c.y : texture(velocity, top).y;
      float b = bottom.y < 0. ? -c.y : texture(velocity, bottom).y;
      result = vec4(.5 * (r - l + t - b), 0., 0., 1.);
    }`);
  const scaleShader = program(`
    uniform sampler2D source; uniform float by;
    void main() { result = by * texture(source, uv); }`);
  const pressureShader = program(`
    uniform sampler2D pressure, divergence;
    void main() {
      float sum = texture(pressure, left).x + texture(pressure, right).x + texture(pressure, top).x + texture(pressure, bottom).x;
      result = vec4((sum - texture(divergence, uv).x) * .25, 0., 0., 1.);
    }`);
  const gradientShader = program(`
    uniform sampler2D pressure, velocity;
    void main() {
      vec2 v = texture(velocity, uv).xy;
      v -= vec2(texture(pressure, right).x - texture(pressure, left).x, texture(pressure, top).x - texture(pressure, bottom).x);
      result = vec4(v, 0., 1.);
    }`);
  const showShader = program(`
    uniform sampler2D source, mask;
    void main() {
      float clear = 1. - texture(mask, vec2(uv.x, 1. - uv.y)).a;
      vec3 c = min(texture(source, uv).rgb * 1.2, vec3(.6)) * clear;
      result = vec4(c, max(c.r, max(c.g, c.b)));
    }`);

  const CARDS = '.card, .plan, .video, .topic, .pack';
  const SOLID = `${CARDS}, main img, main video, main iframe, footer img, .btn, .row-arrow, input, textarea, select`;
  const SCALE = .5; // the mask needs no fine detail
  const picture = document.createElement('canvas');
  const pen = picture.getContext('2d');
  const mask = { texture: gl.createTexture() };
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, mask.texture);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);

  // every run of text on the page, gathered once
  const words = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (node.textContent.trim() && !parent.closest(`script, style, noscript, svg, .visually-hidden, #site-header, .mobile-menu, .hero, ${CARDS}`)) words.push(node);
  }
  const range = document.createRange();
  const seen = (r) => r.width && r.bottom > 0 && r.top < canvas.clientHeight && r.right > 0 && r.left < canvas.clientWidth;
  const block = (x, y, w, h, angle) => {
    pen.save();
    pen.translate(x + w / 2, y + h / 2);
    pen.rotate(angle);
    pen.beginPath();
    pen.roundRect(-w / 2, -h / 2, w, h, 14);
    pen.fill();
    pen.restore();
  };

  // where the cards, pictures and words are right now; some slide, so this is redrawn every frame
  const shelter = () => {
    picture.width = Math.ceil(canvas.clientWidth * SCALE);
    picture.height = Math.ceil(canvas.clientHeight * SCALE);
    pen.scale(SCALE, SCALE);
    pen.fillStyle = '#fff';
    for (const el of document.querySelectorAll(SOLID)) {
      if (el.parentElement.closest(CARDS)) continue; // already covered by its card
      const r = el.getBoundingClientRect();
      if (!seen(r)) continue;
      // a tilted card keeps its own size and leans by its angle on the curve
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const lean = (parseFloat(el.style.getPropertyValue('--arc-r')) || 0) * Math.PI / 180;
      block(r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h, lean);
    }
    for (const node of words) {
      if (!seen(node.parentElement.getBoundingClientRect())) continue;
      range.selectNodeContents(node);
      // line by line, so smoke can still pass between and beside the words
      for (const r of range.getClientRects()) if (seen(r)) block(r.left - 8, r.top - 4, r.width + 16, r.height + 8, 0);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mask.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    return mask;
  };

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const target = (w, h) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, buffer, w, h };
  };
  const pair = (w, h) => ({ read: target(w, h), write: target(w, h), swap() { [this.read, this.write] = [this.write, this.read]; } });

  let velocity, dye, curl, divergence, pressure;
  const build = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const aspect = canvas.width / canvas.height;
    const sized = (short) => (aspect > 1 ? [Math.round(short * aspect), short] : [short, Math.round(short / aspect)]);
    const [sw, sh] = sized(128);
    const [dw, dh] = sized(512);
    [velocity, pressure] = [pair(sw, sh), pair(sw, sh)];
    [curl, divergence] = [target(sw, sh), target(sw, sh)];
    dye = pair(dw, dh);
  };
  build();
  let resizing;
  window.addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(build, 200); });

  // run one shader into a target (or the screen)
  const run = (shader, to, textures, numbers = {}) => {
    gl.useProgram(shader.p);
    let unit = 0;
    for (const [name, tex] of Object.entries(textures)) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex.texture);
      gl.uniform1i(shader.at(name), unit++);
    }
    for (const [name, value] of Object.entries(numbers)) {
      if (!Array.isArray(value)) gl.uniform1f(shader.at(name), value);
      else if (value.length === 2) gl.uniform2fv(shader.at(name), value);
      else gl.uniform3fv(shader.at(name), value);
    }
    gl.uniform2f(shader.at('texel'), 1 / velocity.read.w, 1 / velocity.read.h);
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.buffer : null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const splat = (x, y, dx, dy, colour) => {
    const shared = { point: [x, y], radius: RADIUS, aspect: canvas.width / canvas.height };
    run(splatShader, velocity.write, { source: velocity.read }, { ...shared, value: [dx, dy, 0] });
    velocity.swap();
    run(splatShader, dye.write, { source: dye.read }, { ...shared, value: colour });
    dye.swap();
  };

  const step = (dt) => {
    run(curlShader, curl, { velocity: velocity.read });
    run(swirlShader, velocity.write, { velocity: velocity.read, curl }, { amount: SWIRL, dt });
    velocity.swap();
    run(divergenceShader, divergence, { velocity: velocity.read });
    run(scaleShader, pressure.write, { source: pressure.read }, { by: .8 });
    pressure.swap();
    for (let i = 0; i < 18; i++) {
      run(pressureShader, pressure.write, { pressure: pressure.read, divergence });
      pressure.swap();
    }
    run(gradientShader, velocity.write, { pressure: pressure.read, velocity: velocity.read });
    velocity.swap();
    const velocityTexel = [1 / velocity.read.w, 1 / velocity.read.h];
    run(advectShader, velocity.write, { velocity: velocity.read, source: velocity.read }, { velocityTexel, dt, fade: CALM });
    velocity.swap();
    run(advectShader, dye.write, { velocity: velocity.read, source: dye.read }, { velocityTexel, dt, fade: FADE });
    dye.swap();
  };

  let mouse = null;
  let stirred = null;
  let frame = 0;
  let then = 0;
  let idle = 0;
  const draw = (now) => {
    const dt = then ? Math.min((now - then) / 1000, 1 / 30) : 1 / 60;
    then = now;
    idle += dt;
    if (mouse && stirred && (mouse.x !== stirred.x || mouse.y !== stirred.y)) {
      const dx = mouse.x - stirred.x;
      const dy = mouse.y - stirred.y;
      // several puffs along a fast stroke keep the trail unbroken
      const count = Math.min(6, Math.max(1, Math.round(Math.hypot(dx * window.innerWidth, dy * window.innerHeight) / 24)));
      const colour = SNOW.map((c) => c * STRENGTH * (count > 1 ? .7 : 1));
      for (let i = 1; i <= count; i++) {
        splat(stirred.x + dx * (i / count), stirred.y + dy * (i / count), dx * PUSH, dy * PUSH, colour);
      }
      idle = 0;
    }
    stirred = mouse && { ...mouse };
    step(dt);
    run(showShader, null, { source: dye.read, mask: shelter() });
    // rest once the smoke has gone
    if (idle < 4) { frame = requestAnimationFrame(draw); return; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    frame = 0;
    then = 0;
  };

  const hero = document.querySelector('.hero');
  const keepClearOfHero = () => {
    const bottom = hero ? Math.max(0, hero.getBoundingClientRect().bottom) : 0;
    canvas.style.clipPath = `inset(${bottom}px 0 0 0)`;
  };
  window.addEventListener('scroll', keepClearOfHero, { passive: true });
  window.addEventListener('resize', keepClearOfHero);
  keepClearOfHero();

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    // no smoke from the header or hero, and no streak when the mouse comes back out
    if (e.target.closest?.(`#site-header, .mobile-menu, .hero, img, video, ${CARDS}`)) {
      mouse = null;
      stirred = null;
      return;
    }
    mouse = { x: e.clientX / window.innerWidth, y: 1 - e.clientY / window.innerHeight };
    if (!stirred) stirred = { ...mouse };
    idle = 0;
    if (!frame) frame = requestAnimationFrame(draw);
  }, { passive: true });
})();
