// 화면 동작: 갤러리 렌더·필터·검색, 라이트박스, 나타나기, 목차 표시.
'use strict';

const ITEMS = window.AGENT_NOTE_IMAGES || [];
const grid = document.getElementById('gallery-grid');
const countEl = document.getElementById('count');
const emptyEl = document.getElementById('empty');
const qInput = document.getElementById('q');
const chips = [...document.querySelectorAll('.chip')];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ── 갤러리 ─────────────────────────────────────────────────────────── */
const chapterName = {
  intro: '병렬 실행', herdr: 'herdr·pane', remote: '기기·데몬', delegate: '위임',
  verify: '검증', review: '리뷰', security: '보안', rust: 'Rust', live: '라이브', misc: '기타'
};

const pad = n => String(n).padStart(3, '0');
let shown = [];

function render() {
  const frag = document.createDocumentFragment();
  shown.forEach(item => {
    const fig = document.createElement('figure');
    fig.className = 'card';
    fig.innerHTML = `<button type="button" data-i="${item.i}" aria-label="${escapeAttr(item.cap)} — 크게 보기">
      <img src="./assets/thumb/${pad(item.i)}.webp" alt="" loading="lazy" decoding="async" width="480" height="300">
      <span class="cap"><b>${pad(item.i)}</b>${escapeHtml(item.cap)}</span>
    </button>`;
    frag.appendChild(fig);
  });
  grid.replaceChildren(frag);
  emptyEl.hidden = shown.length > 0;
  const total = ITEMS.length;
  countEl.textContent = shown.length === total
    ? `${total}장`
    : `${total}장 중 ${shown.length}장`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const escapeAttr = escapeHtml;

let activeFilter = 'all';
let query = '';

function apply() {
  const q = query.trim().toLowerCase();
  shown = ITEMS.filter(it => (activeFilter === 'all' || it.ch === activeFilter) &&
    (!q || it.cap.toLowerCase().includes(q) || (it.kw || '').toLowerCase().includes(q) ||
      chapterName[it.ch].toLowerCase().includes(q)));
  render();
  const counter = chips[0].querySelector('span');
  if (counter) counter.textContent = activeFilter === 'all' && !q ? ITEMS.length : shown.length;
}

chips.forEach(chip => chip.addEventListener('click', () => {
  activeFilter = chip.dataset.filter;
  chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
  apply();
}));

let t;
qInput.addEventListener('input', () => {
  clearTimeout(t);
  t = setTimeout(() => { query = qInput.value; apply(); }, 120);
});

/* ── 라이트박스 ─────────────────────────────────────────────────────── */
const lb = document.getElementById('lightbox');
const lbImg = document.getElementById('lb-img');
const lbCap = document.getElementById('lb-cap');
const lbIdx = document.getElementById('lb-idx');
let lbPos = -1;
let lastFocus = null;

function openAt(pos) {
  if (!shown.length) return;
  lbPos = (pos + shown.length) % shown.length;
  const item = shown[lbPos];
  lbImg.src = `./assets/full/${pad(item.i)}.webp`;
  lbImg.alt = item.cap;
  lbCap.textContent = item.cap;
  lbIdx.textContent = `${pad(item.i)} · ${lbPos + 1}/${shown.length}`;
  if (lb.hidden) {
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  lb.querySelector('.lb-close').focus();
}

function closeLb() {
  if (lb.hidden) return;
  lb.hidden = true;
  document.body.style.overflow = '';
  lbImg.removeAttribute('src');
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

grid.addEventListener('click', e => {
  const btn = e.target.closest('button[data-i]');
  if (!btn) return;
  const i = Number(btn.dataset.i);
  openAt(shown.findIndex(s => s.i === i));
});
lb.querySelector('.lb-close').addEventListener('click', closeLb);
lb.querySelector('.lb-prev').addEventListener('click', () => openAt(lbPos - 1));
lb.querySelector('.lb-next').addEventListener('click', () => openAt(lbPos + 1));
lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
document.addEventListener('keydown', e => {
  if (lb.hidden) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft') openAt(lbPos - 1);
  if (e.key === 'ArrowRight') openAt(lbPos + 1);
});

/* ── 나타나기 ───────────────────────────────────────────────────────── */
if (!reduced.matches && 'IntersectionObserver' in window) {
  const targets = document.querySelectorAll('.section-head, .shot, .prose, .stats');
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('reveal', 'on');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  targets.forEach(el => {
    el.classList.add('reveal');
    io.observe(el);
  });
}

/* ── 목차 현재 위치 ─────────────────────────────────────────────────── */
const links = [...document.querySelectorAll('nav a')];
const sections = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(a => a.removeAttribute('aria-current'));
      const link = links.find(a => a.getAttribute('href') === `#${entry.target.id}`);
      if (link) link.setAttribute('aria-current', 'true');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => spy.observe(s));
}

apply();
