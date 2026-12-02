/*
 * Peças comuns aos simuladores (LDAOC.kit): escapar HTML, botões de bit, formas de onda em SVG
 * e leitura de JSON embutido. Carregue antes dos simuladores que o usam.
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// x1 -> x<sub>1</sub>
const sub = s => esc(s).replace(/([A-Za-z])(\d+)/g, '$1<sub>$2</sub>');
// o mesmo para texto dentro de SVG (lá não existe <sub>)
const subSvg = s => esc(s).replace(/([A-Za-z])(\d+)/g, '$1<tspan baseline-shift="sub" font-size="75%">$2</tspan>');

// botão de bit: <button class="bit" aria-pressed>; label opcional embaixo
function bitBtn(v, attrs = '', label = '') {
  return `<button type="button" class="bit${v ? ' on' : ''}" aria-pressed="${v ? 'true' : 'false'}" ${attrs}>${v === 'x' ? 'x' : v ? 1 : 0}</button>` +
    (label ? `<span class="bit-l">${label}</span>` : '');
}
function setBit(btn, v) {
  btn.classList.toggle('on', v === 1);
  btn.setAttribute('aria-pressed', v === 1 ? 'true' : 'false');
  btn.textContent = v === 'x' ? 'x' : v ? '1' : '0';
}

/*
 * Formas de onda: rows = [{name, values: [0|1|'x'|string...], kind: 'bit'|'bus', hi: [índices destacados]}]
 * opts = {w: largura de um passo, rowH, labelW, marks: [índices de bordas], cursor: índice, editable: [nomes]}
 * Devolve uma string SVG. Linhas 'bit' viram degraus; 'bus' vira hexágonos com o valor escrito.
 */
function wave(rows, opts = {}) {
  const w = opts.w || 26, rh = opts.rowH || 34, lw = opts.labelW || 64, n = Math.max(...rows.map(r => r.values.length));
  const W = lw + n * w + 8, H = rows.length * rh + 8;
  let s = `<svg class="wave" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opts.label || 'formas de onda')}">`;
  for (const m of opts.marks || []) s += `<line class="wv-mark" x1="${lw + m * w}" x2="${lw + m * w}" y1="2" y2="${H - 4}"/>`;
  if (opts.cursor != null) s += `<rect class="wv-cur" x="${lw + opts.cursor * w}" y="2" width="${w}" height="${H - 6}"/>`;
  rows.forEach((r, k) => {
    const y0 = 6 + k * rh, top = y0 + 4, bot = y0 + rh - 10, mid = (top + bot) / 2;
    s += `<text class="wv-name" x="${lw - 8}" y="${mid + 4}" text-anchor="end">${subSvg(r.name)}</text>`;
    if (r.kind === 'bus') {
      let i = 0;
      while (i < r.values.length) {
        let j = i; while (j + 1 < r.values.length && r.values[j + 1] === r.values[i]) j++;
        const x1 = lw + i * w, x2 = lw + (j + 1) * w, v = r.values[i];
        s += `<path class="wv-bus${v === 'x' ? ' x' : ''}" d="M${x1} ${mid} L${x1 + 4} ${top} H${x2 - 4} L${x2} ${mid} L${x2 - 4} ${bot} H${x1 + 4} Z"/>`;
        if (x2 - x1 > 14) s += `<text class="wv-val" x="${(x1 + x2) / 2}" y="${mid + 4}" text-anchor="middle">${esc(v)}</text>`;
        i = j + 1;
      }
    } else {
      let d = '';
      r.values.forEach((v, i) => {
        const x = lw + i * w, y = v === 1 ? top : v === 0 ? bot : mid;
        if (v === 'x') { s += `<rect class="wv-x" x="${x}" y="${top}" width="${w}" height="${bot - top}"/>`; }
        d += (i === 0 ? `M${x} ${y}` : ` L${x} ${y}`) + ` H${x + w}`;
      });
      s += `<path class="wv-line${r.cls ? ' ' + r.cls : ''}" d="${d}"/>`;
      for (const i of r.hi || []) s += `<rect class="wv-hi" x="${lw + i * w}" y="${top - 2}" width="${w}" height="${bot - top + 4}"/>`;
      if (opts.editable && opts.editable.includes(r.name)) {
        r.values.forEach((_, i) => { s += `<rect class="wv-hit" data-row="${esc(r.name)}" data-i="${i}" x="${lw + i * w}" y="${top - 3}" width="${w}" height="${bot - top + 6}"><title>clique para inverter ${esc(r.name)} no instante ${i}</title></rect>`; });
      }
    }
  });
  return s + '</svg>';
}

// lê <script type="application/json"> filho do elemento (ou atributo json)
function readJSON(el) {
  const sc = el.querySelector('script[type="application/json"]');
  const txt = sc ? sc.textContent : el.getAttribute('json');
  if (!txt) return null;
  try { return JSON.parse(txt); } catch (e) { console.warn('JSON inválido em', el.tagName, e); return null; }
}
// define um custom element uma vez só
function define(name, cls) { if (root.customElements && !customElements.get(name)) customElements.define(name, cls); }
const Base = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};

LD.kit = { esc, sub, subSvg, bitBtn, setBit, wave, readJSON, define, Base };
if (typeof module !== 'undefined' && module.exports) module.exports = LD.kit;
})(typeof window !== 'undefined' ? window : globalThis);
