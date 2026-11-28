// Интерфейс MALUS: прокрутка → номер раздела для сцены, карусель витрины, корзина, появление блоков.
import { PRODUCTS, TRADE } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rub = (n) => Math.round(n).toLocaleString('ru-RU').replace(/ | /g, ' ');
const qs = new URLSearchParams(location.search);
const N = PRODUCTS.length;

/* ---------- сцена ---------- */
let scene = null;
try {
  if (qs.has('nogl')) throw new Error('nogl');
  const { createScene } = await import('./scene.js');
  scene = createScene($('#gl'), PRODUCTS, $$('#labels .lb'));
  scene.S.snap = qs.has('snap');
  if (qs.has('debug')) window.__malus = scene;
} catch (e) {
  html.classList.add('nogl');
  if (!qs.has('nogl')) console.warn('MALUS: 3D-сцена недоступна', e);
}
const S = scene ? scene.S : {};

/* ---------- прокрутка ---------- */
const secs = $$('[data-stage]');
const anat = $('#anatomy'), steps = $$('#steps li'), anatBar = $('#anatBar');
const rvs = $$('.rv'), prog = $('#prog'), navLinks = $$('.links a');
let navOn = -1;
let geo = [], vh = innerHeight, tick = false, stepOn = -1;
const STEPS = [0.05, 0.12, 0.44, 0.68, 0.76];   // те же отрезки, что у подписей в scene.js

function measure() {
  vh = innerHeight;
  geo = secs.map((el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; });
}
function onScroll() {
  tick = false;
  const y = scrollY;
  let st = geo.length - 1;
  for (let i = 0; i < geo.length; i++) {
    const hold = geo[i].top + geo[i].h - vh, nx = geo[i + 1];
    if (y <= hold || !nx) { st = i; break; }
    if (y < nx.top) { st = i + (y - hold) / (nx.top - hold); break; }
  }
  S.stage = st;
  const a = clamp((y - geo[1].top) / (geo[1].h - vh));
  S.anat = a;
  anatBar.style.scale = `1 ${a.toFixed(3)}`;
  const on = STEPS.filter((x) => a >= x).length - 1;
  if (on !== stepOn) { stepOn = on; steps.forEach((li, i) => { li.classList.toggle('on', i <= on); li.classList.toggle('cur', i === on); }); }
  prog.style.scale = `${clamp(y / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4)} 1`;
  const cur = Math.round(st);
  if (cur !== navOn) { navOn = cur; navLinks.forEach((a, i) => a.classList.toggle('on', i + 1 === cur)); }
  for (let i = rvs.length - 1; i >= 0; i--) {
    if (rvs[i].getBoundingClientRect().top < vh * 0.9) { rvs[i].classList.add('on'); rvs.splice(i, 1); }
  }
}
const req = () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', req, { passive: true });
addEventListener('resize', () => { measure(); req(); });
addEventListener('load', () => { measure(); req(); });
$$('.hero .rv').forEach((el) => { el.classList.add('on'); rvs.splice(rvs.indexOf(el), 1); });
// задержка появления — по порядку среди соседей
$$('.rv').forEach((el) => el.style.setProperty('--d', [...el.parentElement.children].filter((c) => c.classList.contains('rv')).indexOf(el)));

addEventListener('pointermove', (e) => { S.px = (e.clientX / innerWidth) * 2 - 1; S.py = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

/* ---------- витрина ---------- */
const ghost = $('#ghost'), info = $('#info'), buy = $('.buy'), tabs = $('#tabs'), sw = $('#sw');
const finIdx = PRODUCTS.map(() => 0), varIdx = PRODUCTS.map(() => 0);
const priceOf = (i) => PRODUCTS[i].price + (PRODUCTS[i].vars[varIdx[i]]?.d || 0);
let sel = 0, selT = 0, swapT = 0, shown = 0;

PRODUCTS.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = p.ghost; b.setAttribute('role', 'tab');
  b.onclick = () => jump(i);
  tabs.append(b);
});

