/*
 * Estrutura comum de todas as páginas: barra superior, menu lateral, tema claro/escuro,
 * progresso (localStorage), busca, rodapé da lição com pré-requisitos/próximos passos,
 * exemplos resolvidos passo a passo e registro do service worker (só em http/https).
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};
const html = document.documentElement;
const ROOT = html.dataset.root || '';
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
LD.util = { $, $$, esc, norm, ROOT };

// ------------------------------------------------------------------ armazenamento
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* modo privado/arquivo */ } }
};
LD.store = store;

// ------------------------------------------------------------------ progresso
const PKEY = 'ldaoc-progress-v1';
const progress = {
  all() { return store.get(PKEY, { lessons: {} }); },
  lesson(id) { return this.all().lessons[id] || {}; },
  update(id, fn) { const p = this.all(); p.lessons[id] = p.lessons[id] || {}; fn(p.lessons[id]); store.set(PKEY, p); document.dispatchEvent(new CustomEvent('ldaoc-progress')); },
  visit(id) { this.update(id, l => { l.seen = l.seen || Date.now(); l.last = Date.now(); }); },
  setDone(id, v) { this.update(id, l => { l.done = !!v; }); },
  quiz(id, ok) { this.update(id, l => { l.total = (l.total || 0) + 1; if (ok) l.right = (l.right || 0) + 1; }); },
  reset() { store.set(PKEY, { lessons: {} }); document.dispatchEvent(new CustomEvent('ldaoc-progress')); }
};
LD.progress = progress;

// ------------------------------------------------------------------ tema
const TKEY = 'ldaoc-theme';
function applyTheme(t) { if (t === 'light' || t === 'dark') html.dataset.theme = t; else delete html.dataset.theme; }
applyTheme(store.get(TKEY, 'auto'));
function effectiveDark() { return html.dataset.theme ? html.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
function toggleTheme() {
  const next = effectiveDark() ? 'light' : 'dark';
  const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const v = next === sys ? 'auto' : next;
  store.set(TKEY, v); applyTheme(v); paintThemeBtn();
}
function paintThemeBtn() {
  const b = $('#theme-btn'); if (!b) return;
  const dark = effectiveDark();
  b.textContent = dark ? '☀' : '☾';
  b.title = dark ? 'Usar tema claro' : 'Usar tema escuro';
  b.setAttribute('aria-label', b.title);
}

// ------------------------------------------------------------------ montagem da página
const cat = LD.catalog;
const lessonId = document.body.dataset.lesson || '';
const lesson = cat.byId[lessonId];
const disc = document.body.dataset.disc || (lesson && lesson.disc) || '';
const href = l => ROOT + l.file;

function buildTopbar() {
  const bar = document.createElement('header');
  bar.className = 'topbar';
  const d = cat.disciplines[disc];
  bar.innerHTML = `
    <button class="icon-btn menu-btn" id="menu-btn" aria-label="Abrir menu" aria-expanded="false" aria-controls="sidebar">☰</button>
    <a class="brand" href="${ROOT}index.html"><b>LD</b>·<i>AOC</i></a>
    <span class="crumb">${d ? `<a href="${ROOT}${disc}/index.html">${esc(d.title)}</a>` : 'Guia interativo de estudo'}${lesson ? ' › ' + esc(lesson.title) : ''}</span>
    <span class="spacer"></span>
    <div class="search" role="search">
      <label class="sr-only" for="search-in">Buscar tópico</label>
      <input id="search-in" type="text" placeholder="Buscar tópico…" autocomplete="off" aria-controls="search-res">
      <div class="search-results" id="search-res" role="listbox"></div>
    </div>
    <button class="icon-btn" id="theme-btn" type="button"></button>`;
  document.body.prepend(bar);
  // atalho de teclado: o primeiro Tab da página leva direto ao conteúdo
  const main = document.querySelector('main');
  if (main) {
    if (!main.id) main.id = 'conteudo';
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    const skip = document.createElement('a');
    skip.className = 'skip-link'; skip.href = '#' + main.id; skip.textContent = 'Pular para o conteúdo';
    document.body.prepend(skip);
  }
  paintThemeBtn();
  $('#theme-btn').addEventListener('click', toggleTheme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintThemeBtn);
  const mb = $('#menu-btn');
  if (!$('#sidebar')) mb.style.visibility = 'hidden';
  mb.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    mb.setAttribute('aria-expanded', open);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('nav-open'); });
  setupSearch();
}

