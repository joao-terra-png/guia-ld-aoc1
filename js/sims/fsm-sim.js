/*
 * <fsm-sim> com a máquina num <script type="application/json"> filho:
 *   { "kind": "moore"|"mealy", "inputs": ["w"], "outputs": ["z"], "states": ["A","B"], "start": "A",
 *     "next": {"A": {"0": "A", "1": "B"}, ...}, "out": {...}, "pos": {"A": [x, y]}, "desc": {"A": "texto"},
 *     "codes": {"A": "00"}, "seq": "0110111" }
 *   Desenha o diagrama, deixa ligar as entradas, dar clock e rodar uma sequência; mostra tabela e histórico.
 * <partition-sim> com o mesmo formato (sem pos): minimização por particionamento, um passo por clique.
 * Dependem de seq.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, S = LD.seq, K = LD.kit;
const COLORS = ['#2e86ab', '#e4572e', '#6a994e', '#a23b72', '#f18f01', '#5b5f97', '#0f9d8a', '#c1121f', '#8d6a9f'];
const R = 24;

function layout(m) {
  if (m.pos) return m.pos;
  const pos = {}, k = m.states.length, cx = 300, cy = 160, rr = Math.min(130, 40 + 22 * k);
  m.states.forEach((s, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / k; pos[s] = [cx + rr * 1.45 * Math.cos(a), cy + rr * Math.sin(a)]; });
  return pos;
}
// agrupa transições com mesma origem e destino; rótulo "0,1" (Moore) ou "1/0" (Mealy)
function arcs(m) {
  const C = S.combos(m.inputs.length), map = new Map();
  for (const s of m.states) for (const c of C) {
    const t = m.next[s] && m.next[s][c]; if (!t || t === '-') continue;
    const key = s + '>' + t; if (!map.has(key)) map.set(key, { from: s, to: t, combos: [], labels: [] });
    const a = map.get(key); a.combos.push(c);
    a.labels.push(m.kind === 'mealy' ? `${c}/${m.out[s][c]}` : c);
  }
  return [...map.values()];
}
// rótulo da saída dentro do círculo: "z=1" se couber; senão só o valor (os nomes vão no título)
const outLabel = (m, st) => { const full = m.outputs.join('') + '=' + m.out[st]; return full.length <= 6 ? full : String(m.out[st]); };
function diagram(m, cur, curIn) {
  const pos = layout(m), as = arcs(m);
  const xs = Object.values(pos).map(p => p[0]), ys = Object.values(pos).map(p => p[1]);
  const x0 = Math.min(...xs) - 70, y0 = Math.min(...ys) - 80, W = Math.max(...xs) - x0 + 70, H = Math.max(...ys) - y0 + 85;
  let s = `<svg class="fsm-svg" viewBox="${x0} ${y0} ${W} ${H}" role="img" aria-label="diagrama de estados; estado atual ${cur}">`;
  for (const a of as) {
    const hot = a.from === cur && a.combos.includes(curIn);
    const [x1, y1] = pos[a.from], [x2, y2] = pos[a.to], lab = a.labels.join(', ');
    if (a.from === a.to) {
      // laço acima do estado (ou abaixo, se o estado estiver na parte de baixo)
      const up = y1 <= (Math.min(...ys) + Math.max(...ys)) / 2 ? -1 : 1;
      const yA = y1 + up * R * 0.7;
      s += `<path class="tr${hot ? ' nx' : ''}" d="M${x1 - 12} ${yA} C${x1 - 34} ${y1 + up * 70}, ${x1 + 34} ${y1 + up * 70}, ${x1 + 12} ${yA}"/>`;
      s += `<polygon class="ah${hot ? ' nx' : ''}" points="${x1 + 12},${yA} ${x1 + 19},${yA + up * 9} ${x1 + 8},${yA + up * 11}"/>`;
      s += `<text class="tl${hot ? ' nx' : ''}" x="${x1}" y="${y1 + up * 62 + (up < 0 ? -2 : 10)}" text-anchor="middle">${K.esc(lab)}</text>`;
      continue;
    }
    const both = as.some(b => b.from === a.to && b.to === a.from);
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    const bend = both ? 26 : 0, mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
    // pontos na borda dos círculos, apontando para o ponto de controle
    const sx = x1 + R * ((mx - x1) / Math.hypot(mx - x1, my - y1)), sy = y1 + R * ((my - y1) / Math.hypot(mx - x1, my - y1));
    const ex = x2 + R * ((mx - x2) / Math.hypot(mx - x2, my - y2)), ey = y2 + R * ((my - y2) / Math.hypot(mx - x2, my - y2));
    s += `<path class="tr${hot ? ' nx' : ''}" d="M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}"/>`;
    const ax = ex - mx, ay = ey - my, al = Math.hypot(ax, ay), bx = ax / al, by = ay / al;
    s += `<polygon class="ah${hot ? ' nx' : ''}" points="${ex},${ey} ${ex - 10 * bx + 5 * by},${ey - 10 * by - 5 * bx} ${ex - 10 * bx - 5 * by},${ey - 10 * by + 5 * bx}"/>`;
    const lx = (sx + 2 * mx + ex) / 4 - uy * 10, ly = (sy + 2 * my + ey) / 4 + ux * 10;
    s += `<text class="tl${hot ? ' nx' : ''}" x="${lx}" y="${ly + 4}" text-anchor="middle">${K.esc(lab)}</text>`;
  }
  for (const st of m.states) {
    const [x, y] = pos[st];
    s += `<g class="st${st === cur ? ' cur' : ''}${st === m.start ? ' start' : ''}">`;
    if (st === m.start) s += `<path class="tr" d="M${x - R - 26} ${y} H${x - R - 3}"/><polygon class="ah" points="${x - R - 2},${y} ${x - R - 11},${y - 5} ${x - R - 11},${y + 5}"/>`;
    s += `<circle class="i" cx="${x}" cy="${y}" r="${R}"/>`;
    s += m.kind === 'moore' ? `<text x="${x}" y="${y - 1}">${K.esc(st)}</text><text class="o" x="${x}" y="${y + 13}">${K.esc(outLabel(m, st))}</text>` : `<text x="${x}" y="${y + 5}">${K.esc(st)}</text>`;
    s += '</g>';
  }
  return s + '</svg>';
}
function stateTable(m, cur, curIn, opts = {}) {
  const C = S.combos(m.inputs.length), inName = m.inputs.join('');
  let t = `<table class="tt st-table"><thead><tr><th>estado</th>${m.codes && opts.codes !== false ? '<th>código</th>' : ''}${C.map(c => `<th class="sep">${K.sub(inName)}=${c}</th>`).join('')}${m.kind === 'moore' ? `<th class="sep">${K.sub(m.outputs.join(''))}</th>` : ''}</tr></thead><tbody>`;
  for (const s of m.states) {
    t += `<tr><td${s === cur ? ' class="cur"' : ''}>${K.esc(s)}</td>${m.codes && opts.codes !== false ? `<td>${m.codes[s]}</td>` : ''}` +
      C.map(c => `<td class="sep${s === cur && c === curIn ? ' cur' : ''}">${K.esc(m.next[s][c])}${m.kind === 'mealy' ? ' / ' + m.out[s][c] : ''}</td>`).join('') +
      (m.kind === 'moore' ? `<td class="sep">${m.out[s]}</td>` : '') + '</tr>';
  }
  return t + '</tbody></table>';
}

class FsmSim extends K.Base {
  connectedCallback() {
    if (this._init) return;
    this.m = K.readJSON(this); if (!this.m) { this.textContent = 'Máquina de estados não encontrada.'; return; }
    this._init = true;
    this.inp = '0'.repeat(this.m.inputs.length);
    this.innerHTML = `<div class="sim fsm-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || this.m.title || 'Máquina de estados')} <small>${this.m.kind === 'moore' ? 'Moore: saída no estado' : 'Mealy: saída no arco (entrada/saída)'}${this.m.outputs.length > 1 ? ' · saídas ' + K.esc(this.m.outputs.join(' ')) : ''}</small></h3>
      <div class="sim-toolbar"><span class="bits fs-in"></span><button type="button" class="btn primary fs-clk">Borda do clock ▸</button><button type="button" class="btn fs-reset">Reset</button>
        <span class="sep"></span><label>Sequência <input class="fs-seq" style="width:9rem" spellcheck="false" value="${K.esc(this.m.seq || '')}" aria-label="sequência de entradas"></label><button type="button" class="btn small fs-run">Rodar</button></div>
      <div class="sim-row"><div class="fs-dia" style="flex:1 1 360px;min-width:0"></div><div class="fs-side" style="flex:0 1 auto"></div></div>
      <div class="readout fs-read"></div>
      <details class="sim-steps fs-histd" open><summary>Histórico</summary><div class="fs-hist"></div></details>
      <div class="sim-msg fs-msg" aria-live="polite"></div></div>`;
    const q = s => this.querySelector(s);
    this.$ = { in: q('.fs-in'), dia: q('.fs-dia'), side: q('.fs-side'), read: q('.fs-read'), hist: q('.fs-hist'), msg: q('.fs-msg'), seq: q('.fs-seq') };
    this.$.in.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; const i = +b.dataset.i; this.inp = this.inp.slice(0, i) + (this.inp[i] === '1' ? '0' : '1') + this.inp.slice(i + 1); this.render(); });
    q('.fs-clk').addEventListener('click', () => this.clock());
    q('.fs-reset').addEventListener('click', () => this.reset());
    q('.fs-run').addEventListener('click', () => this.runSeq());
    this.$.seq.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.runSeq(); } });
    this.reset();
  }
  reset() { this.s = this.m.start; this.hist = []; this.note = 'Reset: a máquina está no estado inicial ' + this.m.start + '.'; this.render(); }
  clock() {
    const r = S.step(this.m, this.s, this.inp);
    this.hist.push({ s: this.s, i: this.inp, z: r.out, n: r.next });
    this.note = `Estado ${this.s}, entrada ${this.m.inputs.join('')} = ${this.inp}` + (this.m.kind === 'mealy' ? `, saída ${r.out} (durante o ciclo)` : '') + ` → na borda vai para <b>${r.next}</b>` + (this.m.desc && this.m.desc[r.next] ? ` (${K.esc(this.m.desc[r.next])})` : '') + '.';
    this.s = r.next; this.render();
  }
  runSeq() {
    const k = this.m.inputs.length, raw = this.$.seq.value.replace(/[\s,]/g, '');
    if (!/^[01]*$/.test(raw) || raw.length % k) { this.note = `Digite só 0 e 1${k > 1 ? `, em grupos de ${k} bits` : ''}.`; this.render(); return; }
    this.reset();
    for (let i = 0; i < raw.length; i += k) { this.inp = raw.slice(i, i + k); this.clock(); }
    this.note = `Rodou ${raw.length / k} ciclos. Veja o histórico abaixo.`; this.render();
  }
  render() {
    const m = this.m, cur = this.s, r = S.step(m, cur, this.inp);
    this.$.in.innerHTML = m.inputs.map((nm, i) => `<span class="cell">${K.bitBtn(+this.inp[i], `data-i="${i}" aria-label="entrada ${nm}"`, nm)}</span>`).join('');
    this.$.dia.innerHTML = diagram(m, cur, this.inp);
    this.$.side.innerHTML = `<div class="tt-wrap">${stateTable(m, cur, this.inp)}</div>`;
    const outNow = r.out;
    this.$.read.innerHTML = `<div><small>estado atual</small><b>${K.esc(cur)}${m.codes ? ' = ' + m.codes[cur] : ''}</b>${m.desc && m.desc[cur] ? `<small>${K.esc(m.desc[cur])}</small>` : ''}</div>
      <div><small>saída ${K.esc(m.outputs.join(''))} agora</small><b>${outNow}</b><small>${m.kind === 'moore' ? 'só depende do estado' : 'depende do estado e da entrada atual'}</small></div>
      <div><small>próximo estado (com esta entrada)</small><b>${K.esc(r.next)}</b></div>`;
    const H = this.hist.slice(-14);
    this.$.hist.innerHTML = H.length ? `<table class="tt"><thead><tr><th>ciclo</th><th>estado</th><th>${K.sub(m.inputs.join(''))}</th><th>${K.sub(m.outputs.join(''))}</th><th>próximo</th></tr></thead><tbody>${H.map((h, k) =>
      `<tr><td>${this.hist.length - H.length + k}</td><td>${K.esc(h.s)}</td><td>${h.i}</td><td class="${h.z === '1' || /1/.test(h.z) ? 'one' : ''}">${h.z}</td><td>${K.esc(h.n)}</td></tr>`).join('')}</tbody></table>` : '<span class="muted">Dê clock ou rode uma sequência.</span>';
    this.$.msg.innerHTML = this.note || '';
  }
}

class PartitionSim extends K.Base {
  connectedCallback() {
    if (this._init) return;
    this.m = K.readJSON(this); if (!this.m) { this.textContent = 'Máquina de estados não encontrada.'; return; }
    this._init = true;
    this.res = S.minimize(this.m); this.k = 0;
    this.innerHTML = `<div class="sim partition-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Minimização por particionamento')}</h3>
      <div class="sim-row"><div class="tt-wrap pt-table"></div><div class="pt-steps" style="flex:1;min-width:16rem"></div></div>
      <div class="sim-toolbar" style="margin-top:.7rem"><button type="button" class="btn primary pt-next">Próximo passo ▸</button><button type="button" class="btn pt-reset">Recomeçar</button></div>
      <div class="sim-msg pt-msg" aria-live="polite"></div><div class="pt-red"></div></div>`;
    this.$ = { table: this.querySelector('.pt-table'), steps: this.querySelector('.pt-steps'), msg: this.querySelector('.pt-msg'), red: this.querySelector('.pt-red') };
    this.querySelector('.pt-next').addEventListener('click', () => { if (this.k < this.res.steps.length) this.k++; this.render(); });
    this.querySelector('.pt-reset').addEventListener('click', () => { this.k = 0; this.render(); });
    this.render();
  }
  render() {
    const m = this.m, steps = this.res.steps, P = this.k ? steps[this.k - 1] : null;
    const color = s => { if (!P) return ''; const i = P.findIndex(b => b.includes(s)); return `style="--bc:${COLORS[i % COLORS.length]};background:color-mix(in srgb, ${COLORS[i % COLORS.length]} 18%, transparent)"`; };
    const C = S.combos(m.inputs.length);
    let t = `<table class="tt"><thead><tr><th>estado</th>${C.map(c => `<th class="sep">${K.sub(m.inputs.join(''))}=${c}</th>`).join('')}<th class="sep">saída</th></tr></thead><tbody>`;
    for (const s of m.states) t += `<tr><td ${color(s)}>${s}</td>${C.map(c => `<td class="sep" ${color(m.next[s][c])}>${m.next[s][c]}</td>`).join('')}<td class="sep">${m.kind === 'mealy' ? C.map(c => m.out[s][c]).join(' ') : m.out[s]}</td></tr>`;
    this.$.table.innerHTML = t + '</tbody></table>';
    this.$.steps.innerHTML = steps.slice(0, this.k).map((Pk, i) => `<p style="margin:.1rem 0 .3rem"><b>P${i + 1}</b></p><div class="part-blocks">${Pk.map((b, j) => `<span style="--bc:${i === this.k - 1 ? COLORS[j % COLORS.length] : 'var(--line-2)'}">(${b.join(' ')})</span>`).join('')}</div>`).join('');
    const done = this.k >= steps.length;
    const why = ['Todos os estados num bloco só: ainda não sabemos nada.', 'Separamos pelas <b>saídas</b>: estados com saídas diferentes nunca são equivalentes.'];
    this.$.msg.innerHTML = this.k === 0 ? 'Clique em “Próximo passo”. Na tabela, as cores vão mostrar o bloco de cada estado <b>e de cada sucessor</b>.'
      : this.k <= 2 ? why[this.k - 1] + (done ? ' Nenhum bloco precisou ser dividido depois disso.' : '')
      : `Dentro de cada bloco, dois estados só ficam juntos se, para cada entrada, os sucessores caem no <b>mesmo bloco</b> de P${this.k - 1} (compare as cores das colunas de próximo estado).` + (done ? ` P${this.k} não muda mais: fim.` : '');
    if (done) {
      const red = this.res.reduced;
      this.$.red.innerHTML = `<p style="margin:.8rem 0 .3rem"><b>Máquina mínima:</b> ${m.states.length} → ${red.states.length} estados. Cada bloco vira um estado (nomeado pelo primeiro).</p><div class="tt-wrap">${stateTable(red, null, null, { codes: false })}</div>`;
    } else this.$.red.innerHTML = '';
  }
}
K.define('fsm-sim', FsmSim);
K.define('partition-sim', PartitionSim);
LD.fsmDiagram = diagram;
})();