function countTo(el, to, from, fmt, ms = 700) {
  const t0 = performance.now();
  const step = (now) => {
    const k = clamp((now - t0) / ms), e = 1 - Math.pow(1 - k, 4);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) el._raf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(el._raf); el._raf = requestAnimationFrame(step);
}
function paintFinish() {
  const p = PRODUCTS[sel];
  $$('button', sw).forEach((b, j) => b.classList.toggle('on', j === finIdx[sel]));
  $('#fin').textContent = p.finishes[finIdx[sel]].n;
}
function fill() {
  const p = PRODUCTS[sel], own = sel;   // кнопки цвета помнят свой товар: во время смены слайда старые не срабатывают
  ghost.firstElementChild.textContent = p.ghost;
  $('#pIdx').textContent = String(sel + 1).padStart(2, '0');
  $('#pName').textContent = p.name;
  $('#pTag').textContent = p.tag;
  sw.textContent = '';
  p.finishes.forEach((f, j) => {
    const b = document.createElement('button');
    b.type = 'button'; b.style.setProperty('--c', f.c); b.title = f.n; b.setAttribute('aria-label', f.n);
    b.onclick = () => { if (own !== sel) return; finIdx[own] = j; scene?.setColor(own, f); paintFinish(); };
    sw.append(b);
  });
  paintFinish();
  const specs = $('#specs'); specs.textContent = '';
  p.specs.forEach(([val, label]) => {
    const li = document.createElement('li'); li.innerHTML = '<b></b><span></span>';
    li.firstChild.textContent = val; li.lastChild.textContent = label; specs.append(li);
  });
  const vars = $('#vars'); vars.textContent = '';
  p.vars.forEach((v, j) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = v.n; b.classList.toggle('on', j === varIdx[own]);
    b.onclick = () => { if (own !== sel) return; varIdx[own] = j; $$('button', vars).forEach((x, k) => x.classList.toggle('on', k === j)); setPrice(); };
    vars.append(b);
  });
  setPrice();
  $$('button', tabs).forEach((b, i) => b.classList.toggle('on', i === sel));
  html.style.setProperty('--acc', p.glow);
}
function setPrice() {
  const v = priceOf(sel);
  if (shown) countTo($('#price'), v, shown, rub); else $('#price').textContent = rub(v);
  shown = v;
}
function go(d) {
  if (!d) return;
  selT += d; sel = ((selT % N) + N) % N;
  S.sel = selT; S.yaw = 0; S.pitch = 0;
  for (const el of [ghost, info, buy]) el.classList.add('out');
  clearTimeout(swapT);
  swapT = setTimeout(() => { fill(); for (const el of [ghost, info, buy]) el.classList.remove('out'); }, 190);
}
function jump(i) { let d = i - sel; if (d > N / 2) d -= N; if (d < -N / 2) d += N; go(d); }
$('#prev').onclick = () => go(-1);
$('#next').onclick = () => go(1);
addEventListener('keydown', (e) => {
  if (Math.abs((S.stage ?? 0) - 2) > 0.4) return;
  if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
});
fill();

// потянуть — повернуть устройство
const stage = $('#stage');
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, yaw: S.yaw || 0, pitch: S.pitch || 0 };
  stage.setPointerCapture(e.pointerId); stage.classList.add('drag', 'used');
});
stage.addEventListener('pointermove', (e) => {
  if (!drag) return;
  S.yaw = drag.yaw + (e.clientX - drag.x) * 0.011;
  S.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.006, -0.55, 0.55);
});
const drop = () => { drag = null; stage.classList.remove('drag'); };
stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);

