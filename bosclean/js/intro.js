/* БОСклининг — открытие сайта: экран в мыльной пене, ракель смывает её тремя взмахами.
   Пену можно стирать пальцем или мышью. Подключён сразу после .curtain, ни от чего не зависит.
   window.bsIntro — промис «ракель пошла»: по нему fx.js запускает анимацию первого экрана. */
(() => {
  const root = document.documentElement, box = document.querySelector('.curtain');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { box.remove(); return; }
  root.classList.add('intro');
  let reveal; window.bsIntro = new Promise(r => { reveal = r; });

  const [cv, top] = box.querySelectorAll('canvas');
  const c = cv.getContext('2d'), f = top.getContext('2d');
  const W = box.clientWidth, H = box.clientHeight, TAU = Math.PI * 2;
  const dpr = Math.min(devicePixelRatio || 1, W < 800 ? 2 : 1.5);
  for (const k of [cv, top]) { k.width = Math.round(W * dpr); k.height = Math.round(H * dpr); }
  c.scale(dpr, dpr); f.scale(dpr, dpr);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = v => Math.max(0, Math.min(1, v));
  const back = k => { k = clamp(k) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };   // выскакивает чуть больше и садится
  const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  /* ---------- пузыри: три заготовки, дальше только копируем картинку ---------- */
  const S = 160;
  const sprite = (fill, rim, tint) => {
    const k = document.createElement('canvas'); k.width = k.height = S;
    const g = k.getContext('2d'), m = S / 2, r = m - 3;
    let gr = g.createRadialGradient(m, m, 0, m, m, r);
    gr.addColorStop(0, `rgba(255,255,255,${fill * .5})`); gr.addColorStop(.62, `rgba(225,238,255,${fill})`);
    gr.addColorStop(.9, `rgba(255,255,255,${rim * .75})`); gr.addColorStop(.97, `rgba(255,255,255,${rim})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
    g.lineCap = 'round'; g.lineWidth = S * .045;                        // радужная плёнка по краю
    tint.forEach((t, i) => { g.strokeStyle = t; g.beginPath(); g.arc(m, m, r * .84, .2 + i * .75, .85 + i * .75); g.stroke(); });
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(m * .64, m * .56, r * .2, r * .11, -.75, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(m * 1.4, m * 1.46, r * .06, 0, TAU); g.fill();
    return k;
  };
  const clear = sprite(.1, .75, ['rgba(255,190,225,.5)', 'rgba(255,225,150,.5)', 'rgba(140,235,255,.55)']);
  const foam = sprite(.62, .95, ['rgba(190,215,255,.5)', 'rgba(255,255,255,.5)', 'rgba(190,225,255,.5)']);
  const put = (g, s, x, y, r) => { if (r > .3) g.drawImage(s, x - r, y - r, r * 2, r * 2); };

  /* ---------- пена: шапки сверху и снизу, между ними прозрачные пузыри ---------- */
  const area = Math.sqrt(W * H), bubbles = [];
  const waveTop = x => H * (.13 + .045 * Math.sin(x / W * 7 + .6) + .025 * Math.sin(x / W * 17));
  const waveBot = x => H * (.84 + .05 * Math.sin(x / W * 6 + 2.4) + .025 * Math.sin(x / W * 15));
  const n = Math.round(Math.min(520, 210 + W * .22));
  for (let i = 0; i < n; i++) {
    const x = rnd(-20, W + 20), up = i % 2;
    const edge = up ? waveTop(x) : waveBot(x), q = Math.pow(Math.random(), .75);
    const y = up ? edge * (1 - q) - 10 * q : edge + (H - edge) * q + 10 * q;
    bubbles.push({ s: foam, x, y, r: rnd(.016, .046) * area * (.55 + q * .6), t: rnd(0, .25) + (1 - q) * .35 });
  }
// прозрачные пузыри живут на верхнем слое: плавают, лопаются от ракели и пальца
  const live = [], size = Math.min(W * .112, 92, H * .15);
  for (let i = 0; i < 400 && live.length < 34; i++) {
    const b = { x: rnd(0, W), y: rnd(H * .17, H * .8), r: Math.pow(Math.random(), 2.2) * area * .08 + 6, t: rnd(.1, .8), p: rnd(0, TAU), pop: 0 };
    const onWord = b.y + b.r > H * .48 - size * .75 && b.y - b.r - 22 < H * .48 + size * 1.5 && Math.abs(b.x - W / 2) < Math.min(W * .46, 400) + b.r;
    if (!onWord && live.every(o => Math.hypot(o.x - b.x, o.y - b.y) > (o.r + b.r) * .95)) live.push(b);
  }

  const bg = c.createLinearGradient(0, 0, W * .5, H);
  bg.addColorStop(0, '#3b82f6'); bg.addColorStop(.45, '#1f5fe0'); bg.addColorStop(1, '#0f2f6b');

  /* ---------- название: буквы выпрыгивают из пены ---------- */
  // Unbounded, отрисованный заранее картинкой: название не ждёт загрузки шрифтов
  const K = 140, CH = 154, TW = 514, letters = [[0, 138, -3.6429], [138, 155, -2.7393], [293, 150, -1.7929], [443, 124, -0.9571], [567, 136, -0.1714], [703, 137, 0.6607], [840, 131, 1.475], [971, 137, 2.2893], [1108, 131, 3.1036], [1239, 99, 3.7821]];   // [x в картинке, ширина, центр в долях кегля]
  const art = new Image(); art.src = 'data:image/webp;base64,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';
  let tText = Infinity;
  function paint(t) {
    c.globalAlpha = 1; c.fillStyle = bg; c.fillRect(0, 0, W, H);
    for (const b of bubbles) put(c, b.s, b.x, b.y, b.r * back((t - b.t) / .55));
    if (tText === Infinity) return;
    const z = size / K;
    letters.forEach(([sx, sw, cx], i) => {
      const k = (t - tText - i * .04) / .5; if (k <= 0) return;
      const s = back(k) * z;
      c.save(); c.translate(W / 2 + cx * size, H * .48 + (1 - back(k)) * size * .7); c.scale(s, s);
      c.shadowColor = 'rgba(8,28,70,.45)'; c.shadowBlur = size * .3 * dpr; c.shadowOffsetY = size * .07 * dpr;
      c.drawImage(art, sx, 0, sw, CH, -sw / 2, -CH / 2, sw, CH); c.restore();
    });
    const q = Math.max(15, size * .27) / 40;
    c.globalAlpha = clamp((t - tText - .5) / .35);
    c.drawImage(art, 0, CH, TW, 60, W / 2 - TW * q / 2, H * .48 + size * 1.12 - 30 * q, TW * q, 60 * q); c.globalAlpha = 1;
  }

  /* ---------- ракель ---------- */
  const ROWS = 3, L = H / ROWS * 1.2, PASS = W < 800 ? .62 : .72, TH = Math.max(13, L * .045);
  const out = Math.max(L * .62, 120);                       // за край экрана: там прячется разворот
  // каждый взмах — свой проход; следующий начинается, когда планка предыдущего уже ушла за край
  const STEP = PASS * .8, total = STEP * (ROWS - 1) + PASS;
  const at = (i, t) => {
    const k = clamp((t - i * STEP) / PASS), e = k * .45 + inOut(k) * .55, dir = i % 2 ? -1 : 1;
    return { i, dir, k, x: dir > 0 ? -out + (W + out * 2) * e : W + out - (W + out * 2) * e,
      y: H / ROWS * (i + .5) + Math.sin(e * Math.PI) * H * .018, a: dir * (.1 - .2 * e) };
  };
  const ends = p => { const s = Math.sin(p.a) * L / 2, k = Math.cos(p.a) * L / 2; return [p.x + s, p.y - k, p.x - s, p.y + k]; };
  const bw = L * .6 + 90, bh = L + 90, tool = document.createElement('canvas');   // рисуем один раз
  tool.width = bw * dpr; tool.height = bh * dpr;
  {
    const f = tool.getContext('2d'); f.scale(dpr, dpr); f.translate(L * .6 + 45, bh / 2);
    f.shadowColor = 'rgba(11,35,80,.35)'; f.shadowBlur = 26 * dpr; f.shadowOffsetY = 12 * dpr;
    const hl = L * .6, hw = TH * 1.15;
    let g = f.createLinearGradient(0, -hw / 2, 0, hw / 2); g.addColorStop(0, '#f6e2b3'); g.addColorStop(.5, '#d2a75a'); g.addColorStop(1, '#9a6f2b');
    f.fillStyle = g; f.beginPath(); f.roundRect(-hl, -hw / 2, hl, hw, hw / 2); f.fill();          // ручка
    f.fillStyle = '#0b2350'; f.beginPath(); f.roundRect(-hl, -hw * .62, hl * .5, hw * 1.24, hw * .6); f.fill();
    f.shadowColor = 'transparent';
    f.fillStyle = 'rgba(255,255,255,.22)'; f.beginPath(); f.roundRect(-hl * .95, -hw * .38, hl * .4, hw * .22, hw * .1); f.fill();
    g = f.createLinearGradient(-TH, 0, TH * .3, 0); g.addColorStop(0, '#a87c33'); g.addColorStop(.4, '#fbeac2'); g.addColorStop(1, '#c4964a');
    f.fillStyle = g; f.beginPath(); f.roundRect(-TH, -L / 2, TH * 1.2, L, TH * .4); f.fill();      // планка
    f.fillStyle = '#13203c'; f.beginPath(); f.roundRect(TH * .15, -L / 2 - 3, TH * .42, L + 6, 3); f.fill();   // резинка
  }
  const drawBlade = p => { f.save(); f.translate(p.x, p.y); f.rotate(p.a); f.scale(p.dir, 1); f.drawImage(tool, -L * .6 - 45, -bh / 2, bw, bh); f.restore(); };
  // вал пены, который ракель гонит перед собой
  const wave = Array.from({ length: 70 }, () => { const q = Math.random(); return { v: rnd(-.5, .5), d: q * q, r: rnd(.35, 1), p: rnd(0, TAU) }; });
  const drops = [], stars = [];
  const star = (x, y, r, rot) => {
    f.save(); f.translate(x, y); f.rotate(rot); f.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); f.quadraticCurveTo(0, 0, Math.cos(a + TAU / 4) * r, Math.sin(a + TAU / 4) * r); }
    f.fill(); f.restore();
  };

  /* ---------- пальцем ---------- */
  let finger = null, pressed = false, idleAt = 0, ready = false, t0 = 0, now = 0, tWipe = Infinity, prev = [];
  box.addEventListener('pointerdown', e => { pressed = true; finger = null; rub(e); });
  box.addEventListener('pointermove', e => { if (pressed || e.pointerType === 'mouse') rub(e); });
  const up = () => { pressed = false; finger = null; idleAt = now + .5; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  function rub(e) {
    if (now < settled) return;
    const x = e.clientX, y = e.clientY, p = finger || [x, y], w = Math.max(64, area * .1);
    c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = '#000';
    c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(x + .01, y); c.stroke(); c.globalCompositeOperation = 'source-over';
    if (drops.length < 160) for (let i = 0; i < 2; i++) drops.push({ s: foam, x: x + rnd(-w, w) / 2, y: y + rnd(-w, w) / 2, r: rnd(3, 10), vx: rnd(-60, 60), vy: rnd(-90, 20), life: rnd(.4, .8), t: 0 });
    finger = [x, y];
  }
  // кто сразу листает или жмёт клавишу — не держим
  const hurry = () => { if (tWipe === Infinity) { pressed = false; idleAt = 0; rushed = true; } };
  let rushed = false, settled = 1.25;
  addEventListener('wheel', hurry, { passive: true }); addEventListener('keydown', hurry);

  /* ---------- ждём разметку и фото, но не дольше 2,5 с ---------- */
  const cap = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  art.decode().catch(() => {}).then(() => { tText = Math.max(.25, now); settled = tText + 1; });
  const dom = new Promise(r => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', r, { once: true }) : r());
  dom.then(() => { const im = document.querySelector('.glass-scene img'); return cap(im && im.decode(), 2500); }).then(() => { ready = true; });

  const end = () => { box.remove(); root.classList.remove('intro'); removeEventListener('wheel', hurry); removeEventListener('keydown', hurry); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  let last = 0;
  function frame(ms) {
    if (!t0) { t0 = last = ms; }
    const dt = Math.min(.034, (ms - last) / 1000); last = ms; now += dt;      // вкладка в фоне или рывок — время не прыгает
    if (now < settled) paint(now);
    else if (!frame.done) { frame.done = true; paint(99); }
    if (tWipe === Infinity && frame.done && ready && !pressed && now > idleAt && (rushed || now > settled + .15)) { tWipe = now; box.style.pointerEvents = 'none'; reveal(); }

    f.clearRect(0, 0, W, H);
    const t = now - tWipe, blades = [];
    if (t >= 0) for (let i = 0; i < ROWS; i++) if (t >= i * STEP && t < i * STEP + PASS) blades.push(at(i, t));
    for (const b of live) {
      if (b.pop > 1) continue;
      const y = b.y - now * 9 + Math.sin(now * 1.7 + b.p) * 5, x = b.x + Math.cos(now * 1.3 + b.p) * 5;
      const hit = blades.some(blade => Math.abs(y - blade.y) < L * .54 && (blade.x + blade.dir * L * .1 - x) * blade.dir > -b.r);
      if (!b.pop && (hit || (finger && Math.hypot(finger[0] - x, finger[1] - y) < b.r + 34))) b.pop = .01;
      if (b.pop) b.pop += dt * 7;
      f.globalAlpha = 1 - clamp(b.pop); put(f, clear, x, y, b.r * back((now - b.t) / .55) * (1 + b.pop * .35));
    }
    f.globalAlpha = 1;
    for (const p of blades) {
      const e = ends(p);
      if (prev[p.i]) {
        c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 3; c.lineJoin = 'round';
        const q = prev[p.i]; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(e[0], e[1]); c.lineTo(e[2], e[3]); c.lineTo(q[2], q[3]); c.closePath(); c.fill(); c.stroke();
        c.globalCompositeOperation = 'source-over';
      }
      prev[p.i] = e;
      const grow = .55 + .6 * p.k, sn = Math.sin(p.a), cs = Math.cos(p.a);
      for (const b of wave) {
        const along = b.v * L * 1.02, ahead = p.dir * (TH * .5 + b.d * L * .2 * grow * (1.15 - Math.abs(b.v)));
        put(f, foam, p.x + ahead * cs - along * sn, p.y + along * cs + ahead * sn + Math.sin(now * 16 + b.p) * 2, b.r * L * .062 * grow);
      }
      if (drops.length < 160) for (let i = 0; i < 2; i++) drops.push({ s: Math.random() < .5 ? clear : foam, x: e[2] + rnd(-14, 14), y: e[3] - rnd(0, L * .25), r: rnd(2, 8), vx: p.dir * rnd(40, 260), vy: rnd(-160, 60), life: rnd(.5, 1), t: 0 });
      if (Math.random() < dt * 11) stars.push({ x: p.x - p.dir * rnd(60, 190), y: p.y + rnd(-.45, .45) * L, r: rnd(12, 30), t: -.08 });
      drawBlade(p);
    }
    for (let i = drops.length; i--;) {
      const d = drops[i]; d.t += dt; if (d.t > d.life) { drops.splice(i, 1); continue; }
      d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; f.globalAlpha = 1 - Math.pow(d.t / d.life, 3); put(f, d.s, d.x, d.y, d.r);
    }
    for (const s of stars) {
      s.t += dt; const k = s.t / .65; if (k <= 0 || k >= 1) continue;
      f.globalAlpha = 1; f.fillStyle = '#e0b565'; star(s.x, s.y, s.r * Math.sin(k * Math.PI), k * .9);
      f.fillStyle = '#fff'; star(s.x, s.y, s.r * .28 * Math.sin(k * Math.PI), k * .9);
    }
    f.globalAlpha = 1;
    if (t > total && cv.style.display !== 'none') cv.style.display = 'none';
    if (t > total + .8) end(); else requestAnimationFrame(safe);
  }
  function safe(ms) { try { frame(ms); } catch (err) { console.error(err); end(); dom.then(reveal); } }
  paint(0); requestAnimationFrame(safe);
})();
