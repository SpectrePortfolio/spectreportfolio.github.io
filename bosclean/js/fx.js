/* БОСклининг — вау-анимации на Motion (motion.dev) + плавная прокрутка Lenis.
   Правило скорости: всё, что привязано к прокрутке, анимирует только transform и opacity
   через scroll(animate(...)) — Motion отдаёт такие анимации видеокарте (ScrollTimeline),
   главный поток браузера в них не участвует. */
(() => {
  const M = window.Motion;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const go = () => dispatchEvent(new Event('bs:go'));
  if (!M || reduce) { go(); return; }
  const { animate, scroll, inView, stagger } = M;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ease = [0.22, 1, 0.36, 1];
  const lin = { ease: 'linear' };
  root.classList.add('fx');

  /* ---------- плавная прокрутка (только мышь/тачпад; на телефоне — родная) ---------- */
  let lenis = null;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (fine && window.Lenis) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, autoRaf: true });
    window.lenis = lenis;
    lenis.stop();
    // якоря сами: встроенная обработка Lenis срабатывала вдобавок к переходу к форме и перебивала его
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.hasAttribute('data-service') || e.defaultPrevented) return;
      const el = a.getAttribute('href').length > 1 && document.querySelector(a.getAttribute('href'));
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { offset: -84, duration: 1.3 });
    });
  }

  /* ---------- разбивка текста ---------- */
  const splitInto = (el, cls, wrapCls) => {
    const out = [];
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = wrapCls;
          const i = document.createElement('span'); i.className = cls; i.textContent = part;
          w.append(i); frag.append(w); out.push(i);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
    walk(el);
    return out;
  };

  /* ---------- заголовок героя: буквы ---------- */
  const chars = [];
  $$('.h1 .line > span').forEach(line => {
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'w';
          [...part].forEach(c => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; w.append(s); chars.push(s); });
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains('shine')) walk(n);
      else if (n.nodeType === 1) chars.push(n);
    });
    walk(line);
  });
  chars.forEach(c => { c.style.display = 'inline-block'; c.style.transform = 'translateY(115%) rotate(8deg)'; });
  const heroBits = $$('.hero .eyebrow, .hero .lead, .hero-cta, .chips, .hero-card');
  heroBits.forEach(el => { el.classList.remove('reveal'); el.style.opacity = 0; });

  /* ---------- занавес-жалюзи ---------- */
  const curtain = $('.curtain'), blinds = $$('.blinds i', curtain), logo = $('.curtain-logo', curtain);
  scrollTo(0, 0);
  const intro = async () => {
    await animate(logo, { opacity: [0, 1], transform: ['scale(.85)', 'scale(1)'], filter: ['blur(10px)', 'blur(0px)'] }, { duration: 0.6, ease }).finished;
    animate($('.logo-mark', logo), { transform: ['rotate(0deg)', 'rotate(180deg)'] }, { duration: 0.9, ease });
    await new Promise(r => setTimeout(r, 380));
    animate(logo, { opacity: 0, transform: 'translateY(-20px)' }, { duration: 0.35 });
    await animate(blinds, { transform: ['scaleY(1)', 'scaleY(0)'] }, { duration: 0.8, delay: stagger(0.06, { from: 'center' }), ease: [0.76, 0, 0.24, 1] }).finished;
    curtain.remove();
  };
  const heroIn = () => {
    animate(chars, { transform: ['translateY(115%) rotate(8deg)', 'translateY(0%) rotate(0deg)'] },
      { type: 'spring', stiffness: 260, damping: 22, delay: stagger(0.022) })
      .finished.then(() => chars.forEach(c => { c.style.willChange = 'auto'; }));
    animate(heroBits, { opacity: [0, 1], transform: ['translateY(30px)', 'translateY(0px)'] }, { duration: 0.9, ease, delay: stagger(0.09, { startDelay: 0.25 }) });
    if (lenis) lenis.start();
    go();
  };
  setTimeout(heroIn, 1250);
  intro();

  /* ---------- курсор-пузырь: одна пружина, цикл живёт только пока пузырь движется ---------- */
  if (fine) {
    root.classList.add('has-cursor');
    const cur = $('.cursor');
    let tx = -100, ty = -100, x = -100, y = -100, vx = 0, vy = 0, running = false, last = 0;
    const step = now => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
      const k = 520, d = 34;                         // жёсткость и затухание пружины
      vx += ((tx - x) * k - vx * d) * dt; vy += ((ty - y) * k - vy * d) * dt;
      x += vx * dt; y += vy * dt;
      cur.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) > 0.3) requestAnimationFrame(step); else running = false;
    };
    let lastTarget = null;
    addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
      const t = e.target;
      if (t === lastTarget) return;
      lastTarget = t;
      cur.classList.toggle('big', !!t.closest('a, button, label, summary, .ba, input[type=range]'));
      cur.classList.toggle('dark', !!t.closest('.hgal, .contact-sec, .dir-big, .stats, .marquee, .foot, .zoom, .sc3'));
      cur.classList.toggle('hide', !!t.closest('input:not([type=range]), textarea, select, #glass canvas'));
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.add('hide'));
    document.addEventListener('pointerenter', () => cur.classList.remove('hide'));
  }

  /* ---------- первый экран ---------- */
  const hero = $('#hero');
  const chips = $$('.chip-photo');
  chips.forEach((c, i) => animate(c, { opacity: [0, 1], transform: ['scale(.6)', 'scale(1)'] }, { type: 'spring', stiffness: 200, damping: 16, delay: 1.9 + i * 0.15 }));
  // уходя вверх, текст и фото разъезжаются с разной скоростью (на видеокарте)
  const heroOff = { target: hero, offset: ['start start', 'end start'] };
  scroll(animate('.hero-text', { transform: ['translateY(0px)', 'translateY(140px)'], opacity: [1, 0.15] }, lin), heroOff);
  // стекло и фото за курсором — пружина Motion, только пока мышь над первым экраном
  if (fine) {
    const glass = $('#glass');
    const sp = { type: 'spring', stiffness: 120, damping: 18 };
    hero.addEventListener('pointermove', e => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      // над самим стеклом наклон снимаем: иначе след «протирания» ложится мимо курсора
      const over = !!e.target.closest('#glass');
      animate(glass, { rotateY: over ? 0 : x * 9, rotateX: over ? 0 : -y * 7 }, sp);
      chips.forEach(c => { const d = +c.dataset.depth; animate(c, { x: x * d, y: y * d }, sp); });
    });
    hero.addEventListener('pointerleave', () => animate(glass, { rotateY: 0, rotateX: 0 }, sp));
  }
  // бесконечные анимации первого экрана на паузе, когда его не видно
  new IntersectionObserver(([e]) => root.classList.toggle('hero-off', !e.isIntersecting)).observe(hero);
  const pauseOff = el => el && new IntersectionObserver(([e]) => el.classList.toggle('off', !e.isIntersecting)).observe(el);
  pauseOff($('.marquee')); pauseOff($('#ba'));

  /* ---------- проявление фото шторкой ---------- */
  $$('.mask').forEach(m => {
    inView(m.parentElement, () => {   // за родителем: полностью срезанный clip-path не даёт сработать наблюдателю
      m.classList.add('shown');
      const img = $('img', m);
      if (img && !img.hasAttribute('data-parallax')) animate(img, { transform: ['scale(1.35)', 'scale(1)'] }, { duration: 1.6, ease });
    }, { amount: 0.25 });
  });
  $$('[data-parallax]').forEach(img => scroll(animate(img, { transform: ['translateY(-7%)', 'translateY(7%)'] }, lin), { target: img.parentElement, offset: ['start end', 'end start'] }));

  /* ---------- масштаб: фото раскрывается на весь экран ---------- */
  const zoom = $('.zoom');
  if (zoom) {
    const zr = { target: zoom, offset: ['start start', 'end end'] };
    scroll(animate($('.zoom-frame', zoom), { transform: ['scale(.5)', 'scale(1)', 'scale(1)'] }, { ease: [0.33, 1, 0.68, 1], times: [0, 0.6, 1] }), zr);
    scroll(animate($('.zoom-frame img', zoom), { transform: ['scale(1.3)', 'scale(1)', 'scale(1)'] }, { times: [0, 0.6, 1], ease: 'linear' }), zr);
    scroll(animate($('.zoom-shade', zoom), { opacity: [0, 0, 1, 1] }, { times: [0, 0.35, 0.65, 1], ease: 'linear' }), zr);
    scroll(animate($('.zoom-text', zoom), { opacity: [0, 0, 1, 1], transform: ['translateY(60px)', 'translateY(60px)', 'translateY(0px)', 'translateY(-30px)'] },
      { times: [0, 0.38, 0.68, 1], ease: 'linear' }), zr);
  }

  /* ---------- горизонтальная галерея ---------- */
  const hg = $('.hgal');
  if (hg) {
    const track = $('.hgal-track', hg), cur = $('.hgal-cur', hg), cards = $$('.hcard', hg);
    const hr = { target: hg, offset: ['start start', 'end end'] };
    let stop = null, shown = '';
    const bind = () => {
      if (stop) stop();
      const maxX = Math.max(0, track.scrollWidth - innerWidth);
      stop = scroll(animate(track, { transform: ['translateX(0px)', `translateX(${-maxX}px)`] }, lin), hr);
    };
    bind();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(bind, 150); });
    addEventListener('load', bind);
    scroll(animate($('.hgal-bar i', hg), { transform: ['scaleX(0)', 'scaleX(1)'] }, lin), hr);
    scroll(p => {
      const n = String(Math.min(cards.length, Math.floor(p * cards.length) + 1)).padStart(2, '0');
      if (n !== shown) { shown = n; cur.textContent = n; animate(cur, { transform: ['translateY(40%)', 'translateY(0%)'], opacity: [0, 1] }, { duration: 0.35, ease }); }
    }, hr);
    inView(hg, () => { animate(cards, { opacity: [0, 1], transform: ['translateY(80px) rotate(4deg)', 'translateY(0px) rotate(0deg)'] }, { type: 'spring', stiffness: 140, damping: 18, delay: stagger(0.07) }); }, { amount: 0.05 });
  }

  /* ---------- манифест: слова загораются по прокрутке ---------- */
  const mt = $('.manifest-text');
  if (mt) {
    const words = splitInto(mt, 'mw', 'mww');
    let lit = 0;
    scroll(p => {
      const n = Math.min(words.length, Math.round(p * words.length * 1.1));
      if (n === lit) return;
      const [a, b] = n > lit ? [lit, n] : [n, lit];
      for (let i = a; i < b; i++) words[i].classList.toggle('lit', n > lit);
      lit = n;
    }, { target: mt, offset: ['start 0.85', 'end 0.45'] });
  }

  /* ---------- заголовки разделов: слова выезжают из-под маски ---------- */
  $$('.sec-head .h2, .hgal .h2, .contact-sec .h2').forEach(h => {
    h.classList.remove('reveal'); h.classList.add('split');
    const ws = splitInto(h, 'wi', 'wm');
    inView(h, () => { animate(ws, { transform: ['translateY(110%)', 'translateY(0%)'] }, { duration: 0.9, ease, delay: stagger(0.06) }); }, { amount: 0.6 });
  });

  /* ---------- «перемешанные» подписи разделов ---------- */
  const abc = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ0123456789—';
  $$('.kicker').forEach(k => {
    const text = k.textContent;
    inView(k, () => {
      // ширину фиксируем на время перебора: случайные буквы другой ширины качали строку (особенно по центру)
      k.style.width = k.getBoundingClientRect().width + 'px'; k.style.whiteSpace = 'nowrap';
      let f = 0; const total = 22;
      const tick = () => {
        f++;
        k.textContent = [...text].map((c, i) => (c === ' ' || i < (f / total) * text.length) ? c : abc[(Math.random() * abc.length) | 0]).join('');
        if (f < total) requestAnimationFrame(tick); else { k.textContent = text; k.style.width = ''; }
      };
      tick();
    }, { amount: 1 });
  });

  /* ---------- карточки преимуществ ---------- */
  const why = $$('.why-card');
  why.forEach(c => { c.classList.remove('reveal'); c.style.opacity = 0; });
  inView('.why-grid', () => {
    animate(why, { opacity: [0, 1], transform: ['perspective(800px) translateY(60px) rotateX(25deg)', 'perspective(800px) translateY(0px) rotateX(0deg)'] },
      { type: 'spring', stiffness: 150, damping: 17, delay: stagger(0.1) }).finished.then(() => why.forEach(c => { if (!c.matches(':hover')) c.style.transform = ''; }));
    animate($$('.why-ic'), { transform: ['scale(0) rotate(-90deg)', 'scale(1) rotate(0deg)'] }, { type: 'spring', stiffness: 260, damping: 14, delay: stagger(0.1, { startDelay: 0.25 }) });
  }, { amount: 0.3 });

  /* ---------- шаги: стопка карточек ---------- */
  // Все карточки привязаны к прокрутке одного контейнера ('start start' → 'end end') — так Motion
  // отдаёт их видеокарте. Отрезок, на котором карточка уменьшается, считаем в пикселях и переводим в доли.
  const stackEl = $('.stack'), sc = $$('.scard');
  let stackStops = [];
  const bindStack = () => {
    stackStops.forEach(f => f()); stackStops = [];
    if (!stackEl) return;
    const vh = innerHeight;
    const absTop = el => { let t = 0; for (let n = el; n; n = n.offsetParent) t += n.offsetTop; return t; };
    const sTop = absTop(stackEl), r0 = sTop, r1 = sTop + stackEl.offsetHeight - vh;
    const span = Math.max(1, r1 - r0);
    // натуральное (не прилипшее) положение карточки: контейнер + сумма высот и отступов предыдущих
    const gap = parseFloat(getComputedStyle(stackEl).rowGap) || 0;
    let acc = sTop;
    const nat = sc.map(c => { const t = acc; acc += c.offsetHeight + gap; return t; });
    const stickTop = c => parseFloat(getComputedStyle(c).top) || 0;
    const cl = v => Math.min(1, Math.max(0, v));
    sc.forEach((c, i) => {
      const next = sc[i + 1];
      if (!next) return;
      let t0 = cl((nat[i + 1] - vh - r0) / span), t1 = cl((nat[i + 1] - stickTop(next) - r0) / span);
      if (t1 <= t0) t1 = Math.min(1, t0 + 0.001);
      const s = `scale(${(0.86 + i * 0.03).toFixed(2)})`;
      const o = { times: [0, t0, t1, 1], ease: 'linear' }, tg = { target: stackEl, offset: ['start start', 'end end'] };
      stackStops.push(scroll(animate(c, { transform: ['scale(1)', 'scale(1)', s, s] }, o), tg));
      stackStops.push(scroll(animate($('.scard-dim', c), { opacity: [0, 0, 0.45, 0.45] }, o), tg));
    });
  };
  bindStack();
  addEventListener('load', bindStack);
  let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(bindStack, 200); });
  sc.forEach(c => inView(c, () => {
    animate($('.scard-n', c), { transform: ['translateY(40px)', 'translateY(0px)'], opacity: [0, 1] }, { duration: 0.8, ease });
    animate($('.scard-img img', c), { transform: ['scale(1.3)', 'scale(1)'] }, { duration: 1.4, ease });
  }, { amount: 0.4 }));

  /* ---------- подвал: слово поднимается по буквам ---------- */
  const fm = $('.foot-mark');
  if (fm) {
    const t = fm.textContent; fm.textContent = '';
    const ls = [...t].map(c => { const s = document.createElement('span'); s.className = 'fl'; s.textContent = c; fm.append(s); return s; });
    inView(fm, () => { animate(ls, { transform: ['translateY(105%)', 'translateY(0%)'] }, { type: 'spring', stiffness: 180, damping: 20, delay: stagger(0.04) }); }, { amount: 0.5 });
  }

  /* ---------- услуги: смена вкладки ---------- */
  $$('.tab').forEach(t => t.addEventListener('click', () => {
    const img = $(`.panel[data-panel="${t.dataset.tab}"] .panel-ph img`);
    if (img) animate(img, { transform: ['scale(1.25)', 'scale(1)'], filter: ['blur(8px)', 'blur(0px)'] }, { duration: 0.9, ease });
  }));

  /* ---------- до/после: смена примера ---------- */
  const ba = $('#ba');
  $$('.ba-switch button').forEach(b => b.addEventListener('click', () => {
    const src = `img/ba-${b.dataset.ba}.webp`;
    ba.classList.add('swap');
    setTimeout(() => { $$('.ba-layer img', ba).forEach(i => { i.src = src; }); ba.classList.remove('swap'); }, 300);
  }));


  /* ---------- рябь по клику ---------- */
  document.addEventListener('pointerdown', e => {
    const host = e.target.closest('.btn, .svc, .hcard, .seg span, .tab, .msg');
    if (!host) return;
    const r = host.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span'); s.className = 'ripple';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.style.overflow = 'hidden';
    host.append(s);
    animate(s, { transform: ['scale(0)', 'scale(1)'], opacity: [1, 0] }, { duration: 0.7, ease: 'easeOut' }).finished.then(() => s.remove());
  });

  // после загрузки шрифтов и картинок высоты меняются — пересчитать точки прокрутки
  addEventListener('load', () => { if (lenis) lenis.resize(); if (window.__remeasure) window.__remeasure(); });
})();
