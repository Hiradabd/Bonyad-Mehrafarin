/*
 * کره‌ی سه‌بعدی لوگو (WebGL خالص، بدون کتابخانه)
 * لوگو برای هر پیکسل مستقیم روی سطح کره محاسبه می‌شود:
 * چهار طرف لوگوی کامل؛ بالا و پایین نشان؛ گوشه‌ها ستاره‌ی هشت‌پر.
 */
(function () {
  'use strict';
  var canvas = document.querySelector('.hero-sphere-canvas');
  if (!canvas) return;
  var box = canvas.parentNode;
  var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return; // تصویر جایگزین باقی می‌ماند

  var SECONDS_PER_TURN = 24;
  var TILT = 0.17; // زاویه‌ی دید کمی از بالا (رادیان)

  var VERT = 'attribute vec2 p; varying vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }';

  var FRAG = [
    '#extension GL_OES_standard_derivatives : enable',
    'precision highp float;',
    'varying vec2 v;',
    'uniform sampler2D uLogo, uEmblem;',
    'uniform mat3 uRot;',   // فضای دوربین -> فضای کره
    'uniform float uPx;',   // اندازه‌ی یک پیکسل

    'const float CAM = 5.0;',
    'const float S_LOGO = 0.905;',   // نیم‌زاویه‌ی تصویر لوگو (رادیان)
    'const float S_EMBLEM = 0.70;',
    'const vec3 GOLD = vec3(0.67,0.55,0.38);',

    // تصویرکردن هم‌فاصله روی کره: بدون کشیدگی در قطب‌ها و بدون درز
    'vec3 decal(sampler2D tex, vec3 n, vec3 a, vec3 up, float s, inout vec2 slope){',
    '  vec3 r = cross(up, a);',
    '  vec2 q = vec2(dot(n,r), dot(n,up));',
    '  float z = clamp(dot(n,a), -1., 1.);',
    '  vec2 p = q / max(length(q), 1e-5) * acos(z);',
    '  vec2 uv = vec2(.5 + p.x/(2.*s), .5 - p.y/(2.*s));',
    '  vec3 c = texture2D(tex, uv).rgb;',
    '  float on = step(.2, z) * step(abs(uv.x-.5), .5) * step(abs(uv.y-.5), .5);',
    // شیب برجستگی از تغییر تیرگی جوهر
    '  const float e = .0022;',
    '  float h  = 1. - dot(c, vec3(.333));',
    '  float hx = 1. - dot(texture2D(tex, uv+vec2(e,0.)).rgb, vec3(.333));',
    '  float hy = 1. - dot(texture2D(tex, uv-vec2(0.,e)).rgb, vec3(.333));',
    '  slope += on * vec2(hx-h, hy-h);',
    '  return mix(vec3(1.), c, on);',
    '}',

    // ستاره‌ی هشت‌پر طلایی در فضاهای خالی بین لوگوها
    'float star(vec3 n){',
    '  vec3 c = normalize(sign(n + 1e-6));',
    '  vec3 t = normalize(cross(vec3(0.,1.,0.), c));',
    '  vec3 b = cross(c, t);',
    '  vec2 q = vec2(dot(n,t), dot(n,b)) / .085;',
    '  float s1 = max(abs(q.x), abs(q.y)) / .72;',
    '  float s2 = (abs(q.x) + abs(q.y)) / 1.02;',
    '  float d = min(s1, s2);',
    '  float w = .09;',
    '  float ring = smoothstep(.72-w,.72,d) - smoothstep(1.-w,1.,d);',
    '  float dotc = 1. - smoothstep(.3-w,.3,length(q));',
    '  return max(ring, dotc) * step(0., dot(n,c) - .9);',
    '}',

    // نور محیطی استودیو برای بازتاب روی لعاب
    'float studio(vec3 r){',
    '  float key  = smoothstep(.90,.985, dot(r, normalize(vec3(-.55,.62,.56))));',
    '  float fill = smoothstep(.86,.99,  dot(r, normalize(vec3(.85,.10,.30))));',
    '  float rim  = smoothstep(.2,1.,r.y);',
    '  return key*.32 + fill*.12 + rim*.07;',
    '}',

    'void main(){',
    '  vec3 ro = vec3(0.,0.,CAM);',
    '  float fit = 1.0 / sqrt(CAM*CAM - 1.0);', // کره دقیقاً داخل قاب
    '  vec3 rd = normalize(vec3(v * fit * 1.012, -1.));',
    '  float b = dot(ro, rd);',
    '  float miss = sqrt(max(CAM*CAM - b*b, 0.));', // فاصله‌ی پرتو از مرکز
    '  float alpha = 1. - smoothstep(1. - 1.5*uPx, 1., miss);',
    '  float disc = max(b*b - (CAM*CAM - 1.), 0.);',
    '  vec3 N = normalize(ro + rd * (-b - sqrt(disc)));',
    '  vec3 n = uRot * N;',

    '  vec3 X = vec3(1.,0.,0.), Y = vec3(0.,1.,0.), Z = vec3(0.,0.,1.);',
    '  vec2 sl = vec2(0.);',
    '  vec3 ink = decal(uLogo, n,  Z, Y, S_LOGO, sl)',
    '           * decal(uLogo, n, -Z, Y, S_LOGO, sl)',
    '           * decal(uLogo, n,  X, Y, S_LOGO, sl)',
    '           * decal(uLogo, n, -X, Y, S_LOGO, sl)',
    '           * decal(uEmblem, n,  Y, -Z, S_EMBLEM, sl)',
    '           * decal(uEmblem, n, -Y,  Z, S_EMBLEM, sl);',
    '  ink = mix(ink, GOLD, star(n));',

    // برجستگی: نرمال را روی لبه‌ی نقش‌ها کمی خم کن
    '  vec3 T = normalize(cross(vec3(0.,1.,0.), N) + vec3(1e-4,0.,0.));',
    '  vec3 B = cross(N, T);',
    '  vec3 Nb = normalize(N - (T*sl.x + B*sl.y) * .55);',

    '  float gold = smoothstep(.10,.22, ink.r - ink.b) * smoothstep(.02,.1, ink.r - ink.g);',
    '  vec3 base = ink * vec3(.985,.975,.955);', // سفید عاجی

    '  vec3 L = normalize(vec3(-.45,.55,.75));',
    '  vec3 V = -rd;',
    '  float wrap = clamp((dot(Nb,L) + .55) / 1.55, 0., 1.);',
    '  float light = .50 + .53 * wrap;',
    '  float edge = pow(1. - max(dot(N,V), 0.), 2.2);',
    '  vec3 col = base * light * (1. - .24*edge);',
    '  vec3 H = normalize(L + V);',
    '  float nh = max(dot(Nb,H), 0.);',
    '  col += vec3(1.,.97,.92) * pow(nh, 90.) * .20;',
    '  col += gold * vec3(1.,.82,.48) * (pow(nh, 14.) * .20 - edge*.05);',
    '  col += studio(reflect(rd, Nb)) * (.30 + .5*edge);',
    // بازتاب رنگ فیروزه‌ای و طلایی محیط سایت در لبه‌ها
    '  float side = smoothstep(.45, 1., edge);',
    '  col += side * mix(vec3(0.,.16,.14), vec3(.20,.14,.06), smoothstep(-.6,.6,N.x));',

    '  gl_FragColor = vec4(clamp(col,0.,1.) * alpha, alpha);',
    '}'
  ].join('\n');

  var prog, uRot, uPx, ready = false;

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function texture(img, unit) {
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  function load(url) {
    return new Promise(function (ok, fail) {
      var i = new Image();
      i.onload = function () { ok(i); };
      i.onerror = fail;
      i.src = url;
    });
  }

  var images;
  function init() {
    gl.getExtension('OES_standard_derivatives');
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    texture(images[0], 0);
    texture(images[1], 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uLogo'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uEmblem'), 1);
    uRot = gl.getUniformLocation(prog, 'uRot');
    uPx = gl.getUniformLocation(prog, 'uPx');
    ready = true;
  }

  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var visible = true, raf = 0, angle = 0, last = 0;

  function draw() {
    var size = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    if (!ready || !size) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    var cy = Math.cos(angle), sy = Math.sin(angle), cx = Math.cos(TILT), sx = Math.sin(TILT);
    // ستون‌ها: ابتدا شیب دوربین، سپس چرخش حول محور عمودی
    gl.uniformMatrix3fv(uRot, false, [
      cy, 0, sy,
      -sy * sx, cx, cy * sx,
      -sy * cx, -sx, cy * cx
    ]);
    gl.uniform1f(uPx, 2 / size);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = 0;
    if (last) angle += Math.min(now - last, 100) / 1000 * (Math.PI * 2 / SECONDS_PER_TURN);
    last = now;
    draw();
    play();
  }

  function play() {
    if (!raf && ready && visible && !still.matches) raf = requestAnimationFrame(frame);
  }
  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    ready = false;
    pause();
    box.classList.remove('is-live');
  });
  canvas.addEventListener('webglcontextrestored', start);

  function start() {
    try { init(); } catch (err) { console.warn('hero sphere:', err); return; }
    box.classList.add('is-live');
    draw();
    play();
  }

  Promise.all([load(canvas.dataset.logo), load(canvas.dataset.emblem)]).then(function (res) {
    images = res;
    start();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) play(); else pause();
      }).observe(canvas);
    }
    window.addEventListener('resize', draw);
    still.addEventListener && still.addEventListener('change', function () { pause(); draw(); play(); });
  });
})();
