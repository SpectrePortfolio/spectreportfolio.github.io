/* БОСклининг — интерфейс страницы */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fmt = n => Math.round(n).toLocaleString('ru-RU');

  requestAnimationFrame(() => document.documentElement.classList.add('ready'));

  /* ---------- шапка, прогресс, активный пункт, док ---------- */
  const top = $('.top'), prog = $('.progress i'), dock = $('.dock'), hero = $('#hero');
  const navLinks = $$('.nav a');
  const sections = navLinks.map(a => $(a.getAttribute('href')));
  // положения разделов считаем заранее: в обработчике прокрутки — только чтение scrollY и запись
  let tops = [], heroH = 0, docH = 0, vh = innerHeight, lastCur = -2;
  const measure = () => {
    vh = innerHeight; heroH = hero.offsetHeight; docH = document.documentElement.scrollHeight - vh;
    tops = sections.map(s => s ? s.getBoundingClientRect().top + scrollY : Infinity);
  };
  addEventListener('resize', measure); addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  window.__remeasure = measure;
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY;
    if (!tops.length) measure();
    let cur = -1;
    tops.forEach((t, i) => { if (t - y < vh * .4) cur = i; });
    top.classList.toggle('scrolled', y > 20);
    prog.style.transform = `scaleX(${docH > 0 ? Math.min(1, y / docH) : 0})`;
    dock.classList.toggle('show', y > heroH * .6);
    if (cur !== lastCur) { lastCur = cur; navLinks.forEach((a, i) => a.classList.toggle('cur', i === cur)); }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- мобильное меню ---------- */
  const burger = $('.burger'), drawer = $('.drawer');
  const setMenu = open => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    drawer.setAttribute('aria-hidden', !open);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('.drawer a').forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* ---------- пузыри ---------- */
  if (!reduce) {
    const box = $('.bubbles');
    const n = innerWidth < 760 ? 9 : 16;
    for (let i = 0; i < n; i++) {
      const b = document.createElement('span');
      const s = 14 + Math.random() * 46;
      b.style.cssText = `width:${s}px;height:${s}px;left:${Math.random() * 100}%;--dx:${(Math.random() * 80 - 40).toFixed(0)}px;` +
        `animation-duration:${(12 + Math.random() * 14).toFixed(1)}s;animation-delay:${(-Math.random() * 20).toFixed(1)}s`;
      box.appendChild(b);
    }
  }

  /* ---------- появление блоков ---------- */
  $$('.reveal').forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', Math.min(i * 0.08, 0.4) + 's');
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('on');
    io.unobserve(e.target);
    $$('[data-count]', e.target).forEach(countUp);
    if (e.target.matches('[data-count]')) countUp(e.target);
  }), { threshold: .15, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(el => io.observe(el));
  // старт после занавеса (событие bs:go из fx.js); без Motion — сразу
  const onGo = cb => { addEventListener('bs:go', cb, { once: true }); if (!window.Motion) setTimeout(cb, 0); };
  const fc = $('.fc1 [data-count]'); onGo(() => setTimeout(() => countUp(fc), 700));

  function countUp(el) {
    if (el.dataset.done) return; el.dataset.done = 1;
    const to = +el.dataset.count, suf = el.dataset.suffix || '', dur = reduce ? 0 : 1600, t0 = performance.now();
    const step = t => {
      const k = dur ? Math.min((t - t0) / dur, 1) : 1;
      el.textContent = fmt(to * (1 - Math.pow(1 - k, 4))) + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- стекло: протрите рукой ---------- */
  const glass = $('#glass'), fog = $('.fog', glass), ctx = fog.getContext('2d');
  let W = 0, H = 0, dpr = 1, wiped = false, last = null, checkT = 0;
  function paintFog() {
    const r = glass.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = fog.width = Math.round(r.width * dpr); H = fog.height = Math.round(r.height * dpr);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(214,222,232,.94)'); g.addColorStop(.5, 'rgba(196,204,214,.95)'); g.addColorStop(1, 'rgba(184,176,160,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // пятна и разводы
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * W, y = Math.random() * H, rr = (6 + Math.random() * 40) * dpr;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, rr);
      const c = Math.random() < .5 ? '150,135,110' : '255,255,255';
      rg.addColorStop(0, `rgba(${c},${.12 + Math.random() * .25})`); rg.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = (2 + Math.random() * 6) * dpr; ctx.beginPath();
      const x = Math.random() * W; ctx.moveTo(x, Math.random() * H * .3);
      ctx.bezierCurveTo(x + 40 * dpr, H * .4, x - 40 * dpr, H * .6, x + (Math.random() * 60 - 30) * dpr, H * (.7 + Math.random() * .3));
      ctx.stroke();
    }
    ctx.font = `700 ${15 * dpr}px Manrope, sans-serif`; ctx.fillStyle = 'rgba(11,35,80,.35)'; ctx.textAlign = 'center';
    ctx.fillText('здесь было грязно', W / 2, H * .42);
  }
  function wipe(x, y, px, py, rad) {
    ctx.globalCompositeOperation = 'destination-out';
    const d = Math.hypot(x - px, y - py), steps = Math.max(1, Math.ceil(d / (rad * .3)));
    for (let i = 0; i <= steps; i++) {
      const cx = px + (x - px) * i / steps, cy = py + (y - py) * i / steps;
      const rg = ctx.createRadialGradient(cx, cy, rad * .35, cx, cy, rad);
      rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill();
    }
  }
  function cleared() {
    const s = 40, tmp = document.createElement('canvas'); tmp.width = tmp.height = s;
    const t = tmp.getContext('2d'); t.drawImage(fog, 0, 0, s, s);
    const d = t.getImageData(0, 0, s, s).data; let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 90) clear++;
    return clear / (s * s);
  }
  function finish() { if (wiped) return; wiped = true; glass.classList.add('cleaned'); glass.classList.remove('wiping'); }
  const brush = () => Math.max(W, H) * .085;
  const pos = e => { const r = fog.getBoundingClientRect(); return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]; };
  fog.addEventListener('pointerdown', e => { last = pos(e); glass.classList.add('wiping'); });
  fog.addEventListener('pointermove', e => {
    if (wiped) return;
    if (!last && e.pointerType !== 'mouse') return;   // на тач — только при касании
    const p = pos(e); wipe(p[0], p[1], last ? last[0] : p[0], last ? last[1] : p[1], brush()); last = p;
    glass.classList.add('wiping');
    const now = performance.now();
    if (now - checkT > 250) { checkT = now; if (cleared() > .5) finish(); }
  });
  const up = () => { last = null; }; fog.addEventListener('pointerup', up); fog.addEventListener('pointercancel', up);
  fog.addEventListener('pointerleave', () => { last = null; });
  // демонстрационный взмах: по стеклу проходит ракель и оставляет чистые полосы
  const sq = $('.squeegee', glass);
  function demo() {
    if (reduce) return;
    const pts = [[-.08, .26], [1.08, .3], [1.08, .5], [-.08, .52], [-.08, .72], [1.08, .76]]; let t0 = null, dir = 1;
    const bh = brush() * 1.9 / dpr;
    sq.style.height = bh + 'px'; sq.style.marginTop = -bh / 2 + 'px';
    const run = t => {
      if (wiped || glass.classList.contains('wiping')) { sq.classList.remove('on'); return; }
      t0 ??= t; const k = Math.min((t - t0) / 2600, 1);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // плавно разгоняется и тормозит
      const seg = e * (pts.length - 1), i = Math.min(Math.floor(seg), pts.length - 2), f = seg - i;
      const x = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f) * W, y = (pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f) * H;
      if (run.px != null && Math.abs(x - run.px) > .5) dir = x > run.px ? 1 : -1;
      wipe(x, y, run.px ?? x, run.py ?? y, brush() * .95); run.px = x; run.py = y;
      sq.style.transform = `translate(${x / dpr - 9}px, ${y / dpr}px) rotate(${dir > 0 ? 180 - 8 : 8}deg)`;
      sq.classList.add('on');
      if (k < 1) requestAnimationFrame(run); else sq.classList.remove('on');
    };
    requestAnimationFrame(run);
  }
  paintFog();
  // открылись через пену — фото за ней уже чистое; запотеет, когда вернутся к первому экрану
  if (document.documentElement.classList.contains('intro')) { ctx.clearRect(0, 0, W, H); onGo(finish); }
  else onGo(() => setTimeout(demo, 900));
  // на iPhone resize приходит при каждом показе/скрытии панели Safari — перерисовываем, только если стекло правда поменяло размер
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => {
    const r = glass.getBoundingClientRect();
    if (!wiped && (Math.abs(r.width * dpr - W) > 2 || Math.abs(r.height * dpr - H) > 2)) paintFog();
  }, 200); });
  // уехало с экрана — снова запотело
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting && wiped) { wiped = false; glass.classList.remove('cleaned'); paintFog(); }
    // вернулись и не трогают — через пару секунд протираем сами
    else if (e.isIntersecting && !wiped && !document.documentElement.classList.contains('intro') && !reduce) setTimeout(() => { if (!wiped && !glass.classList.contains('wiping')) autoClean(); }, 2500);
  }).observe(glass);
  // если не трогали 9 с — дочищаем сами
  onGo(() => setTimeout(() => { if (!glass.classList.contains('wiping') && !wiped && !reduce) autoClean(); }, 7000));
  function autoClean() {
    let y = 0; const run = () => {
      for (let x = 0; x <= W; x += brush() * .9) wipe(x, y, x, y - brush() * .5, brush());
      y += H / 14; if (y < H + brush()) requestAnimationFrame(run); else finish();
    }; run();
  }

  /* ---------- первый экран «до / после» (?hero=ba): шторка ходит сама, пока её не потянут ---------- */
  const hba = $('#hba');
  if (hba && document.documentElement.classList.contains('hv-ba')) {
    let x = 50, drag = false, idleT = 0, auto = !reduce, t0 = 0, from = 50, raf = 0, visible = true;
    const set = v => { x = Math.max(0, Math.min(100, v)); hba.style.setProperty('--x', x.toFixed(2) + '%'); };
    const at = e => { const r = hba.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
    // плавное качание 20 % ↔ 80 %; после касания продолжаем с того места, где отпустили
    const loop = t => {
      raf = 0;
      if (!auto || !visible || hba.offsetParent === null) return;
      if (!t0) { t0 = t; from = x; }
      const ph = Math.asin(Math.max(-1, Math.min(1, (from - 50) / 30)));
      set(50 + 30 * Math.sin(ph + (t - t0) / 1300));
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && auto) { t0 = 0; raf = requestAnimationFrame(loop); } };
    hba.addEventListener('pointerdown', e => {
      drag = true; auto = false; clearTimeout(idleT); hba.classList.add('touched');
      hba.setPointerCapture(e.pointerId);   // линию не прыгаем к пальцу: человек мог просто начать листать вниз
    });
    hba.addEventListener('pointermove', e => { if (drag) set(at(e)); });
    const release = () => { if (!drag) return; drag = false; if (!reduce) idleT = setTimeout(() => { auto = true; start(); }, 4000); };
    hba.addEventListener('pointerup', release); hba.addEventListener('pointercancel', release);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hba);
    onGo(start);
  }

  /* ---------- вкладки услуг ---------- */
  const tabs = $$('.tab'), ink = $('.tab-ink');
  const moveInk = t => { ink.style.cssText = `left:${t.offsetLeft}px;top:${t.offsetTop}px;width:${t.offsetWidth}px;height:${t.offsetHeight}px`; };
  $$('.panel').forEach(p => $$('.svc', p).forEach((s, i) => s.style.setProperty('--i', i)));
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => { x.classList.toggle('on', x === t); x.setAttribute('aria-selected', x === t); });
    $$('.panel').forEach(p => p.classList.toggle('on', p.dataset.panel === t.dataset.tab));
    moveInk(t);
    // только горизонтально внутри ленты вкладок — scrollIntoView двигал и саму страницу
    const tb = t.parentElement;
    if (tb.scrollWidth > tb.clientWidth) tb.scrollTo({ left: t.offsetLeft - (tb.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }));
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(() => moveInk($('.tab.on')));
  addEventListener('resize', () => moveInk($('.tab.on')));
  $$('.svc').forEach(s => s.addEventListener('pointermove', e => {
    const r = s.getBoundingClientRect();
    s.style.setProperty('--mx', e.clientX - r.left + 'px'); s.style.setProperty('--my', e.clientY - r.top + 'px');
  }));

  /* ---------- выбор услуги → форма ---------- */
  const form = $('#leadForm'), select = $('#serviceSelect'), toast = $('.toast'), lfCalc = $('#lfCalc');
  let toastT;
  const say = html => { toast.innerHTML = html; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2600); };
  function pick(service, calcText) {
    const opt = [...select.options].find(o => o.text === service);
    if (opt) { select.value = opt.text; select.dispatchEvent(new Event('change')); }
    lfCalc.hidden = !calcText; lfCalc.textContent = calcText || '';
    form.classList.remove('sent');
    if (window.lenis) window.lenis.scrollTo(form, { offset: -Math.max(80, (innerHeight - form.offsetHeight) / 2), duration: 1.4 });
    else form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => { form.classList.remove('flash'); void form.offsetWidth; form.classList.add('flash'); $('input[name=name]', form).focus({ preventScroll: true }); }, 700);
    say(`Выбрано: <b>${service}</b>`);
  }
  $$('[data-service]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); pick(el.dataset.service); }));

  /* ---------- свой список услуг вместо системного ---------- */
  (function dropdown() {
    const host = select.closest('.fld-select'), icons = ['i-home', 'i-building', 'i-flask', 'i-factory'];
    const wrap = document.createElement('div');
    wrap.className = 'fld fld-select dd';
    const ico = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
    let html = '', n = 0, g = 0;
    for (const node of select.children) {
      if (node.tagName === 'OPTGROUP') {
        html += `<div class="dd-g" role="group" aria-label="${node.label}"><div class="dd-gh">${ico(icons[g++] || 'i-sparkle')}${node.label}</div>`;
        for (const o of node.children) html += `<div class="dd-o" role="option" id="dd-o${n++}" data-v="${o.text}">${o.text}${ico('i-check')}</div>`;
        html += '</div>';
      } else html += `<div class="dd-o" role="option" id="dd-o${n++}" data-v="${node.text}">${node.text}${ico('i-check')}</div>`;
    }
    wrap.innerHTML = `<button type="button" class="dd-btn" id="ddBtn" aria-haspopup="listbox" aria-expanded="false" aria-controls="ddList" aria-labelledby="ddLbl ddBtn"><b class="dd-val"></b><i class="dd-chev" aria-hidden="true"></i></button>`
      + `<span id="ddLbl">Услуга</span><div class="dd-pop"><div class="dd-in"><div class="dd-list" id="ddList" role="listbox" tabindex="-1" aria-labelledby="ddLbl" data-lenis-prevent>${html}</div></div></div>`;
    host.replaceWith(wrap);
    select.hidden = true; select.tabIndex = -1;
    wrap.append(select);
    const btn = $('.dd-btn', wrap), val = $('.dd-val', wrap), list = $('.dd-list', wrap), opts = $$('.dd-o', wrap);
    let active = -1;

    const cur = () => opts.findIndex(o => o.dataset.v === select.value);
    function sync() {
      const i = cur();
      opts.forEach((o, k) => o.setAttribute('aria-selected', k === i));
      if (val.textContent !== select.value) {
        val.textContent = select.value;
        if (!reduce) { val.classList.remove('swap'); void val.offsetWidth; val.classList.add('swap'); }
      }
    }
    function setActive(i, scroll) {
      active = Math.max(0, Math.min(opts.length - 1, i));
      opts.forEach((o, k) => o.classList.toggle('act', k === active));
      list.setAttribute('aria-activedescendant', opts[active].id);
      if (scroll) {
        const o = opts[active], top = o.offsetTop, bottom = top + o.offsetHeight;
        if (top < list.scrollTop + 8) list.scrollTop = top - 8;
        else if (bottom > list.scrollTop + list.clientHeight - 8) list.scrollTop = bottom - list.clientHeight + 8;
      }
    }
    const isOpen = () => wrap.classList.contains('open');
    function open() {
      if (isOpen()) return;
      wrap.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
      const i = Math.max(0, cur());
      setActive(i, false);
      list.scrollTop = Math.max(0, opts[i].offsetTop - list.clientHeight / 2 + opts[i].offsetHeight / 2);
    }
    function close(focus) {
      if (!isOpen()) return;
      wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
      opts.forEach(o => o.classList.remove('act')); active = -1;
      if (focus) btn.focus({ preventScroll: true });
    }
    function choose(i) {
      select.value = opts[i].dataset.v;
      select.dispatchEvent(new Event('change'));
      close(true);
    }

    btn.addEventListener('click', () => isOpen() ? close() : open());
    list.addEventListener('click', e => { const o = e.target.closest('.dd-o'); if (o) choose(opts.indexOf(o)); });
    if (finePointer) list.addEventListener('pointermove', e => { const o = e.target.closest('.dd-o'); if (o && opts.indexOf(o) !== active) setActive(opts.indexOf(o), false); });
    btn.addEventListener('keydown', e => {
      const k = e.key;
      if (!isOpen()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); open(); }
        return;
      }
      if (k === 'ArrowDown') { e.preventDefault(); setActive(active + 1, true); }
      else if (k === 'ArrowUp') { e.preventDefault(); setActive(active - 1, true); }
      else if (k === 'Home') { e.preventDefault(); setActive(0, true); }
      else if (k === 'End') { e.preventDefault(); setActive(opts.length - 1, true); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
      else if (k === 'Escape') { e.preventDefault(); close(true); }
      else if (k === 'Tab') close();
    });
    document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) close(); });
    select.addEventListener('change', sync);
    form.addEventListener('reset', () => setTimeout(sync));
    val.textContent = select.value;
    sync();
  })();

  /* ---------- наклон карточек и магнит кнопок ---------- */
  if (finePointer && !reduce) {
    $$('.tilt').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1), box-shadow .4s, border-color .4s'; el.style.transform = ''; setTimeout(() => el.style.transition = '', 600); });
    });
    $$('.magnet').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.translate = `${((e.clientX - r.left) / r.width - .5) * 10}px ${((e.clientY - r.top) / r.height - .5) * 8}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });
  }

  /* ---------- до / после ---------- */
  const ba = $('#ba'), handle = $('.ba-handle', ba);
  const setX = v => { v = Math.max(0, Math.min(100, v)); ba.style.setProperty('--x', v + '%'); handle.setAttribute('aria-valuenow', Math.round(v)); return v; };
  let baX = 50, dragging = false, baTouched = false;
  const baPos = e => { const r = ba.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  ba.addEventListener('pointerdown', e => { dragging = baTouched = true; ba.classList.add('drag'); ba.setPointerCapture(e.pointerId); baX = setX(baPos(e)); });
  ba.addEventListener('pointermove', e => { if (dragging) baX = setX(baPos(e)); });
  ['pointerup', 'pointercancel'].forEach(t => ba.addEventListener(t, () => { dragging = false; ba.classList.remove('drag'); }));
  handle.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); baTouched = true; baX = setX(baX + (e.key === 'ArrowRight' ? 5 : -5)); }
  });
  $$('.ba-switch button').forEach(b => b.addEventListener('click', () => {
    $$('.ba-switch button').forEach(x => x.classList.toggle('on', x === b));
    ba.dataset.kind = b.dataset.ba; hint();
  }));
  function hint() {
    if (reduce) return;
    const keys = [[0, 50], [500, 22], [1100, 78], [1600, 50]]; const t0 = performance.now();
    const run = t => {
      if (dragging) return;
      const e = t - t0; let i = keys.findIndex(k => k[0] > e); if (i === -1) { baX = setX(50); return; }
      const [ta, va] = keys[i - 1], [tb, vb] = keys[i], k = (e - ta) / (tb - ta), ease = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      baX = setX(va + (vb - va) * ease); requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { setTimeout(() => { if (!baTouched) hint(); }, 400); o.disconnect(); } }, { threshold: .5 }).observe(ba);


  /* ---------- калькулятор ---------- */
  // ставки ₽/м² — заглушки, клиент заменит своими
  const RATES = {
    flat: { support: 70, general: 140, repair: 180, move: 120 },
    house: { support: 80, general: 160, repair: 200, move: 135 },
    office: { support: 55, general: 110, repair: 160, move: 95 },
  };
  const SPEED = { support: 30, general: 14, repair: 10, move: 18 }; // м² в час на бригаду
  const NAMES = { flat: 'Квартира', house: 'Дом', office: 'Офис', support: 'Поддерживающая', general: 'Генеральная', repair: 'После ремонта', move: 'Перед заселением' };
  const SERVICE = { support: 'Поддерживающая уборка', general: 'Генеральная уборка', repair: 'Уборка после ремонта', move: 'Уборка перед заселением' };
  const MIN = 3500;
  const calc = $('#calcForm'), area = $('#area'), areaOut = $('#areaOut'), priceEl = $('#price'), linesEl = $('#calcLines'), hoursEl = $('#hours');
  let shown = 0, target = 0, anim;
  function compute() {
    const place = calc.place.value, kind = calc.kind.value, a = +area.value;
    const base = Math.max(MIN, RATES[place][kind] * a);
    const extras = $$('.extras input:checked').map(i => ({ n: i.dataset.name, v: +i.value }));
    const total = base + extras.reduce((s, x) => s + x.v, 0);
    return { place, kind, a, base, extras, total, hours: Math.max(2, Math.round(a / SPEED[kind] + extras.length * .5)) };
  }
  function render() {
    const c = compute();
    areaOut.textContent = c.a;
    area.style.setProperty('--fill', ((c.a - area.min) / (area.max - area.min) * 100) + '%');
    linesEl.innerHTML = `<li>${NAMES[c.place]}, ${NAMES[c.kind].toLowerCase()}, ${c.a} м²<b>${fmt(c.base)} ₽</b></li>` +
      c.extras.map(x => `<li>${x.n}<b>+${fmt(x.v)} ₽</b></li>`).join('');
    hoursEl.textContent = c.hours;
    if (c.total !== target) {
      target = c.total; const from = shown, t0 = performance.now();
      priceEl.parentElement.classList.remove('bump'); void priceEl.offsetWidth; priceEl.parentElement.classList.add('bump');
      cancelAnimationFrame(anim);
      const run = t => { const k = reduce ? 1 : Math.min((t - t0) / 600, 1); shown = from + (target - from) * (1 - Math.pow(1 - k, 3)); priceEl.textContent = fmt(shown); if (k < 1) anim = requestAnimationFrame(run); };
      anim = requestAnimationFrame(run);
    }
  }
  const dockCalc = $('.dock-calc');
  const touch = () => { render(); dockCalc.textContent = fmt(compute().total) + ' ₽'; dockCalc.classList.add('has'); };
  calc.addEventListener('input', touch); calc.addEventListener('change', touch);
  render();
  $('#calcOrder').addEventListener('click', () => {
    const c = compute();
    const txt = `Расчёт: ${NAMES[c.place].toLowerCase()}, ${c.a} м², ${NAMES[c.kind].toLowerCase()}` + (c.extras.length ? ' + ' + c.extras.map(x => x.n.toLowerCase()).join(', ') : '') + ` — около ${fmt(c.total)} ₽`;
    pick(c.place === 'office' && c.kind === 'support' ? 'Уборка офиса' : SERVICE[c.kind], txt);
  });

  /* ---------- форма заявки ---------- */
  const phone = $('input[name=phone]', form);
  phone.addEventListener('input', () => {
    let d = phone.value.replace(/\D/g, '');
    if (!d) { phone.value = ''; return; }
    if (d[0] === '8') d = '7' + d.slice(1); if (d[0] !== '7') d = '7' + d; d = d.slice(0, 11);
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    phone.value = '+7' + (p[0] ? ` (${p[0]}` : '') + (p[0].length === 3 ? ')' : '') + (p[1] ? ` ${p[1]}` : '') + (p[2] ? `-${p[2]}` : '') + (p[3] ? `-${p[3]}` : '');
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('input[name=name]', form), okName = name.value.trim().length > 1, okPhone = phone.value.replace(/\D/g, '').length === 11;
    name.parentElement.classList.toggle('err', !okName); phone.parentElement.classList.toggle('err', !okPhone);
    if (!okName || !okPhone) { (okName ? phone : name).focus(); say('Проверьте <b>имя и телефон</b>'); return; }
    // TODO: подключить отправку (Telegram-бот / почта / CRM). Сейчас — демо без отправки.
    form.classList.add('sent'); confetti();
  });
  $$('.fld input', form).forEach(i => i.addEventListener('input', () => i.parentElement.classList.remove('err')));
  $('#lfAgain').addEventListener('click', () => { form.reset(); lfCalc.hidden = true; form.classList.remove('sent'); });
  function confetti() {
    if (reduce) return;
    const cols = ['#d2a75a', '#e8c98a', '#1f5fe0', '#3b82f6', '#0b2350'];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement('i'); c.className = 'confetti';
      c.style.cssText = `left:50%;top:32%;background:${cols[i % cols.length]}`;
      form.appendChild(c);
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 200;
      c.animate([
        { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v * .7 + 160}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ], { duration: 1200 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => c.remove();
    }
  }

  onScroll();
})();