function buildSidebar() {
  const side = $('#sidebar');
  if (side) side.classList.add('sidebar');
  if (!side) return;
  const p = progress.all().lessons;
  const list = cat.lessons.filter(l => l.disc === disc);
  let h = `<h2>${esc(cat.disciplines[disc].title)}</h2><ol>`;
  for (const l of list) {
    const cur = l.id === lessonId ? ' aria-current="page"' : '';
    const done = p[l.id] && p[l.id].done ? ' class="done"' : '';
    h += l.ready
      ? `<li><a href="${href(l)}"${cur}${done}><span class="num">${l.n}</span>${esc(l.title)}</a></li>`
      : `<li><span title="Em breve"><span class="num">${l.n}</span>${esc(l.title)}</span></li>`;
  }
  h += '</ol>';
  const hs = $$('main h2[id]');
  if (hs.length) {
    h += `<h2>${disc === 'guias' ? 'Neste guia' : 'Nesta lição'}</h2><ul class="toc">` + hs.map(x => `<li><a href="#${x.id}">${esc(x.textContent.replace(/^[^\wÀ-ÿ]+/, ''))}</a></li>`).join('') + '</ul>';
  }
  const others = disc === 'guias' ? ['ld', 'aoc'] : [disc === 'ld' ? 'aoc' : 'ld', 'guias'];
  h += `<h2>${disc === 'guias' ? 'Disciplinas' : 'Veja também'}</h2><ul>` +
    others.map(o => `<li><a href="${ROOT}${o}/index.html">${esc(cat.disciplines[o].title)}</a></li>`).join('') + '</ul>';
  side.innerHTML = h;
  side.addEventListener('click', e => { if (e.target.closest('a')) document.body.classList.remove('nav-open'); });
}

// ------------------------------------------------------------------ busca
function setupSearch() {
  const inp = $('#search-in'), res = $('#search-res');
  let items = [], sel = -1;
  function render() {
    const q = norm(inp.value.trim());
    if (!q) { res.classList.remove('open'); res.innerHTML = ''; items = []; return; }
    const words = q.split(/\s+/);
    const scored = cat.lessons.map(l => {
      const hay = norm([l.title, l.en, l.summary, l.keywords, cat.disciplines[l.disc].short].join(' '));
      if (!words.every(w => hay.includes(w))) return null;
      let s = 0;
      for (const w of words) { if (norm(l.title).includes(w)) s += 3; if (norm(l.en || '').includes(w)) s += 2; if (norm(l.keywords || '').includes(w)) s += 1; }
      return { l, s: s + (l.ready ? 2 : 0) };
    }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 10);
    items = scored.map(x => x.l);
    sel = items.findIndex(l => l.ready);
    res.innerHTML = scored.length ? scored.map(({ l }, i) => {
      const tag = `${cat.disciplines[l.disc].short} ${l.n} · ${esc(l.en || '')}`;
      return l.ready
        ? `<a href="${href(l)}" role="option" class="${i === sel ? 'sel' : ''}">${esc(l.title)}<small>${tag}</small></a>`
        : `<div class="soon" role="option" aria-disabled="true">${esc(l.title)} <span class="badge">em breve</span><small>${tag}</small></div>`;
    }).join('') : '<div class="soon">Nada encontrado.</div>';
    res.classList.add('open');
  }
  inp.addEventListener('input', render);
  inp.addEventListener('focus', render);
  inp.addEventListener('keydown', e => {
    const ready = items.map((l, i) => l.ready ? i : -1).filter(i => i >= 0);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!ready.length) return;
      const k = ready.indexOf(sel), nk = e.key === 'ArrowDown' ? Math.min(ready.length - 1, k + 1) : Math.max(0, k - 1);
      sel = ready[nk];
      $$('a', res).forEach(a => a.classList.toggle('sel', a.getAttribute('href') === href(items[sel])));
    } else if (e.key === 'Enter' && sel >= 0) { location.href = href(items[sel]); }
    else if (e.key === 'Escape') { inp.value = ''; render(); inp.blur(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) res.classList.remove('open'); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); }
  });
}

