/*
 * <adder-sim bits="4" mode="add|addsub" cla> — somador ripple-carry de n bits, estágio por estágio.
 *   mode="addsub": entrada Sub inverte Y (XOR) e põe 1 no carry inicial (X − Y = X + Y' + 1).
 *   cla: mostra também gᵢ, pᵢ e os carries calculados por lookahead.
 * Mostra as leituras sem sinal e em complemento de 2, os flags C, V, N, Z e anima a propagação do carry.
 * Depende de numsys.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, N = LD.num, K = LD.kit;

class AdderSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.n = Math.min(8, Math.max(2, +this.getAttribute('bits') || 4));
    this.addsub = this.getAttribute('mode') === 'addsub';
    this.showCla = this.hasAttribute('cla');
    const pv = (k, d) => { const v = this.getAttribute(k); return v ? parseInt(v, 2) : d; };
    this.x = pv('x', 0b0101); this.y = pv('y', 0b0011); this.sub = 0; this.c0 = 0;
    this.settled = this.n; // estágios cujo carry de saída já está pronto (animação)
    this.innerHTML = `<div class="sim adder-sim">
  <h3 class="sim-title">${K.esc(this.getAttribute('heading') || (this.addsub ? 'Somador/subtrator de ' + this.n + ' bits' : 'Somador ripple-carry de ' + this.n + ' bits'))}</h3>
  <div class="bits as-x" role="group" aria-label="bits de X"></div>
  <div class="bits as-y" role="group" aria-label="bits de Y" style="margin-top:.35rem"></div>
  <div class="sim-toolbar" style="margin-top:.6rem">
    ${this.addsub ? '<span class="seg as-op" role="group" aria-label="operação"><button type="button" data-s="0">X + Y</button><button type="button" data-s="1">X − Y</button></span>'
      : '<label class="chk"><input type="checkbox" class="as-c0"> carry de entrada c<sub>0</sub> = 1</label>'}
    <button type="button" class="btn small as-anim">Ver o carry se propagar</button>
  </div>
  <div class="wave-wrap as-svg"></div>
  <div class="readout as-read"></div>
  <div class="as-cla"></div>
  <div class="sim-msg as-msg" aria-live="polite"></div>
</div>`;
    const q = s => this.querySelector(s);
    this.$ = { x: q('.as-x'), y: q('.as-y'), svg: q('.as-svg'), read: q('.as-read'), cla: q('.as-cla'), msg: q('.as-msg') };
    const flip = (e, k) => { const b = e.target.closest('button[data-i]'); if (!b) return; this[k] ^= 1 << +b.dataset.i; this.stop(); this.render(); };
    this.$.x.addEventListener('click', e => flip(e, 'x'));
    this.$.y.addEventListener('click', e => flip(e, 'y'));
    if (this.addsub) q('.as-op').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.sub = +b.dataset.s; this.stop(); this.render(); });
    else q('.as-c0').addEventListener('change', e => { this.c0 = e.target.checked ? 1 : 0; this.stop(); this.render(); });
    q('.as-anim').addEventListener('click', () => this.animate());
    this.render();
  }
  disconnectedCallback() { this.stop(); }
  stop() { clearInterval(this.timer); this.timer = null; this.settled = this.n; }
  animate() {
    this.stop(); this.settled = 0; this.render();
    this.timer = setInterval(() => { this.settled++; if (this.settled >= this.n) { clearInterval(this.timer); this.timer = null; } this.render(); }, 650);
  }
  render() {
    const n = this.n, xb = N.toBase(this.x, 2, n), yb = N.toBase(this.y, 2, n);
    const r = this.addsub ? N.addSub(xb, yb, this.sub) : N.add(xb, yb, this.c0);
    const yEff = this.addsub ? r.yEff : yb;
    const row = (bits, key, lbl) => `<span class="lbl">${lbl}</span>` + bits.split('').map((b, k) => { const i = n - 1 - k; return `<span class="cell">${K.bitBtn(+b, `data-i="${i}" aria-label="${key}${i}"`, key + i)}</span>`; }).join('');
    this.$.x.innerHTML = row(xb, 'x', 'X');
    this.$.y.innerHTML = row(yb, 'y', 'Y');
    this.querySelectorAll('.as-op button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.s === this.sub)));
    // ---- desenho: estágio i em x = 30 + (n-1-i)*100
    const st = this.settled, ready = i => i < st; // carry c[i+1] pronto?
    const W = 70 + n * 120, H = 190;
    let s = `<svg class="gsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="cadeia de ${n} somadores completos">`;
    for (let i = 0; i < n; i++) {
      const x0 = 50 + (n - 1 - i) * 120, cin = r.c[i], cout = r.c[i + 1];
      const inOk = i === 0 || ready(i - 1), outOk = ready(i);
      const xi = +xb[n - 1 - i], yi = +yEff[n - 1 - i], si = +r.sum[n - 1 - i];
      s += `<rect class="blk${outOk ? '' : ' on'}" x="${x0}" y="60" width="76" height="56" rx="8"/><text x="${x0 + 38}" y="86" text-anchor="middle" style="font-weight:700">FA</text><text class="mut" x="${x0 + 38}" y="102" text-anchor="middle">estágio ${i}</text>`;
      s += `<path class="wire${xi ? ' on' : ''}" d="M${x0 + 16} 24 V60"/><text class="m" x="${x0 + 12}" y="18" text-anchor="middle">x${i}=${xi}</text>`;
      s += `<path class="wire${yi ? ' on' : ''}" d="M${x0 + 60} 24 V60"/><text class="m" x="${x0 + 64}" y="18" text-anchor="middle">${this.addsub && this.sub ? 'y' + i + "'" : 'y' + i}=${yi}</text>`;
      s += `<path class="wire${outOk && si ? ' on' : ''}" d="M${x0 + 38} 116 V148"/><text class="m" x="${x0 + 38}" y="166" text-anchor="middle" style="font-weight:700;${outOk ? '' : 'fill:var(--muted)'}">s${i}=${outOk && inOk ? si : '?'}</text>`;
      // carry de saída indo para a esquerda
      s += `<path class="wire${outOk && cout ? ' on' : ''}" d="M${x0} 88 H${x0 - 44}"/><text class="m" x="${x0 - 22}" y="80" text-anchor="middle" style="font-size:11px;${outOk ? '' : 'fill:var(--muted)'}">c${i + 1}=${outOk ? cout : '?'}</text>`;
      if (i === 0) s += `<path class="wire${cin ? ' on' : ''}" d="M${x0 + 76} 88 H${x0 + 110}"/><text class="m" x="${x0 + 94}" y="80" text-anchor="middle" style="font-size:11px">c0=${cin}</text>`;
    }
    this.$.svg.innerHTML = s + '</svg>';
    // ---- leituras
    const ub = b => parseInt(b, 2), sb = b => N.decode(b, 'c2'), f = v => String(v).replace('-', '−');
    const done = st >= n;
    const op = this.addsub && this.sub ? '−' : '+';
    const expU = this.addsub && this.sub ? ub(xb) - ub(yb) : ub(xb) + ub(yb) + this.c0;
    const expS = this.addsub && this.sub ? sb(xb) - sb(yb) : sb(xb) + sb(yb) + this.c0;
    this.$.read.innerHTML = !done ? '<div><small>resultado</small><b>esperando o carry…</b></div>' :
      `<div><small>sem sinal</small><b>${ub(xb)} ${op} ${ub(yb)}${!this.addsub && this.c0 ? ' + 1' : ''} → ${ub(r.sum)}</b><small>${expU === ub(r.sum) ? 'correto' : 'não coube em ' + n + ' bits (esperado ' + f(expU) + ')'}</small></div>
       <div><small>com sinal (C2)</small><b>${f(sb(xb))} ${op} ${f(sb(yb))} → ${f(sb(r.sum))}</b><small>${expS === sb(r.sum) ? 'correto' : 'overflow (esperado ' + f(expS) + ')'}</small></div>
       <div class="${r.cout ? 'bad' : ''}"><small>C (carry de saída c${n})</small><b>${r.cout}</b><small>importa para números sem sinal</small></div>
       <div class="${r.V ? 'bad' : ''}"><small>V = c${n} ⊕ c${n - 1}</small><b>${r.V}</b><small>overflow com sinal</small></div>
       <div><small>N (bit de sinal)</small><b>${r.N}</b></div><div><small>Z (resultado zero)</small><b>${r.Z}</b></div>`;
    if (this.showCla) {
      const c = N.cla(xb, yEff, r.c[0]);
      let t = `<table class="tt"><thead><tr><th>i</th>${[...Array(n).keys()].reverse().map(i => `<th>${i}</th>`).join('')}</tr></thead><tbody>
        <tr><td>gᵢ = xᵢyᵢ</td>${[...Array(n).keys()].reverse().map(i => `<td class="${c.g[i] ? 'one' : ''}">${c.g[i]}</td>`).join('')}</tr>
        <tr><td>pᵢ = xᵢ + yᵢ</td>${[...Array(n).keys()].reverse().map(i => `<td class="${c.p[i] ? 'one' : ''}">${c.p[i]}</td>`).join('')}</tr>
        <tr><td>cᵢ₊₁</td>${[...Array(n).keys()].reverse().map(i => `<td class="${c.c[i + 1] ? 'one' : ''}">${c.c[i + 1]}</td>`).join('')}</tr></tbody></table>`;
      this.$.cla.innerHTML = `<div class="sim-steps"><b>Carry-lookahead:</b> cada carry sai direto de g, p e c<sub>0</sub>, sem esperar o estágio anterior.<div style="margin:.4rem 0">${t}</div>` +
        [1, 2, 3].filter(k => k <= n).map(k => `c${k} = ${N.claExpr(k)}`).join('<br>') + '</div>';
    }
    this.$.msg.innerHTML = !done ? `Estágio ${st} esperando o carry c${st}… Cada somador completo só acerta a saída depois que o carry da direita chega.`
      : this.addsub && this.sub ? `Subtração: Y passou pelas portas XOR (ficou <span class="mono">${yEff}</span>) e c<sub>0</sub> = 1 completa o “+1” do complemento de 2.`
      : r.V ? '<b>Overflow:</b> o carry que entra no bit de sinal é diferente do que sai dele. O resultado com sinal está errado.'
      : 'Mude os bits ou clique em “Ver o carry se propagar”.';
  }
}
K.define('adder-sim', AdderSim);
})();
