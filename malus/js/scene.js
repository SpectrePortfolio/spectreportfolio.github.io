// 3D-сцена MALUS: пять готовых моделей устройств (models/*.glb, авторы — в models/CREDITS.txt).
// Одна сцена на всю страницу; позы устройств смешиваются по номеру раздела (S.stage).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// Как ставить каждую модель: размер, поворот «лицом к зрителю», какой материал — экран, что перекрашивать.
const IPHONE_YAW = +(new URLSearchParams(location.search).get('yaw') ?? Math.PI / 2);
const MODELS = [
  { file: 'iphone', size: 2.7, rot: [0, IPHONE_YAW, 0], tint: 'sat', flat: 'screen.001', island: [0.36, 0.125, 0.878] },
  { file: 'macbook', size: 3.0, rot: [0, 0, 0], tilt: 0.12, drop: 0.32, tint: 'metal', flat: 'sfCQkHOWyrsLmor', rough: 0.5 },
  { file: 'ipad', size: 2.6, rot: [0, 0, 0], emis: [0.75, 1] },
  { file: 'watch', size: 2.6, rot: [0, 0, 0], screen: { mat: 'Material.001', ui: 'watch', swap: true, flipV: true }, tint: 'sat' },
  { file: 'pods', size: 2.35, rot: [0, 0, 0], tint: { metal: 1, plastic: 1, knit: 'soft', 'leather-02': 'soft' },
    mats: { metal: [1, 0.36], plastic: [0.9, 0.4], knit: [0, 0.95], 'leather-02': [0, 0.92], chrome: [1, 0.1] } },
];

/* ---------- экраны, которые рисуем сами (у MacBook и часов в моделях экран пустой или с чужим логотипом) ---------- */
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function pill(x, c, y, w, h, r, fill) { x.beginPath(); x.roundRect(c - w / 2, y, w, h, r); x.fillStyle = fill; x.fill(); }
const FONT = '"Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,sans-serif';
const ICONS = ['#ff5f57', '#ffbd2e', '#34c759', '#0a84ff', '#bf5af2', '#ff9f0a', '#64d2ff', '#ff375f', '#30d158', '#5e5ce6'];
const UI = {
  watch: () => tex(400, 480, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.fillStyle = '#fff';
    x.font = `600 132px ${FONT}`; x.fillText('10:09', w / 2, 196);
    x.font = `600 28px ${FONT}`; x.fillStyle = '#ff9f0a'; x.fillText('СБ 28', w / 2, 70);
    x.lineCap = 'round'; x.lineWidth = 19;
    [['#fa114f', 0.82], ['#a6ff00', 0.6], ['#00e0ff', 0.4]].forEach(([c, k], i) => {
      const r = 84 - i * 24;
      x.globalAlpha = 0.22; x.strokeStyle = c; x.beginPath(); x.arc(118, 348, r, 0, TAU); x.stroke();
      x.globalAlpha = 1; x.beginPath(); x.arc(118, 348, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); x.stroke();
    });
    x.textAlign = 'left';
    [['#fa114f', '420', 'ККАЛ'], ['#a6ff00', '24', 'МИН'], ['#00e0ff', '9', 'Ч']].forEach(([c, n, u], i) => {
      x.fillStyle = c; x.font = `700 40px ${FONT}`; x.fillText(n, 236, 300 + i * 50);
      const tw = x.measureText(n).width; x.font = `600 18px ${FONT}`; x.fillText(u, 236 + tw + 6, 300 + i * 50);
    });
  }),
  mac: () => tex(1024, 640, (x, w, h) => {
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, w, 22);
    x.fillStyle = 'rgba(255,255,255,.88)'; x.font = `600 12px ${FONT}`;
    x.fillText('Finder    Файл    Правка    Вид    Переход    Окно    Справка', 44, 15.5);
    x.textAlign = 'right'; x.fillText('Сб 28 нояб.  10:09', w - 16, 15.5); x.textAlign = 'left';
    pill(x, w / 2, h - 66, 468, 52, 16, 'rgba(255,255,255,.22)');
    ICONS.forEach((c, i) => {
      const g = x.createLinearGradient(0, h - 59, 0, h - 21); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,.25)');
      x.beginPath(); x.roundRect(w / 2 - 222 + i * 45, h - 59, 38, 38, 9); x.fillStyle = c; x.fill(); x.fillStyle = g; x.globalAlpha = 0.35; x.fill(); x.globalAlpha = 1;
    });
  }),
};