// ------------------------------------------------------------------ rodapé da lição
function card(id, kind, why) {
  const l = cat.byId[id];
  if (!l) return '';
  const tag = `${kind} · ${cat.disciplines[l.disc].short} ${l.n}`;
  const inner = `<small>${tag}</small>${esc(l.title)}${why ? `<span class="why">${esc(why)}</span>` : ''}`;
  return l.ready ? `<a class="link-card" href="${href(l)}">${inner}</a>` : `<span class="link-card soon">${inner} <span class="badge">em breve</span></span>`;
}
function buildLessonFoot() {
  if (!lesson) return;
  const main = $('main.lesson');
  const foot = document.createElement('section');
  foot.className = 'lesson-foot';
  foot.setAttribute('aria-label', 'Continuar estudando');
  const cross = (lesson.links || []).concat(lesson.backlinks || []);
  foot.innerHTML = `
    <button class="btn done-toggle" type="button"></button>
    <div class="links">
      ${lesson.prev ? card(lesson.prev, 'Pré-requisito') : ''}
      ${lesson.next ? card(lesson.next, 'Próximo passo') : ''}
    </div>
    ${cross.length ? `<h3 style="margin:.5rem 0 0">${disc === 'guias' ? 'Onde isso é usado' : 'Conexões'}</h3><div class="links">${cross.map(k => card(k.to, 'Veja também', k.why)).join('')}</div>` : ''}`;
  main.appendChild(foot);
  const btn = $('.done-toggle', foot);
  const paint = () => {
    const d = progress.lesson(lesson.id).done;
    const what = disc === 'guias' ? 'Guia' : 'Lição';
    btn.textContent = d ? `✓ ${what} marcad${what === 'Guia' ? 'o' : 'a'} como ${what === 'Guia' ? 'lido' : 'estudada'}` : (what === 'Guia' ? 'Marcar guia como lido' : 'Marcar lição como estudada');
    btn.classList.toggle('primary', !d);
    btn.setAttribute('aria-pressed', !!d);
  };
  btn.addEventListener('click', () => { progress.setDone(lesson.id, !progress.lesson(lesson.id).done); paint(); buildSidebar(); });
  paint();
}

