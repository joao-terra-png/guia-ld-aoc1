/*
 * Simuladores das lições 1–3 de AOC:
 *   <addr-sim>    modos de endereçamento: onde está o dado e quantos acessos à memória
 *   <endian-sim>  o mesmo número guardado em little- e big-endian
 *   <struct-sim>  campos de uma struct na memória, com e sem alinhamento (padding)
 *   <rv-enc-sim>  instrução RISC-V ⇄ campos ⇄ hexa
 * Dependem de simkit.js e aoc.js (rv-enc-sim também de rvasm.js).
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, C = LD.aoc;
const h = (v, d) => '0x' + C.hex(v, d);

// ------------------------------------------------------------------ modos de endereçamento
const REGS0 = { R1: 7, R2: 0x48, R3: 0x40 };
const MEM0 = { 0x40: 0x50, 0x44: 17, 0x48: 0x44, 0x4C: -3, 0x50: 250, 0x54: 9 };
const HOLDS_ADDR = new Set([0x40, 0x48]); // posições que guardam endereços (mostradas em hexa)
const MODES = [
  { id: 'imm', name: 'Imediato', en: 'immediate', ins: 'LOAD R5, #12', regs: [], mem: [], acc: 0, val: 12,
    how: 'O 12 está escrito <b>dentro da instrução</b>. Nenhum acesso extra à memória.' },
  { id: 'reg', name: 'Registrador', en: 'register', ins: 'MOVE R5, R1', regs: ['R1'], mem: [], acc: 0, val: 7,
    how: 'O dado já está no registrador R1. Nenhum acesso à memória.' },
  { id: 'dir', name: 'Direto (absoluto)', en: 'direct', ins: 'LOAD R5, [0x54]', regs: [], mem: [0x54], acc: 1, val: 9,
    how: 'A instrução traz o <b>endereço</b> 0x54. Um acesso: Mem[0x54] = 9.' },
  { id: 'ind', name: 'Indireto por registrador', en: 'register indirect', ins: 'LOAD R5, (R3)', regs: ['R3'], mem: [0x40], acc: 1, val: 0x50,
    how: 'R3 guarda um endereço (0x40). Um acesso: R5 = Mem[R3] = Mem[0x40] = 0x50.' },
  { id: 'ind2', name: 'Indireto duplo (à memória)', en: 'memory indirect', ins: 'LOAD R5, ((R2))', regs: ['R2'], mem: [0x48, 0x44], acc: 2, val: 17,
    how: 'R2 = 0x48 aponta para uma posição que guarda <b>outro endereço</b>: Mem[0x48] = 0x44. Só lá está o dado: Mem[0x44] = 17. Dois acessos.' },
  { id: 'base', name: 'Base + deslocamento', en: 'base + offset', ins: 'lw R5, 12(R3)', regs: ['R3'], mem: [0x4C], acc: 1, val: -3,
    how: 'Endereço = R3 + 12 = 0x40 + 0xC = 0x4C. Um acesso: Mem[0x4C] = −3. É o modo do <span class="mono">lw</span>/<span class="mono">sw</span> do RISC-V.' },
  { id: 'pc', name: 'Relativo ao PC', en: 'PC-relative', ins: 'beq R1, R1, +16', regs: [], mem: [], acc: 0, val: null, pc: true,
    how: 'Usado em desvios: destino = PC + 16 = 0x100 + 0x10 = 0x110. Não busca dado nenhum; calcula o próximo PC.' }
];
class AddrSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.innerHTML = `<div class="sim addr-sim"><h3 class="sim-title">Onde está o dado? <small>modos de endereçamento</small></h3>
  <div class="sim-toolbar seg as-modes" role="group" aria-label="modo de endereçamento">${MODES.map((m, i) =>
    `<button type="button" data-i="${i}" aria-pressed="${i ? 'false' : 'true'}">${m.name}</button>`).join('')}</div>
  <div class="as-ins dpm-now"></div>
  <div class="sim-row" style="margin-top:.7rem">
    <table class="as-regs"><thead><tr><th>registrador</th><th>valor</th></tr></thead><tbody></tbody></table>
    <table class="as-mem"><thead><tr><th>endereço</th><th>conteúdo</th></tr></thead><tbody></tbody></table>
  </div>
  <div class="sim-msg as-msg" aria-live="polite"></div></div>`;
    this.querySelector('.as-modes').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      this.querySelectorAll('.as-modes button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      this.show(MODES[+b.dataset.i]);
    });
    this.show(MODES[0]);
  }
  show(m) {
    const regs = Object.assign({ PC: 0x100 }, REGS0);
    this.querySelector('.as-ins').innerHTML = `<span class="asm">${K.esc(m.ins)}</span> &nbsp;<span class="muted">${m.name} · <i>${m.en}</i></span>`;
    this.querySelector('.as-regs tbody').innerHTML = Object.entries(regs).map(([r, v]) =>
      `<tr class="${m.regs.includes(r) || (m.pc && r === 'PC') ? 'hl' : ''}"><td class="mono">${r}</td><td class="mono">${r === 'R1' ? v : h(v, 2)}</td></tr>`).join('') +
      `<tr class="res"><td class="mono">R5</td><td class="mono">${m.val === null ? '—' : m.id === 'ind' ? h(m.val, 2) : m.val}</td></tr>`;
    this.querySelector('.as-mem tbody').innerHTML = Object.entries(MEM0).map(([a, v]) => {
      const k = m.mem.indexOf(+a);
      return `<tr class="${k >= 0 ? 'hl' : ''}"><td class="mono">${h(+a, 2)}${k >= 0 && m.acc > 1 ? ` <span class="tag">${k + 1}º acesso</span>` : ''}</td><td class="mono">${HOLDS_ADDR.has(+a) ? h(v, 2) : v}</td></tr>`;
    }).join('');
    this.querySelector('.as-msg').innerHTML = `${m.how} <b>Acessos à memória para buscar o dado: ${m.acc}.</b>`;
  }
}
K.define('addr-sim', AddrSim);

// ------------------------------------------------------------------ endianness
class EndianSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const v0 = this.getAttribute('value') || '1A2B3C4D', a0 = this.getAttribute('addr') || '100';
    this.innerHTML = `<div class="sim endian-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Os mesmos bytes, duas ordens')}</h3>
  <div class="sim-toolbar">
    <label>Valor (hexa) <span class="mono">0x</span><input class="es-v mono" size="9" maxlength="8" value="${K.esc(v0)}"></label>
    <label>Tamanho <select class="es-s"><option value="2">2 bytes (short)</option><option value="4" selected>4 bytes (int)</option></select></label>
    <label>Endereço inicial <span class="mono">0x</span><input class="es-a mono" size="5" maxlength="4" value="${K.esc(a0)}"></label>
  </div>
  <div class="sim-row es-out"></div>
  <div class="sim-msg es-msg" aria-live="polite"></div></div>`;
    this.querySelectorAll('input,select').forEach(x => x.addEventListener('input', () => this.render()));
    this.render();
  }
  render() {
    const q = s => this.querySelector(s), n = +q('.es-s').value;
    const vs = q('.es-v').value.trim(), as = q('.es-a').value.trim();
    if (!/^[0-9a-f]{1,8}$/i.test(vs) || !/^[0-9a-f]{1,4}$/i.test(as)) { q('.es-msg').className = 'sim-msg es-msg no'; q('.es-msg').textContent = 'Use só dígitos hexadecimais (0–9, A–F).'; return; }
    const v = parseInt(vs, 16) % 2 ** (8 * n), a = parseInt(as, 16);
    const col = (little) => {
      const b = C.mem.bytesOf(v, n, little);
      return `<div><h4>${little ? 'Little-endian <small>(RISC-V)</small>' : 'Big-endian'}</h4><table class="es-tab"><thead><tr><th>endereço</th><th>byte</th></tr></thead><tbody>` +
        b.map((x, k) => `<tr><td class="mono">${h(a + k, 3)}</td><td class="mono byte b${little ? k : n - 1 - k}">${C.hex(x, 2)}</td></tr>`).join('') + '</tbody></table></div>';
    };
    q('.es-out').innerHTML = `<div class="es-num"><h4>O número</h4><div class="mono es-big">0x${C.mem.bytesOf(v, n, false).map((x, k) => `<span class="byte b${n - 1 - k}">${C.hex(x, 2)}</span>`).join('')}</div>
      <small class="muted">MSB à esquerda, LSB à direita</small></div>` + col(true) + col(false);
    const lb = C.mem.bytesOf(v, n, true)[0];
    q('.es-msg').className = 'sim-msg es-msg';
    q('.es-msg').innerHTML = `Mesma cor = mesmo byte. Em little-endian, o byte do endereço ${h(a, 3)} é o <b>menos</b> significativo (${C.hex(lb, 2)}); um <span class="mono">lbu</span> nesse endereço devolve 0x${C.hex(lb, 2)}. Em big-endian, devolveria 0x${C.hex(C.mem.bytesOf(v, n, false)[0], 2)}.`;
  }
}
K.define('endian-sim', EndianSim);

// ------------------------------------------------------------------ struct na memória
const TYPE_LIST = ['char', 'short', 'int', 'double'];
class StructSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const J = K.readJSON(this) || {};
    this.fields = J.fields || [{ name: 'tipo', type: 'char' }, { name: 'id', type: 'int' }, { name: 'ano', type: 'short' }, { name: 'nota', type: 'char' }];
    this.innerHTML = `<div class="sim struct-sim"><h3 class="sim-title">${K.esc(J.title || 'Uma struct na memória')}</h3>
  <div class="sim-toolbar">
    <label class="chk"><input type="checkbox" class="ss-al" checked> memória alinhada</label>
    <label class="chk"><input type="checkbox" class="ss-tail" checked> completar o fim (sizeof)</label>
    <span class="sep"></span>
    <button type="button" class="btn small ss-add">+ campo</button>
    <button type="button" class="btn small ss-sort">Ordenar do maior para o menor</button>
  </div>
  <div class="ss-fields"></div>
  <div class="ss-grid" aria-label="bytes da memória"></div>
  <div class="readout ss-read"></div>
  <div class="sim-msg ss-msg" aria-live="polite"></div></div>`;
    const q = s => this.querySelector(s);
    q('.ss-al').addEventListener('change', () => this.render());
    q('.ss-tail').addEventListener('change', () => this.render());
    q('.ss-add').addEventListener('click', () => { if (this.fields.length < 8) { this.fields.push({ name: 'c' + this.fields.length, type: 'char' }); this.render(); } });
    q('.ss-sort').addEventListener('click', () => { this.fields.sort((x, y) => C.mem.TYPES[y.type] - C.mem.TYPES[x.type]); this.render(); });
    q('.ss-fields').addEventListener('change', e => {
      const i = +e.target.dataset.i; if (Number.isNaN(i)) return;
      if (e.target.tagName === 'SELECT') this.fields[i].type = e.target.value; else this.fields[i].name = e.target.value.trim().slice(0, 8) || '?';
      this.render();
    });
    q('.ss-fields').addEventListener('click', e => {
      const b = e.target.closest('button[data-del]'); if (!b || this.fields.length < 2) return;
      this.fields.splice(+b.dataset.del, 1); this.render();
    });
    this.render();
  }
  render() {
    const q = s => this.querySelector(s), al = q('.ss-al').checked;
    q('.ss-tail').disabled = !al;
    q('.ss-fields').innerHTML = this.fields.map((f, i) => `<span class="ss-f c${i}"><select data-i="${i}" aria-label="tipo do campo ${i + 1}">${TYPE_LIST.map(t => `<option${t === f.type ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <input data-i="${i}" value="${K.esc(f.name)}" size="5" aria-label="nome do campo ${i + 1}"><button type="button" data-del="${i}" title="remover" aria-label="remover campo ${i + 1}">×</button></span>`).join('');
    const L = C.mem.layout(this.fields, { aligned: al, tail: al && q('.ss-tail').checked });
    const own = new Array(L.size).fill(-1);
    L.items.forEach((it, i) => { for (let k = 0; k < it.size; k++) own[it.addr + k] = i; });
    q('.ss-grid').innerHTML = own.map((o, a) => `<div class="ss-b ${o < 0 ? 'pad' : 'c' + o}${a % 4 === 0 ? ' w' : ''}" title="byte ${a}${o < 0 ? ': padding' : ': ' + K.esc(this.fields[o].name)}"><small>${a}</small><span>${o < 0 ? '' : K.esc(this.fields[o].name)}</span></div>`).join('');
    q('.ss-read').innerHTML = `<div><small>tamanho (sizeof)</small><b>${L.size} bytes</b></div><div class="${L.pad ? 'bad' : 'good'}"><small>padding</small><b>${L.pad} bytes</b></div>
      <div><small>soma dos campos</small><b>${L.size - L.pad} bytes</b></div>`;
    q('.ss-msg').innerHTML = al
      ? 'Cada campo começa num endereço múltiplo do seu tamanho (char: qualquer; short: par; int: múltiplo de 4; double: de 8). Os quadrados riscados são <b>padding</b>.' + (q('.ss-tail').checked && L.tailPad ? ` No fim entram ${L.tailPad} byte(s) para o tamanho ser múltiplo de ${L.maxAlign} — assim um vetor dessas structs continua alinhado.` : '')
      : 'Sem alinhamento os campos ficam colados: ocupa menos, mas um int pode atravessar duas palavras, e o hardware precisaria de dois acessos para lê-lo.';
  }
}
K.define('struct-sim', StructSim);

// ------------------------------------------------------------------ codificação RISC-V
const FMT_INFO = { R: 'registrador-registrador', I: 'imediato / load / jalr', S: 'store', B: 'desvio condicional', U: 'imediato alto (lui/auipc)', J: 'salto (jal)' };
class RvEncSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.innerHTML = `<div class="sim rv-enc-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Montar e desmontar uma instrução')}</h3>
  <div class="sim-toolbar">
    <label>Assembly <input class="re-asm mono" size="24" value="${K.esc(this.getAttribute('value') || 'addi a0, a1, -5')}" spellcheck="false" autocomplete="off"></label>
    <label>Hexa <span class="mono">0x</span><input class="re-hex mono" size="9" maxlength="8" spellcheck="false" autocomplete="off"></label>
  </div>
  <div class="re-fields"></div>
  <div class="sim-msg re-msg" aria-live="polite"></div>
  <p class="hint">Desvios e saltos: escreva o <b>deslocamento</b> em bytes no lugar do rótulo (por exemplo <span class="mono">beq t0, t1, -8</span> ou <span class="mono">jal ra, 24</span>).</p></div>`;
    const qa = this.querySelector('.re-asm'), qh = this.querySelector('.re-hex');
    qa.addEventListener('input', () => this.fromAsm());
    qh.addEventListener('input', () => this.fromHex());
    this.fromAsm();
  }
  fromAsm() {
    const src = this.querySelector('.re-asm').value.trim(), msg = this.querySelector('.re-msg');
    if (!src) return;
    const p = LD.rvasm.assemble(src);
    if (p.errors.length) { msg.className = 'sim-msg re-msg no'; msg.textContent = p.errors[0].msg; return; }
    if (p.textEnd !== 4) { msg.className = 'sim-msg re-msg warn'; msg.innerHTML = `Isso é uma <b>pseudo-instrução</b> que vira ${p.textEnd / 4} instruções reais. Mostrando a primeira.`; }
    else msg.className = 'sim-msg re-msg';
    const w = (p.mem[0] | p.mem[1] << 8 | p.mem[2] << 16 | p.mem[3] << 24) >>> 0;
    this.querySelector('.re-hex').value = C.hex(w);
    this.show(w, p.textEnd !== 4);
  }
  fromHex() {
    const s = this.querySelector('.re-hex').value.trim(), msg = this.querySelector('.re-msg');
    if (!/^[0-9a-f]{8}$/i.test(s)) { msg.className = 'sim-msg re-msg warn'; msg.textContent = 'Digite os 8 dígitos hexadecimais da instrução.'; return; }
    const d = C.dec.decode(parseInt(s, 16));
    if (d.error) { msg.className = 'sim-msg re-msg no'; msg.textContent = d.error; this.querySelector('.re-fields').innerHTML = ''; return; }
    this.querySelector('.re-asm').value = d.asm; msg.className = 'sim-msg re-msg';
    this.show(parseInt(s, 16), false);
  }
  show(w, pseudo) {
    const d = C.dec.decode(w), msg = this.querySelector('.re-msg');
    if (d.error) { msg.className = 'sim-msg re-msg no'; msg.textContent = d.error; return; }
    const means = f => {
      if (/^r[sd]/.test(f.name)) return `x${f.value} = ${C.dec.ABI[f.value]}`;
      if (f.name === 'opcode') return `${f.bits} → tipo ${d.fmt}`;
      if (f.name === 'funct3' || f.name === 'funct7') return 'escolhe a operação';
      return 'pedaço do imediato';
    };
    this.querySelector('.re-fields').innerHTML = `<div class="re-row">${d.fields.map(f => {
      const wd = f.hi - f.lo + 1;
      return `<div class="re-f ${f.name.startsWith('imm') ? 'imm' : f.name}" style="flex:${wd} 1 0">
        <small class="re-pos">${f.hi === f.lo ? f.hi : f.hi + ' … ' + f.lo}</small><b class="mono">${f.bits}</b><span class="re-n">${K.esc(f.name)}</span><span class="re-m">${means(f)}</span></div>`;
    }).join('')}</div>
    <div class="readout"><div><small>formato</small><b>${d.fmt}</b><small>${FMT_INFO[d.fmt]}</small></div>
      <div><small>imediato (decimal)</small><b>${d.fmt === 'R' ? '—' : d.fmt === 'U' ? '0x' + (d.imm >>> 12).toString(16) + ' (<< 12)' : d.imm}</b></div>
      <div><small>palavra de 32 bits</small><b>0x${C.hex(w)}</b></div>
      <div><small>desmontada</small><b>${K.esc(d.asm)}</b></div></div>`;
    if (!pseudo && msg.className === 'sim-msg re-msg') msg.innerHTML = d.fmt === 'B' ? 'O imediato do desvio é sempre par: o bit 0 não é guardado, e os bits 12 e 11 ficam em lugares "estranhos" para rs1, rs2 e funct3 não saírem do lugar.'
      : d.fmt === 'S' ? 'No store não há rd: os 5 bits onde ficaria o rd guardam a parte baixa do imediato.'
      : 'opcode, rd, funct3, rs1 e rs2 ficam sempre nas mesmas posições em todos os formatos.';
  }
}
K.define('rv-enc-sim', RvEncSim);
})();