// Координаты экрана берутся из габаритов самой детали, поэтому развёртка модели не важна.
function screenMat(pal, overlay, box, o = {}) {
  const size = box.getSize(new THREE.Vector3());
  const ax = [0, 1, 2].sort((a, b) => size.getComponent(b) - size.getComponent(a));   // две большие оси — плоскость экрана
  let [u, v] = [ax[0], ax[1]];
  if (o.swap) [u, v] = [v, u];
  const sel = (i) => new THREE.Vector3(+(i === 0), +(i === 1), +(i === 2));
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: Math.random() * 20 }, uOn: { value: 1 },
      c1: { value: new THREE.Color(pal[0]) }, c2: { value: new THREE.Color(pal[1]) }, c3: { value: new THREE.Color(pal[2]) },
      uMap: { value: overlay }, uMin: { value: box.min.clone() }, uSize: { value: size.clone().max(new THREE.Vector3(1e-6, 1e-6, 1e-6)) },
      uA: { value: sel(u) }, uB: { value: sel(v) }, uFlip: { value: new THREE.Vector2(o.flipU ? 1 : 0, o.flipV ? 1 : 0) },
    },
    vertexShader: `varying vec2 vUv; uniform vec3 uMin, uSize, uA, uB; uniform vec2 uFlip;
      void main(){ vec3 q = (position - uMin) / uSize; vUv = vec2(dot(q, uA), dot(q, uB)); vUv = mix(vUv, 1. - vUv, uFlip);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; varying vec2 vUv;
      uniform float uTime, uOn; uniform vec3 c1, c2, c3; uniform sampler2D uMap;
      void main(){
        vec2 p = vUv; float t = uTime * .32;
        float n = sin(p.x * 3.1 + t) + sin(p.y * 4.3 - t * 1.3 + sin(p.x * 2.2 + t) * 1.5) + sin((p.x + p.y) * 2.6 + t * .7);
        vec3 c = mix(c1, c2, .5 + .5 * sin(n * 1.15));
        c = mix(c, c3, smoothstep(.25, 1., .5 + .5 * sin(n * .9 + 1.7 + t)));
        float blob = smoothstep(.95, 0., length(p - vec2(.5 + .28 * sin(t * .8), .5 + .22 * cos(t * .6))));
        c *= .3 + 1.05 * blob;
        vec4 o = texture2D(uMap, p); c = mix(c, o.rgb, o.a);
        gl_FragColor = vec4(c * uOn, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

const dotTex = () => tex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});

// Студийное окружение: тёмный зал и несколько светящихся панелей. Металл и стекло отражают полосы света,
// как на предметной съёмке, а не выбеливаются, как в светлой комнате.
function studioEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0b0b0f, side: THREE.BackSide })));
  const panel = (w, h, pos, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(12, 6, [0, 10, 3], '#ffffff', 7);        // верхний софтбокс
  panel(3, 12, [-10, 2, 4], '#ffffff', 12);      // узкая полоса слева
  panel(3, 12, [10, 3, 1], '#e4ecff', 8);        // холодная полоса справа
  panel(10, 3, [0, -3, 11], '#ffffff', 2.2);     // заполняющий спереди снизу
  panel(7, 7, [2, 4, -11], '#ffffff', 4);        // контровой сзади
  panel(18, 18, [0, -11, 0], '#8a8a90', 0.5);    // отсвет от пола
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}

/* ---------- сцена ---------- */
export function createScene(canvas, PRODUCTS, labelEls) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;   // не уводит цвета корпусов, в отличие от «киношных» кривых
  renderer.toneMappingExposure = 1.05;
  let pr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x050507, 11, 18.5);
  scene.environment = studioEnv(renderer);
  scene.environmentIntensity = 1;

  const CAMZ = 9;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0, CAMZ);

  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.PointLight(0xff8a4c, 22, 0, 2); rim.position.set(-4, 1.5, -2.5); scene.add(rim);
  const rim2 = new THREE.PointLight(0x4c6bff, 16, 0, 2); rim2.position.set(4.5, -2, -2); scene.add(rim2);

  const P = PRODUCTS, N = MODELS.length, STEP = TAU / N;
  const devs = MODELS.map((cfg, i) => {
    const d = { g: new THREE.Group(), cfg, tints: [], col: [], screens: [], pairs: [], dim: new THREE.Vector3(1, 1, 1), ready: false,
      cur: { x: 0, y: 0, z: -8, s: 0, rx: 0, ry: 0, rz: 0 }, fin: P[i].finishes[0] };
    d.g.visible = false; scene.add(d.g);
    return d;
  });

  // Модель ставится в обёртку: поворот «лицом вперёд», центр в ноль, наибольший габарит = cfg.size.
  function mount(i, gltf) {
    const d = devs[i], cfg = d.cfg, rotG = new THREE.Group(), wrap = new THREE.Group();
    rotG.add(gltf.scene); rotG.rotation.set(...cfg.rot); rotG.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rotG), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = cfg.size / Math.max(size.x, size.y, size.z);
    rotG.position.copy(c).multiplyScalar(-1); wrap.add(rotG); wrap.scale.setScalar(k); wrap.rotation.x = cfg.tilt || 0;
    d.dim.copy(size).multiplyScalar(k);

    const tris = new Map(), mats = new Set(), aniso = renderer.capabilities.getMaxAnisotropy();
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material; mats.add(m);
      for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[k] && m[k].anisotropy !== aniso) { m[k].anisotropy = aniso; m[k].needsUpdate = true; }
      tris.set(m, (tris.get(m) || 0) + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3);
      if (cfg.flat === m.name) {
        // Включённый дисплей: только своя картинка, без света сцены. Иначе вращающееся окружение
        // время от времени кладёт на экран серое отражение панели.
        o.material = new THREE.MeshBasicMaterial({ map: m.emissiveMap || m.map, color: new THREE.Color().setScalar(0.9), side: m.side }); mats.delete(m);
        return;
      }
      if (cfg.screen && m.name === cfg.screen.mat) {
        o.geometry.computeBoundingBox();
        const sm = screenMat(P[i].pal, UI[cfg.screen.ui](), o.geometry.boundingBox, cfg.screen);
        o.material = sm; d.screens.push(sm); mats.delete(m);
      }
    });
    // что перекрашивать при смене цвета корпуса
    const hsl = {}, pick = [], byName = cfg.tint && typeof cfg.tint === 'object' ? cfg.tint : null;
    for (const m of mats) {
      if (!m.color) continue;
      if (cfg.hide && cfg.hide.includes(m.name)) { m.visible = false; continue; }   // нарисованный автором «блик» поверх экрана: под нашим светом даёт серую пелену
      if (cfg.mats && cfg.mats[m.name]) [m.metalness, m.roughness] = cfg.mats[m.name];
      if (m.transparent) m.envMapIntensity = 0.1;   // иначе стекло экрана отражает софтбокс сплошным серым пятном
      if (byName) { if (byName[m.name]) { if (m.map) { m.map = null; m.needsUpdate = true; } pick.push({ m, l: 1, k: 1, band: byName[m.name] === 'soft' }); } continue; }
      if (m.emissiveMap && cfg.emis) { if (m.map && cfg.emis[3]) { m.emissiveMap = m.map; m.roughness = 1; m.metalness = 0; } m.emissiveIntensity = cfg.emis[0]; m.color.multiplyScalar(cfg.emis[1]); m.envMapIntensity = cfg.emis[2] ?? 1; }   // экран светится сам, блик софтбокса на нём — серая пелена
      if (m.map || m.transparent) continue;
      m.color.getHSL(hsl, THREE.SRGBColorSpace);
      if (cfg.tint === 'sat' && hsl.s > 0.05 && hsl.l > 0.02) pick.push({ m, l: hsl.l, band: m.metalness < 0.5 });
      else if (cfg.tint === 'metal' && m.metalness > 0.9 && hsl.l > 0.2) { if (cfg.rough && m.roughness > 0.8) m.roughness = cfg.rough; pick.push({ m, l: hsl.l }); }
    }
    const ref = pick.reduce((a, b) => ((tris.get(b.m) || 0) > (tris.get(a.m) || 0) ? b : a), pick[0] || { l: 1 }).l;
    for (const p of pick) {
      p.m.emissive?.setScalar(0);
      d.tints.push({ m: p.m, k: p.k || clamp(p.l / ref, 0.45, 1.5), band: !!p.band && i >= 3 });
      d.col.push(new THREE.Color());
    }
    if (cfg.island) {
      // В модели вырез Dynamic Island сквозной, под ним виден корпус. Закрываем чёрной «таблеткой» сразу под экраном.
      const [kw, kh, ky] = cfg.island, w = kw * d.dim.x, h = kh * d.dim.x, r = h / 2, sh = new THREE.Shape();
      sh.moveTo(-w / 2 + r, -r); sh.lineTo(w / 2 - r, -r); sh.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
      sh.lineTo(-w / 2 + r, r); sh.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
      const isl = new THREE.Mesh(new THREE.ShapeGeometry(sh, 10), new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
      isl.position.set(0, ky * d.dim.y / 2, d.dim.z / 2 - 0.008); d.g.add(isl);
    }
    paint(d);
    d.tints.forEach((tn, j) => tn.m.color.copy(d.col[j]));
    const cache = new Map(), copy = wrap.clone(true);
    copy.traverse((o) => {
      if (!o.isMesh) return;
      let mm = cache.get(o.material);
      if (!mm) {
        mm = o.material.isShaderMaterial ? new THREE.MeshBasicMaterial({ color: 0x0d0d16 }) : o.material.clone();
        mirrorize(mm); cache.set(o.material, mm);
        if (!o.material.isShaderMaterial) d.pairs.push([o.material, mm]);
      }
      o.material = mm;
    });
    d.mi = new THREE.Group(); d.mi.add(copy);
    d.mr = new THREE.Group(); d.mr.scale.y = -1; d.mr.add(d.mi); d.mr.visible = false; scene.add(d.mr);
    d.g.add(wrap); d.ready = true;
  }
  // Материал копии становится прозрачным и гаснет с глубиной под «полом».
  const mirU = { uFloor: { value: 0 }, uH: { value: 1 }, uK: { value: 0 } };
  function mirrorize(m) {
    m.transparent = true; m.depthWrite = true;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, mirU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY; uniform float uFloor, uH, uK;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= uK * pow(1. - smoothstep(0., uH, uFloor - vWY), 1.7);');
    };
    m.customProgramCacheKey = () => 'malus-mirror';
  }
  function paint(d) {
    d.tints.forEach((tn, j) => d.col[j].set(tn.band && d.fin.band ? d.fin.band : d.fin.c).multiplyScalar(tn.band ? 1 : tn.k));
  }

  // первой грузится модель первого экрана, остальные — по очереди в фоне
  const loader = new GLTFLoader();
  let onProgress = null;
  const load = (i, prog) => loader.loadAsync(`models/${MODELS[i].file}.glb`, prog).then((g) => mount(i, g));
  const first = load(0, (e) => { if (onProgress && e.total) onProgress(e.loaded / e.total); });
  let loading = true;
  first.catch(() => {}).then(async () => { for (let i = 1; i < N; i++) { try { await load(i); } catch (e) { console.warn('MALUS: модель не загрузилась', MODELS[i].file, e); } } loading = false; });

  // свечение считается в шейдере: у нарисованной текстуры на тёмном фоне видны ступени
  const glowU = { uCol: { value: new THREE.Color(P[0].glow) }, uOp: { value: 0 } };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShaderMaterial({
    uniforms: glowU, depthWrite: false, transparent: true, fog: false,   // проверка глубины нужна: иначе свечение ложится поверх устройств
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform vec3 uCol; uniform float uOp;
      void main(){
        float d = length(vUv - .5) * 2.;
        float a = pow(max(0., 1. - d), 2.6) * .5 + pow(max(0., 1. - d * 2.2), 2.) * .16;
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
        vec3 c = pow(uCol, vec3(1. / 2.2)) * a * uOp + n / 255.;
        gl_FragColor = vec4(max(c, 0.), 0.);
      }`,
  }));
  glow.renderOrder = -1; scene.add(glow);
  const glowCol = new THREE.Color(P[0].glow);

  const dust = new THREE.Group();
  {
    const n = 420, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * 20; a[i * 3 + 1] = (Math.random() - 0.5) * 16; a[i * 3 + 2] = -9 + Math.random() * 13; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    dust.add(new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.05, map: dotTex(), transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true,
    })));
    scene.add(dust);
  }

  const S = { stage: 0, anat: 0, sel: 0, px: 0, py: 0, yaw: 0, pitch: 0, snap: false, started: false };
  let sS = 0, aS = 0, selS = 0, yawS = 0, pitchS = 0, pxS = 0, pyS = 0;
  let t = 0, intro = 0, aspect = 1, halfW = 4, W = 1, H = 1;
  const P3 = [[-5.2, 2.1, -7], [5.6, 1.7, -8], [-5.8, -2.2, -8.5], [5, -2.4, -7], [0.3, 3.3, -9.5]];
  const A = {}, B = {}, v = new THREE.Vector3();

  // облёт телефона: поворот по прокрутке раздела (лицо → грань → спина)
  const TURN = [[0, -0.45], [0.3, -0.12], [0.52, -1.32], [0.74, -2.5], [1, -2.9]];
  function turn(a) {
    for (let i = 1; i < TURN.length; i++) if (a <= TURN[i][0]) {
      const [a0, y0] = TURN[i - 1], [a1, y1] = TURN[i];
      return lerp(y0, y1, smooth((a - a0) / (a1 - a0)));
    }
    return TURN[TURN.length - 1][1];
  }
  // подписи: точка на корпусе (в долях половины габарита) и отрезок прокрутки, где она видна
  const MARKS = [
    { p: [-0.55, 0.86, 1], a: [0.05, 0.36] },
    { p: [0.96, -0.62, 1], a: [0.12, 0.4] },
    { p: [1, 0.3, 0], a: [0.44, 0.62] },
    { p: [0.45, 0.99, -1.6], a: [0.68, 1.01] },
    { p: [-0.97, -0.5, -1], a: [0.76, 1.01] },
  ];

  function pose(i, k, o) {
    const m = aspect < 0.9, th = (i - selS) * STEP, e = 1 - intro;
    o.rx = o.ry = o.rz = 0;
    if (k <= 1 && i > 0) { o.x = Math.sin(i * 2.1) * 3.5; o.y = Math.cos(i * 1.7) * 2.2; o.z = -8; o.s = 0; return; }
    if (k === 0) {
      o.x = m ? 0 : halfW * 0.46; o.y = (m ? -1.3 : 0.12) - e * 1.2; o.z = m ? -2.6 : 0; o.s = (m ? 0.78 : 1.2) * (1 - e * 0.35);
      o.rx = 0.1 - pyS * 0.12; o.ry = -0.5 + Math.sin(t * 0.45) * 0.2 + pxS * 0.3 - e * 4.2; o.rz = 0.05;
    } else if (k === 1) {
      const back = smooth(clamp((aS - 0.6) / 0.25));
      o.x = m ? -0.32 : halfW * 0.3; o.y = (m ? -0.3 : -0.05) - back * (m ? 0.1 : 0.35); o.z = -0.6 + back * 1.2; o.s = m ? 0.52 : 1;
      o.rx = 0.1 - pyS * 0.05 + back * 0.08; o.ry = turn(aS) + Math.sin(t * 0.4) * 0.04 + pxS * 0.08;
    } else if (k === 2) {
      const R = m ? 1.9 : 3.4, w = Math.pow(Math.max(0, Math.cos(th)), 3);
      o.x = Math.sin(th) * R * (1.02 + 0.14 * (1 - Math.cos(th))); o.y = (m ? 0.6 : 0.22) + Math.sin(t * 0.8 + i) * 0.03; o.z = (Math.cos(th) - 1) * R * 0.9;
      o.s = (m ? 0.6 : 1) * (0.52 + 0.48 * w);
      o.rx = (0.06 + pitchS) * w; o.ry = (-0.4 + Math.sin(t * 0.4) * 0.22 + yawS) * w - Math.sin(th) * 0.6 * (1 - w);
    } else if (k === 3) {
      const p = P3[i];
      o.x = p[0] * (m ? 0.35 : halfW / 4.6); o.y = p[1] + Math.sin(t * 0.5 + i * 1.3) * 0.15; o.z = p[2]; o.s = 0.75;
      o.rx = Math.sin(t * 0.3 + i) * 0.3; o.ry = Math.sin(t * 0.22 + i * 2) * 0.9; o.rz = Math.sin(t * 0.27 + i * 0.7) * 0.2;
    } else {
      const a = i * STEP + t * 0.22, R = m ? 1.05 : halfW * 0.8;
      o.x = Math.cos(a) * R; o.y = 0.1 + Math.sin(a) * (m ? 2.5 : 1.8); o.z = -2.2 + Math.cos(a + 1) * 1.1; o.s = m ? 0.32 : 0.52;
      o.rx = 0.1; o.ry = Math.sin(t * 0.35 + i * 1.3) * 0.9;
    }
  }

  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    aspect = W / H; camera.aspect = aspect; camera.updateProjectionMatrix();
    halfW = Math.tan((camera.fov * Math.PI) / 360) * CAMZ * aspect;
  }
  resize();
  addEventListener('resize', resize);

  const GLOW_O = [1, 0.6, 0.95, 0, 0.6];
  let last = 0, acc = 0, cnt = 0, raf = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    if (gap < 15.2) return;                       // не чаще ~60 кадров
    const dt = Math.min(0.05, gap / 1000); last = now; t += dt;
    const K = (l) => (S.snap ? 1 : 1 - Math.exp(-l * dt));

    if (S.started) intro = S.snap ? 1 : Math.min(1, intro + dt / 2.4);
    const introE = 1 - Math.pow(1 - intro, 3);
    sS += (S.stage - sS) * K(5.5); aS += (S.anat - aS) * K(6); selS += (S.sel - selS) * K(4.5);
    yawS += (S.yaw - yawS) * K(9); pitchS += (S.pitch - pitchS) * K(9);
    pxS += (S.px - pxS) * K(3); pyS += (S.py - pyS) * K(3);

    const k = Math.min(3, Math.floor(sS)), f = smooth(clamp(sS - k));
    const keep = intro; intro = introE;            // позы берут сглаженное значение вступления
    let focus = devs[0];
    for (let i = 0; i < N; i++) {
      const d = devs[i], c = d.cur;
      pose(i, k, A); pose(i, k + 1, B);
      const l = K(i === 0 || k >= 2 ? 7 : 5);
      for (const p of ['x', 'y', 'z', 's', 'rx', 'ry', 'rz']) c[p] += (lerp(A[p], B[p], f) - c[p]) * l;
      d.g.visible = d.ready && c.s > 0.02;
      d.g.position.set(c.x, c.y, c.z); d.g.rotation.set(c.rx, c.ry, c.rz); d.g.scale.setScalar(Math.max(0.001, c.s));
      const act = Math.pow(Math.max(0, Math.cos((i - selS) * STEP)), 3);
      if (sS > 1.5 && act > 0.5) focus = d;
      const dim = clamp(1 - (CAMZ - c.z - 11) / 7.5);
      for (const s of d.screens) { s.uniforms.uTime.value += dt; s.uniforms.uOn.value = dim; }
      d.tints.forEach((tn, j) => tn.m.color.lerp(d.col[j], K(5)));
    }
    intro = keep;

    // отражение главного устройства: первый экран и витрина
    const refl = aspect < 0.9 ? 0 : Math.max(clamp(1 - sS * 1.8), clamp(1 - Math.abs(sS - 2) * 1.8)) * introE;
    for (const d of devs) if (d.mr) d.mr.visible = false;
    if (refl > 0.02 && focus.mr) {
      const c = focus.cur, fy = c.y - (focus.dim.y / 2 + 0.06 + (focus.cfg.drop || 0)) * c.s;
      focus.mi.position.copy(focus.g.position); focus.mi.rotation.copy(focus.g.rotation); focus.mi.scale.copy(focus.g.scale);
      focus.mr.position.y = 2 * fy; focus.mr.visible = true;
      mirU.uFloor.value = fy; mirU.uH.value = focus.dim.y * c.s * 0.62; mirU.uK.value = 0.5 * refl;
      for (const [a, b] of focus.pairs) b.color.copy(a.color);
    }

    // подписи к деталям телефона во время облёта
    if (labelEls && labelEls.length) {
      const ph = devs[0], on = ph.ready && sS > 0.55 && sS < 1.45;
      if (on) ph.g.updateMatrixWorld(true);
      labelEls.forEach((el, j) => {
        const mk = MARKS[j]; if (!mk) return;
        const o = on ? clamp((aS - mk.a[0]) / 0.05) * clamp((mk.a[1] - aS) / 0.05) * clamp(1 - Math.abs(sS - 1) * 2.4) : 0;
        if (o > 0) {
          v.set(mk.p[0] * ph.dim.x / 2, mk.p[1] * ph.dim.y / 2, mk.p[2] * ph.dim.z / 2); ph.g.localToWorld(v); v.project(camera);
          const lx = (v.x * 0.5 + 0.5) * W, fl = lx > W * 0.62 && W < 900;
          el.style.transform = `translate3d(${lx.toFixed(1)}px,${((-v.y * 0.5 + 0.5) * H).toFixed(1)}px,0)`;
          if (el._f !== fl) { el._f = fl; el.classList.toggle('flip', fl); }
        }
        if (el._o !== o) { el._o = o; el.style.opacity = o.toFixed(3); }
      });
    }

    // свечение идёт за главным устройством
    const gk = Math.min(3, Math.floor(sS)), gf = sS - gk;
    const fin = clamp(sS - 3);
    glow.position.set(lerp(focus.cur.x, 0, fin), lerp(focus.cur.y, 0.3, fin), focus.cur.z - 1.6);
    glowU.uOp.value = lerp(GLOW_O[gk], GLOW_O[gk + 1], clamp(gf)) * (0.25 + 0.75 * introE);
    glowCol.set(P[((Math.round(S.sel) % N) + N) % N].glow);
    if (sS < 1.5) glowCol.set(P[0].glow);
    glowU.uCol.value.lerp(glowCol, K(3));
    rim.color.lerp(glowCol, K(3));

    dust.rotation.y = pxS * 0.06 + t * 0.012; dust.rotation.x = pyS * 0.03;
    dust.position.y = ((sS * 0.9) % 8);
    scene.environmentRotation.y = t * 0.12 + pxS * 0.4;

    renderer.render(scene, camera);

    // если кадры идут тяжело — снижаем разрешение
    if (!loading && gap < 90) { acc += gap; cnt++; }   // подвисания при разборе моделей не считаются
    if (cnt >= 50) {
      const avg = acc / cnt; acc = 0; cnt = 0;
      if (avg > 26 && pr > 1) { pr = Math.max(1, pr - 0.25); renderer.setPixelRatio(pr); resize(); }   // ниже 1 не опускаемся: устройства мылятся
    }
  }

  function run(on) { cancelAnimationFrame(raf); if (on) { last = performance.now(); acc = 0; cnt = 0; raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', () => run(!document.hidden));
  run(true);

  return {
    S, first,
    progress(fn) { onProgress = fn; },
    start() { S.started = true; },
    setColor(i, f) { devs[i].fin = f; paint(devs[i]); },
    info: () => ({ pr, sS, aS, intro, ready: devs.map((d) => d.ready), tints: devs.map((d) => d.tints.length), tris: renderer.info.render.triangles, calls: renderer.info.render.calls }),
    dev: (i) => devs[i],
    bench(n = 40) {
      const gl = renderer.getContext(), px = new Uint8Array(4), t0 = performance.now();
      for (let i = 0; i < n; i++) { renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return +((performance.now() - t0) / n).toFixed(2);
    },
  };
}