// ------------------------------------------------------------------ exemplos passo a passo
function setupSteps() {
  for (const ol of $$('ol.steps')) {
    const lis = $$(':scope > li', ol);
    if (lis.length < 2) continue;
    let shown = 1;
    const ctl = document.createElement('div');
    ctl.className = 'steps-ctl';
    ctl.innerHTML = `<button class="btn primary" type="button">Próximo passo ▸</button><button class="btn" type="button">Mostrar tudo</button><button class="btn" type="button">Recomeçar</button><span class="muted small" aria-live="polite"></span>`;
    const [bNext, bAll, bReset] = $$('button', ctl), info = $('span', ctl);
    const paint = () => {
      lis.forEach((li, i) => { li.hidden = i >= shown; });
      bNext.disabled = bAll.disabled = shown >= lis.length;
      info.textContent = `passo ${shown} de ${lis.length}`;
    };
    bNext.addEventListener('click', () => { shown++; paint(); lis[shown - 1].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    bAll.addEventListener('click', () => { shown = lis.length; paint(); });
    bReset.addEventListener('click', () => { shown = 1; paint(); });
    ol.after(ctl);
    paint();
  }
}

// ------------------------------------------------------------------ blocos de comando com botão "Copiar"
function setupCopy() {
  for (const pre of $$('pre.cmd')) {
    if (pre.parentElement.classList.contains('term-block')) continue;
    const wrap = document.createElement('div');
    wrap.className = 'term-block';
    pre.before(wrap); wrap.appendChild(pre);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn small copy'; b.textContent = 'Copiar';
    b.setAttribute('aria-label', 'Copiar comando');
    b.addEventListener('click', async () => {
      // linhas que começam com # são comentários para quem lê: copiamos só os comandos
      const txt = pre.innerText.split('\n').filter(l => !/^\s*#/.test(l)).join('\n').trim();
      try { await navigator.clipboard.writeText(txt); b.textContent = 'Copiado ✓'; }
      catch (_) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Ctrl+C'; }
      setTimeout(() => { b.textContent = 'Copiar'; }, 1600);
    });
    wrap.appendChild(b);
  }
}

// ------------------------------------------------------------------ índices
function fillIndexes() {
  const p = progress.all().lessons;
  for (const ol of $$('.lesson-list[data-disc]')) {
    const d = ol.dataset.disc;
    ol.innerHTML = cat.lessons.filter(l => l.disc === d).map(l => {
      const st = p[l.id] || {};
      const badge = !l.ready ? '<span class="badge">em breve</span>' : st.done ? '<span class="badge ok">estudada</span>' : st.seen ? '<span class="badge seen">vista</span>' : '';
      const quiz = st.total ? ` · ${st.right || 0}/${st.total} acertos` : '';
      const inner = `<span class="n">${String(l.n).padStart(2, '0')}</span><span class="t">${esc(l.title)}<small>${esc(l.summary)}${quiz}</small></span>${badge}`;
      return `<li>${l.ready ? `<a href="${href(l)}">${inner}</a>` : `<span>${inner}</span>`}</li>`;
    }).join('');
  }
  for (const el of $$('[data-progress]')) {
    const d = el.dataset.progress;
    const list = cat.lessons.filter(l => l.disc === d);
    const done = list.filter(l => p[l.id] && p[l.id].done).length;
    const seen = list.filter(l => p[l.id] && p[l.id].seen).length;
    const bar = $('.bar > span', el); if (bar) bar.style.width = (100 * done / list.length) + '%';
    const txt = $('.ptext', el);
    if (txt) txt.textContent = `${done} de ${list.length} lições estudadas · ${seen} vistas · ${list.filter(l => l.ready).length} disponíveis`;
    // botão "Começar / Continuar": a última lição aberta e não estudada, ou a primeira ainda não estudada
    const go = $('a[data-start]', el);
    if (go) {
      const ready = list.filter(l => l.ready), st = l => p[l.id] || {};
      const open = ready.filter(l => st(l).last && !st(l).done).sort((a, b) => st(b).last - st(a).last)[0];
      let target = open, verb = 'Continuar';
      if (!target) { target = ready.find(l => !st(l).done); verb = seen ? 'Próxima' : 'Começar'; }
      if (!target) { target = ready[0]; verb = 'Revisar'; }
      if (target) { go.href = href(target); go.textContent = `${verb}: ${target.title}`; }
    }
  }
  const rb = $('#reset-progress');
  if (rb && !rb.dataset.wired) {
    rb.dataset.wired = 1;
    rb.addEventListener('click', () => { if (confirm('Apagar todo o progresso salvo neste navegador?')) { progress.reset(); fillIndexes(); } });
  }
}

// tabelas largas do texto rolam sozinhas no celular, sem empurrar a página
function wrapTables() {
  for (const t of document.querySelectorAll('main table')) {
    if (t.closest('.table-wrap, .tt-wrap, .sim')) continue;
    const w = document.createElement('div'); w.className = 'table-wrap';
    t.parentNode.insertBefore(w, t); w.appendChild(t);
  }
}

// ------------------------------------------------------------------ início
function init() {
  buildTopbar();
  buildSidebar();
  wrapTables();
  if (lesson) { progress.visit(lesson.id); buildLessonFoot(); }
  setupSteps();
  setupCopy();
  fillIndexes();
  if (/^https?:$/.test(location.protocol)) {
    const m = document.createElement('link');
    m.rel = 'manifest'; m.href = ROOT + 'manifest.webmanifest';
    document.head.appendChild(m);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register(ROOT + 'sw.js').catch(() => {});
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
