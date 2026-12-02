/*
 * Simuladores das lições 11 e 12 de AOC:
 *   <cache-sim>  sequência de acessos numa cache (direta, n vias, totalmente associativa), com tag/índice/offset
 *   <vm-sim>     tradução de endereços virtuais com TLB, tabela de páginas e faltas de página
 * Configuração inicial em <script type="application/json">. Dependem de simkit.js e aoc.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, C = LD.aoc;
const parseAddr = t => { const w = /^w/i.test(t), s = t.replace(/^[rw]/i, ''); const v = /^0x/i.test(s) ? parseInt(s, 16) : /^\d+$/.test(s) ? +s : NaN; return { w, v, hex: /^0x/i.test(s) }; };

// ------------------------------------------------------------------ cache
class CacheSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const J = Object.assign({ blocks: 8, ways: 1, blockSize: 1, policy: 'LRU', write: 'WB', addrBits: 8, seq: '3 11 3 19 11 3 27 11' }, K.readJSON(this) || {});
    const opt = (vals, cur, lab = v => v) => vals.map(v => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${lab(v)}</option>`).join('');
    this.innerHTML = `<div class="sim cache-sim"><h3 class="sim-title">${K.esc(J.title || 'Simulador de cache')}</h3>
  <div class="sim-toolbar">
    <label>blocos <select class="cs-blocks">${opt([2, 4, 8, 16], J.blocks)}</select></label>
    <label>associatividade <select class="cs-ways">${opt([1, 2, 4, 16], J.ways, v => v === 1 ? 'direta (1 via)' : v === 16 ? 'totalmente associativa' : v + ' vias')}</select></label>
    <label>bloco <select class="cs-bs">${opt([1, 2, 4, 8, 16], J.blockSize, v => v + (v > 1 ? ' endereços' : ' endereço'))}</select></label>
    <label>substituição <select class="cs-pol">${opt(['LRU', 'FIFO'], J.policy)}</select></label>
    <label>escrita <select class="cs-wr">${opt(['WB', 'WT'], J.write, v => v === 'WB' ? 'write-back + allocate' : 'write-through + no-allocate')}</select></label>
    <label>endereço de <select class="cs-ab">${opt([8, 16, 32], J.addrBits, v => v + ' bits')}</select></label>
  </div>
  <div class="sim-toolbar"><label>Acessos <input class="cs-seq mono" size="34" value="${K.esc(J.seq)}" spellcheck="false"></label>
    <button type="button" class="btn small" data-act="reset">⟲</button><button type="button" class="btn small primary" data-act="step">Próximo ▶</button><button type="button" class="btn small" data-act="all">Todos ▶▶</button></div>
  <p class="hint">Decimal ou 0x…; ponha W na frente para escrita (ex.: <span class="mono">W12</span>).</p>
  <div class="cs-split mono small"></div>
  <div class="sim-row"><div class="table-wrap"><table class="cs-state dpm-table"></table></div>
    <div class="table-wrap cs-logwrap"><table class="cs-log dpm-table"></table></div></div>
  <div class="readout cs-read"></div>
  <div class="sim-msg cs-msg" aria-live="polite"></div></div>`;
    this.querySelectorAll('select, .cs-seq').forEach(x => x.addEventListener('change', () => this.build()));
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b || !this.cache) return;
      if (b.dataset.act === 'reset') this.build();
      else if (b.dataset.act === 'step') this.next();
      else while (this.pos < this.seq.length) this.next(true);
      this.render();
    });
    this.build();
  }
  build() {
    const q = s => this.querySelector(s), blocks = +q('.cs-blocks').value;
    let ways = +q('.cs-ways').value; if (ways > blocks) ways = blocks;
    this.full = +q('.cs-ways').value >= blocks;
    this.cache = new C.Cache({ blocks, ways, blockSize: +q('.cs-bs').value, policy: q('.cs-pol').value, write: q('.cs-wr').value });
    this.addrBits = +q('.cs-ab').value;
    this.seq = q('.cs-seq').value.split(/[\s,;]+/).filter(Boolean).map(parseAddr);
    this.bad = this.seq.find(a => Number.isNaN(a.v) || a.v < 0 || a.v >= 2 ** this.addrBits);
    this.pos = 0; this.last = null; this.render();
  }
  next(silent) {
    if (this.bad || this.pos >= this.seq.length) return;
    const a = this.seq[this.pos++]; this.last = this.cache.access(a.v, a.w);
    if (!silent) this.render();
  }
  render() {
    const q = s => this.querySelector(s), c = this.cache, F = c.addrFields(this.addrBits), msg = q('.cs-msg');
    const split = v => { const b = C.bin(v, this.addrBits); return `<span class="tg">${b.slice(0, F.tag)}</span><span class="ix">${b.slice(F.tag, F.tag + F.index)}</span><span class="of">${b.slice(F.tag + F.index)}</span>`; };
    q('.cs-split').innerHTML = `Endereço de ${this.addrBits} bits = <span class="tg">tag: ${F.tag} bits</span> | <span class="ix">índice: ${F.index} bits${F.index ? '' : ' (não há: totalmente associativa)'}</span> | <span class="of">offset: ${F.offset} bits</span>
      <span class="muted"> — ${c.sets} conjunto${c.sets > 1 ? 's' : ''} de ${c.cfg.ways} via${c.cfg.ways > 1 ? 's' : ''}; bloco de ${c.cfg.blockSize}</span>`;
    let h = `<thead><tr><th>${c.sets > 1 ? 'índice' : ''}</th>${Array.from({ length: c.cfg.ways }, (_, w) => `<th>${c.cfg.ways > 1 ? 'via ' + w : 'linha'}</th>`).join('')}</tr></thead><tbody>`;
    c.lines.forEach((set, i) => {
      h += `<tr class="${this.last && this.last.index === i ? 'cur' : ''}"><td>${c.sets > 1 ? C.bin(i, c.idxBits) + ' (' + i + ')' : ''}</td>` + set.map((l, w) => {
        const hot = this.last && this.last.index === i && this.last.way === w;
        return `<td class="${hot ? (this.last.hit ? 'hit' : 'miss') : ''}">${l.valid ? `V=1 tag ${l.tag}<br><small>bloco ${l.block}${l.dirty ? ' · sujo' : ''}</small>` : '<span class="muted">V=0</span>'}</td>`;
      }).join('') + '</tr>';
    });
    q('.cs-state').innerHTML = h + '</tbody>';
    q('.cs-log').innerHTML = `<thead><tr><th>#</th><th>endereço</th><th>bits</th><th>bloco</th><th>tag</th>${c.sets > 1 ? '<th>índice</th>' : ''}<th></th></tr></thead><tbody>` +
      c.log.map((e, k) => `<tr class="${k === c.log.length - 1 ? 'cur' : ''}"><td>${k + 1}</td><td>${e.write ? 'W ' : ''}${this.fmtA(e.addr, k)}</td><td>${split(e.addr)}</td><td>${e.block}</td><td>${e.tag}</td>${c.sets > 1 ? `<td>${e.index}</td>` : ''}<td class="${e.hit ? 'hit' : 'miss'}">${e.hit ? 'hit' : 'miss'}</td></tr>`).join('') + '</tbody>';
    const wrap = q('.cs-logwrap'); wrap.scrollTop = wrap.scrollHeight;
    const s = c.stats, tot = s.hits + s.misses;
    q('.cs-read').innerHTML = `<div class="good"><small>hits</small><b>${s.hits}</b></div><div class="bad"><small>misses</small><b>${s.misses}</b></div>
      <div><small>taxa de acerto</small><b>${tot ? (100 * s.hits / tot).toFixed(1).replace('.', ',') + '%' : '—'}</b></div>
      <div><small>${c.cfg.write === 'WB' ? 'blocos sujos escritos de volta' : 'escritas na memória'}</small><b>${c.cfg.write === 'WB' ? s.writeBacks : s.memWrites}</b></div>`;
    if (this.bad) { msg.className = 'sim-msg cs-msg no'; msg.textContent = `Endereço inválido na lista (precisa caber em ${this.addrBits} bits).`; return; }
    msg.className = 'sim-msg cs-msg';
    const e = this.last;
    if (!e) { msg.innerHTML = `${this.seq.length} acessos na fila. Clique em “Próximo”.`; return; }
    const where = c.sets === 1 ? 'qualquer linha (totalmente associativa)' : `conjunto ${e.index} (bloco ${e.block} mod ${c.sets})`;
    msg.innerHTML = `Endereço ${this.fmtA(e.addr, this.pos - 1)} → bloco ${e.block} (endereço ÷ ${c.cfg.blockSize}), vai para ${where}, tag ${e.tag}. ` +
      (e.hit ? '<b>Hit:</b> a tag está lá com V = 1.' : e.noAlloc ? '<b>Miss de escrita</b> sem alocação: escreve direto na memória e não traz o bloco.'
        : `<b>Miss</b>${e.victim ? `: o conjunto está cheio, sai o bloco ${e.victim.block} (${c.cfg.policy === 'LRU' ? 'usado há mais tempo' : 'que entrou primeiro'})${e.writeBack ? ', que estava sujo e é escrito na memória antes' : ''}` : ': havia espaço livre'}.`) +
      (this.pos >= this.seq.length ? ' <b>Fim da sequência.</b>' : '');
  }
}
// mostra o endereço na base em que foi digitado
CacheSim.prototype.fmtA = function (v, k) { return this.seq[k] && this.seq[k].hex ? '0x' + v.toString(16).toUpperCase() : String(v); };
K.define('cache-sim', CacheSim);

// ------------------------------------------------------------------ memória virtual
class VmSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.J = Object.assign({ pageSize: 256, vaBits: 12, frames: 4, tlbSize: 2, map: { 0: 1, 3: 0, 5: 3 }, seq: '0x0A4 0x31C 0x0F0 0x7B0 W0x320 0x210 0x5FC 0x090' }, K.readJSON(this) || {});
    this.innerHTML = `<div class="sim vm-sim"><h3 class="sim-title">${K.esc(this.J.title || 'Tradução de endereços com TLB')}</h3>
  <p class="small vm-cfg"></p>
  <div class="sim-toolbar"><label>Endereços virtuais <input class="vm-seq mono" size="40" value="${K.esc(this.J.seq)}" spellcheck="false"></label>
    <button type="button" class="btn small" data-act="reset">⟲</button><button type="button" class="btn small primary" data-act="step">Próximo ▶</button><button type="button" class="btn small" data-act="all">Todos ▶▶</button></div>
  <div class="vm-now dpm-now"></div>
  <div class="sim-row vm-row">
    <div><b class="small">TLB</b><table class="vm-tlb dpm-table"></table></div>
    <div><b class="small">Tabela de páginas</b><div class="table-wrap vm-ptwrap"><table class="vm-pt dpm-table"></table></div></div>
    <div><b class="small">Memória física</b><table class="vm-fr dpm-table"></table></div>
  </div>
  <div class="readout vm-read"></div>
  <div class="sim-msg vm-msg" aria-live="polite"></div></div>`;
    this.querySelector('.vm-seq').addEventListener('change', () => this.build());
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'reset') this.build(); else if (b.dataset.act === 'step') this.next(); else { while (this.pos < this.seq.length) this.next(true); this.render(); }
    });
    this.build();
  }
  build() {
    const J = this.J; this.vm = new C.VM(J);
    this.hexd = Math.ceil(J.vaBits / 4); this.offd = Math.round(Math.log2(J.pageSize));
    this.querySelector('.vm-cfg').innerHTML = `Endereço virtual de ${J.vaBits} bits, páginas de ${J.pageSize} bytes (offset = ${this.offd} bits, VPN = ${J.vaBits - this.offd} bits → ${this.vm.vpns} páginas virtuais), ${J.frames} molduras físicas, TLB de ${J.tlbSize} entradas. Substituição: LRU.`;
    this.seq = this.querySelector('.vm-seq').value.split(/[\s,;]+/).filter(Boolean).map(parseAddr);
    this.bad = this.seq.find(a => Number.isNaN(a.v) || a.v < 0 || a.v >= 2 ** J.vaBits);
    this.pos = 0; this.last = null; this.render();
  }
  next(silent) {
    if (this.bad || this.pos >= this.seq.length) return;
    const a = this.seq[this.pos++]; this.last = this.vm.access(a.v, a.w); if (!silent) this.render();
  }
  render() {
    const q = s => this.querySelector(s), vm = this.vm, e = this.last, hx = (v, d) => '0x' + C.hex(v, d), msg = q('.vm-msg');
    const offHex = this.offd / 4, vpnHex = this.hexd - offHex;
    q('.vm-tlb').innerHTML = '<thead><tr><th>VPN</th><th>PPN</th></tr></thead><tbody>' + (vm.tlb.length ? vm.tlb.map(t => `<tr class="${e && t.vpn === e.vpn ? 'cur' : ''}"><td>${t.vpn}</td><td>${t.ppn}</td></tr>`).join('') : '<tr><td colspan="2" class="muted">vazia</td></tr>') + '</tbody>';
    q('.vm-pt').innerHTML = '<thead><tr><th>VPN</th><th>V</th><th>PPN</th><th>D</th></tr></thead><tbody>' + vm.pt.map((p, v) =>
      `<tr class="${e && v === e.vpn ? 'cur' : ''}${p.valid ? '' : ' off'}"><td>${v}</td><td>${p.valid}</td><td>${p.valid ? p.ppn : 'disco'}</td><td>${p.valid ? p.dirty : ''}</td></tr>`).join('') + '</tbody>';
    q('.vm-fr').innerHTML = '<thead><tr><th>moldura</th><th>página</th></tr></thead><tbody>' + vm.frames.map((v, f) =>
      `<tr class="${e && e.ppn === f ? 'cur' : ''}"><td>${f}</td><td>${v === null ? '<span class="muted">livre</span>' : 'virtual ' + v}</td></tr>`).join('') + '</tbody>';
    const s = vm.stats;
    q('.vm-read').innerHTML = `<div class="good"><small>TLB hits</small><b>${s.tlbHits}</b></div><div><small>TLB misses</small><b>${s.tlbMisses}</b></div>
      <div class="bad"><small>faltas de página</small><b>${s.faults}</b></div><div><small>páginas sujas devolvidas ao disco</small><b>${s.diskWrites}</b></div>`;
    if (this.bad) { msg.className = 'sim-msg vm-msg no'; msg.textContent = `Endereço inválido: precisa caber em ${this.J.vaBits} bits (até 0x${C.hex(2 ** this.J.vaBits - 1, this.hexd)}).`; q('.vm-now').innerHTML = ''; return; }
    msg.className = 'sim-msg vm-msg';
    if (!e) { q('.vm-now').innerHTML = '<span class="muted">nenhum acesso ainda</span>'; msg.innerHTML = `${this.seq.length} acessos na fila. As páginas ${Object.keys(this.J.map).join(', ')} já estão na RAM.`; return; }
    const va = C.hex(e.va, this.hexd), pa = C.hex(e.pa, Math.ceil(Math.log2(this.J.frames * this.J.pageSize) / 4));
    q('.vm-now').innerHTML = `${e.write ? 'escrita' : 'leitura'} em <span class="asm">0x<span class="vpn">${va.slice(0, vpnHex)}</span><span class="off">${va.slice(vpnHex)}</span></span>
      → VPN ${e.vpn}, offset 0x${va.slice(vpnHex)} → PPN ${e.ppn} → físico <span class="asm">0x<span class="vpn">${pa.slice(0, pa.length - offHex)}</span><span class="off">${pa.slice(-offHex)}</span></span>`;
    msg.innerHTML = (e.tlbHit ? '<b>TLB hit:</b> a tradução já estava na TLB; nenhum acesso à tabela de páginas.'
      : e.fault ? `<b>TLB miss e falta de página:</b> a página ${e.vpn} não estava na RAM (V = 0). O sistema operacional a traz do disco ${e.evicted ? `para a moldura ${e.evicted.ppn}, tirando a página ${e.evicted.vpn} (a usada há mais tempo)${e.evicted.dirty ? ', que estava suja e é escrita no disco antes' : ''}` : `para a moldura livre ${e.ppn}`}, atualiza a tabela e a TLB.`
      : `<b>TLB miss</b>, mas a página está na RAM: a tradução é lida da tabela de páginas e copiada para a TLB${e.tlbEvicted != null ? ` (sai a entrada da página ${e.tlbEvicted})` : ''}.`) +
      ' O offset passa igual: só o número da página muda.';
  }
}
K.define('vm-sim', VmSim);
})();