/* ---------- корзина и уведомления ---------- */
const toast = $('#toast'), cart = $('#cart'), cartN = $('#cartN'), drawer = $('#drawer'), bagList = $('#bagList'), bagSum = $('#bagSum');
const bag = [];
let toastT = 0;
function say(text) {
  toast.textContent = text; toast.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2600);
}
function drawBag() {
  const n = bag.reduce((a, it) => a + it.q, 0), sum = bag.reduce((a, it) => a + it.q * it.price, 0);
  cartN.textContent = n; cart.classList.toggle('has', n > 0); drawer.classList.toggle('empty', !n);
  bagList.textContent = '';
  bag.forEach((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<i></i><div><b></b><span></span></div><em></em><button type="button" aria-label="Убрать"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    li.querySelector('i').style.setProperty('--c', it.c);
    li.querySelector('b').textContent = it.name + (it.q > 1 ? ` × ${it.q}` : '');
    li.querySelector('span').textContent = it.meta;
    li.querySelector('em').textContent = rub(it.price * it.q) + ' ₽';
    li.querySelector('button').onclick = () => { bag.splice(i, 1); drawBag(); };
    bagList.append(li);
  });
  bagSum.textContent = rub(sum) + ' ₽';
}
const openBag = (on) => { drawer.classList.toggle('on', on); html.classList.toggle('lock', on); };
$('#add').onclick = () => {
  const p = PRODUCTS[sel], f = p.finishes[finIdx[sel]], v = p.vars[varIdx[sel]];
  const key = [p.id, finIdx[sel], varIdx[sel]].join('|'), it = bag.find((b) => b.key === key);
  if (it) it.q++; else bag.push({ key, name: p.name, meta: [f.n, v && v.n].filter(Boolean).join(' · '), c: f.c, price: priceOf(sel), q: 1 });
  drawBag();
  cart.classList.remove('pop'); void cart.offsetWidth; cart.classList.add('pop');
  say(`${p.name} · ${f.n} — в корзине`);
};
cart.onclick = () => openBag(true);
$$('[data-close]', drawer).forEach((b) => { b.onclick = () => openBag(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') openBag(false); });
$('#checkout').onclick = () => say('Это концепт для портфолио — оплаты нет');
$('#order').onclick = () => say('Это концепт для портфолио — заказ не оформляется');
drawBag();

/* ---------- trade-in ---------- */
const chips = $('#chips'), est = $('#est'), meter = $('#meter');
let estNow = 0;
const maxV = Math.max(...TRADE.map((t) => t.v));
TRADE.forEach((t, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = t.n;
  b.onclick = () => {
    $$('button', chips).forEach((c) => c.classList.toggle('on', c === b));
    countTo(est, t.v, estNow, (n) => rub(n) + ' ₽', 800); estNow = t.v;
    meter.style.scale = `${(t.v / maxV).toFixed(3)} 1`;
  };
  chips.append(b);
  if (i === 2) queueMicrotask(() => b.click());
});

// пятно света на карточках
$$('.card').forEach((c) => c.addEventListener('pointermove', (e) => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
}));

/* ---------- загрузка ---------- */
const preN = $('#preN');
measure(); onScroll();
const fonts = document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1800))]) : Promise.resolve();
// счётчик идёт за загрузкой модели первого экрана, но не быстрее секунды
const t0 = performance.now(), DUR = qs.has('snap') ? 0 : 1000;
let got = scene ? 0 : 1, shownK = 0;
scene?.progress((k) => { got = Math.max(got, k * 0.98); });
const model = scene ? Promise.race([scene.first.catch(() => {}), new Promise((r) => setTimeout(r, 15000))]).then(() => { got = 1; }) : Promise.resolve();
(function load(now) {
  const k = Math.min(got, DUR ? clamp((now - t0) / DUR) : 1);
  shownK = Math.max(shownK, k); preN.textContent = Math.round(shownK * 100);
  if (shownK < 1) return requestAnimationFrame(load);
  Promise.all([fonts, model]).then(() => { measure(); onScroll(); html.classList.add('go'); scene?.start(); });
})(t0);
