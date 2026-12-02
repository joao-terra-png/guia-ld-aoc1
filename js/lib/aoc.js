/*
 * Modelos de AOC usados pelas lições 1–6 e 8–12 (LDAOC.aoc). Sem DOM: os testes rodam no Node.
 *   mem     endianness e layout de structs com alinhamento
 *   dec     decodificador / desmontador do RV32I (+ RV32M)
 *   alu     ULA de 1 bit replicada (estilo Patterson & Hennessy) e a ULA de 3 bits de controle (Harris)
 *   mono    tabelas de controle e tempos do monociclo
 *   pipe    diagrama de pipeline com paradas, encaminhamento e descarte
 *   md      multiplicação (algoritmos 1, 2, 3) e divisão com restauração, passo a passo
 *   fp      formatos de ponto flutuante (IEEE 754 e minifloats) e soma passo a passo
 *   Cache   cache direta / associativa por conjunto / totalmente associativa
 *   VM      tradução de endereços com tabela de páginas e TLB
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};
const hex = (v, d = 8) => (v >>> 0).toString(16).toUpperCase().padStart(d, '0');
const bin = (v, n) => { let s = ''; for (let i = n - 1; i >= 0; i--) s += Math.floor(Number(v) / 2 ** i) % 2; return s; };
const log2 = x => Math.round(Math.log2(x));
const isPow2 = x => x > 0 && 2 ** log2(x) === x;

// ===================================================================== memória
const TYPES = { char: 1, short: 2, int: 4, float: 4, double: 8, 'long long': 8, 'ponteiro': 4 };
// bytes de um valor (até 4 bytes), do endereço menor para o maior
function bytesOf(v, size, little = true) {
  const b = []; for (let k = 0; k < size; k++) b.push(Math.floor((v >>> 0) / 2 ** (8 * k)) % 256);
  return little ? b : b.reverse();
}
/*
 * fields = [{name, type}] (type em TYPES ou {size}). opts = {aligned, base, tail}
 * tail: completa o fim até múltiplo do maior alinhamento (como o sizeof de uma struct em C).
 * Devolve {items: [{name, type, size, addr, padBefore}], end, size, pad}
 */
function layout(fields, opts = {}) {
  const aligned = opts.aligned !== false, base = opts.base || 0;
  let at = base, pad = 0, maxA = 1;
  const items = fields.map(f => {
    const size = typeof f.type === 'object' ? f.type.size : TYPES[f.type];
    if (!size) throw new Error('tipo desconhecido: ' + f.type);
    const al = aligned ? Math.min(size, 8) : 1;
    maxA = Math.max(maxA, al);
    const p = (al - at % al) % al; pad += p; at += p;
    const it = { name: f.name, type: f.type, size, addr: at, padBefore: p };
    at += size; return it;
  });
  let tailPad = 0;
  if (opts.tail && aligned) { tailPad = (maxA - (at - base) % maxA) % maxA; at += tailPad; pad += tailPad; }
  return { items, end: at, size: at - base, pad, tailPad, maxAlign: maxA };
}

// ===================================================================== decodificador
const ABI = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7',
  's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
const FIELDS = {
  R: [['funct7', 31, 25], ['rs2', 24, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['rd', 11, 7], ['opcode', 6, 0]],
  I: [['imm[11:0]', 31, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['rd', 11, 7], ['opcode', 6, 0]],
  S: [['imm[11:5]', 31, 25], ['rs2', 24, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['imm[4:0]', 11, 7], ['opcode', 6, 0]],
  B: [['imm[12|10:5]', 31, 25], ['rs2', 24, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['imm[4:1|11]', 11, 7], ['opcode', 6, 0]],
  U: [['imm[31:12]', 31, 12], ['rd', 11, 7], ['opcode', 6, 0]],
  J: [['imm[20|10:1|11|19:12]', 31, 12], ['rd', 11, 7], ['opcode', 6, 0]]
};
const RN = { '0,0': 'add', '0,32': 'sub', '1,0': 'sll', '2,0': 'slt', '3,0': 'sltu', '4,0': 'xor', '5,0': 'srl', '5,32': 'sra', '6,0': 'or', '7,0': 'and',
  '0,1': 'mul', '1,1': 'mulh', '2,1': 'mulhsu', '3,1': 'mulhu', '4,1': 'div', '5,1': 'divu', '6,1': 'rem', '7,1': 'remu' };
const IN = ['addi', 'slli', 'slti', 'sltiu', 'xori', 'srli', 'ori', 'andi'];
const LN = { 0: 'lb', 1: 'lh', 2: 'lw', 4: 'lbu', 5: 'lhu' }, SN = { 0: 'sb', 1: 'sh', 2: 'sw' };
const BN = { 0: 'beq', 1: 'bne', 4: 'blt', 5: 'bge', 6: 'bltu', 7: 'bgeu' };
const bits = (w, hi, lo) => Math.floor((w >>> 0) / 2 ** lo) % 2 ** (hi - lo + 1);
function immOf(w, fmt) {
  w |= 0;
  switch (fmt) {
    case 'I': return w >> 20;
    case 'S': return ((w >> 25) << 5) | ((w >> 7) & 31);
    case 'B': return ((w >> 31) << 12) | (((w >> 7) & 1) << 11) | (((w >> 25) & 63) << 5) | (((w >> 8) & 15) << 1);
    case 'U': return (w & 0xfffff000) | 0;
    case 'J': return ((w >> 31) << 20) | (((w >> 12) & 255) << 12) | (((w >> 20) & 1) << 11) | (((w >> 21) & 1023) << 1);
  }
  return 0;
}
/* decode(w) → {fmt, name, rd, rs1, rs2, funct3, funct7, opcode, imm, asm, reads, writes, kind, fields} ou {error} */
function decode(w) {
  w >>>= 0;
  const op = w & 0x7f, rd = bits(w, 11, 7), f3 = bits(w, 14, 12), rs1 = bits(w, 19, 15), rs2 = bits(w, 24, 20), f7 = bits(w, 31, 25);
  const r = n => ABI[n];
  let o = null;
  switch (op) {
    case 0x33: { const name = RN[f3 + ',' + f7]; if (name) o = { fmt: 'R', name, asm: `${name} ${r(rd)}, ${r(rs1)}, ${r(rs2)}`, reads: [rs1, rs2], writes: rd, kind: /^(mul|div|rem)/.test(name) ? 'muldiv' : 'alu' }; break; }
    case 0x13: {
      let name = IN[f3], imm = immOf(w, 'I');
      if (f3 === 1 && f7 !== 0) break;
      if (f3 === 5) { if (f7 === 32) name = 'srai'; else if (f7 !== 0) break; imm = rs2; }
      if (f3 === 1) imm = rs2;
      o = { fmt: 'I', name, imm, asm: `${name} ${r(rd)}, ${r(rs1)}, ${imm}`, reads: [rs1], writes: rd, kind: 'alu' }; break;
    }
    case 0x03: { const name = LN[f3]; if (!name) break; const imm = immOf(w, 'I'); o = { fmt: 'I', name, imm, asm: `${name} ${r(rd)}, ${imm}(${r(rs1)})`, reads: [rs1], writes: rd, kind: 'load' }; break; }
    case 0x23: { const name = SN[f3]; if (!name) break; const imm = immOf(w, 'S'); o = { fmt: 'S', name, imm, asm: `${name} ${r(rs2)}, ${imm}(${r(rs1)})`, reads: [rs1, rs2], writes: 0, kind: 'store' }; break; }
    case 0x63: { const name = BN[f3]; if (!name) break; const imm = immOf(w, 'B'); o = { fmt: 'B', name, imm, asm: `${name} ${r(rs1)}, ${r(rs2)}, ${imm >= 0 ? '+' : ''}${imm}`, reads: [rs1, rs2], writes: 0, kind: 'branch' }; break; }
    case 0x37: case 0x17: { const name = op === 0x37 ? 'lui' : 'auipc', imm = immOf(w, 'U'); o = { fmt: 'U', name, imm, asm: `${name} ${r(rd)}, 0x${(imm >>> 12).toString(16)}`, reads: [], writes: rd, kind: 'alu' }; break; }
    case 0x6f: { const imm = immOf(w, 'J'); o = { fmt: 'J', name: 'jal', imm, asm: `jal ${r(rd)}, ${imm >= 0 ? '+' : ''}${imm}`, reads: [], writes: rd, kind: 'jump' }; break; }
    case 0x67: { if (f3) break; const imm = immOf(w, 'I'); o = { fmt: 'I', name: 'jalr', imm, asm: `jalr ${r(rd)}, ${imm}(${r(rs1)})`, reads: [rs1], writes: rd, kind: 'jump' }; break; }
    case 0x73: if (w === 0x73) o = { fmt: 'I', name: 'ecall', imm: 0, asm: 'ecall', reads: [17, 10], writes: 0, kind: 'system' };
      else if (w === 0x00100073) o = { fmt: 'I', name: 'ebreak', imm: 1, asm: 'ebreak', reads: [], writes: 0, kind: 'system' };
      break;
  }
  if (!o) return { error: `0x${hex(w)} não é uma instrução RV32I/M conhecida` };
  o.reads = o.reads.filter(x => x !== 0);
  Object.assign(o, { opcode: op, rd, rs1, rs2, funct3: f3, funct7: f7, word: w });
  o.fields = FIELDS[o.fmt].map(([name, hi, lo]) => ({ name, hi, lo, bits: bin(bits(w, hi, lo), hi - lo + 1), value: bits(w, hi, lo) }));
  return o;
}

// ===================================================================== ULA
/* ULA de 1 bit (Figura do P&H): op 0 AND, 1 OR, 2 soma, 3 Less */
function alu1(a, b, cin, less, binvert, op) {
  const bb = binvert ? 1 - b : b;
  const and = a & bb, or = a | bb, sum = a ^ bb ^ cin, cout = (a & bb) | ((a ^ bb) & cin);
  return { bb, and, or, sum, cout, result: [and, or, sum, less][op] };
}
/* ULA de n bits: a, b sem sinal (0…2^n−1). ctl = {bnegate, op}. fixSlt=false reproduz o slt "ingênuo" (Set = bit de sinal). */
function aluN(a, b, n, ctl, fixSlt = true) {
  const cells = []; let cin = ctl.bnegate ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const c = alu1(bits(a, i, i), bits(b, i, i), cin, 0, ctl.bnegate, 2);
    cells.push({ i, a: bits(a, i, i), b: bits(b, i, i), cin, ...c }); cin = c.cout;
  }
  const msb = cells[n - 1], overflow = msb.cin ^ msb.cout, set = fixSlt ? msb.sum ^ overflow : msb.sum;
  let result = 0;
  cells.forEach((c, i) => { c.less = i === 0 ? set : 0; c.result = [c.and, c.or, c.sum, c.less][ctl.op]; result += c.result * 2 ** i; });
  return { cells, result, zero: result === 0 ? 1 : 0, overflow, set, cout: msb.cout };
}
const ALU_PH = { and: { bnegate: 0, op: 0 }, or: { bnegate: 0, op: 1 }, add: { bnegate: 0, op: 2 }, sub: { bnegate: 1, op: 2 }, slt: { bnegate: 1, op: 3 } };
/* ULA do monociclo dos slides (Harris): ALUControl de 3 bits. Valores com sinal de 32 bits. */
const ALUCTL = { '000': 'add', '001': 'sub', '010': 'and', '011': 'or', '101': 'slt' };
function aluHarris(a, b, ctl) {
  a |= 0; b |= 0; let y;
  switch (ALUCTL[ctl]) {
    case 'add': y = a + b; break; case 'sub': y = a - b; break;
    case 'and': y = a & b; break; case 'or': y = a | b; break; case 'slt': y = a < b ? 1 : 0; break;
    default: y = 0;
  }
  y |= 0; return { y, zero: y === 0 ? 1 : 0, op: ALUCTL[ctl] || '?' };
}

// ===================================================================== monociclo (Harris)
const SIGS = ['RegWrite', 'ImmSrc', 'ALUSrc', 'MemWrite', 'ResultSrc', 'Branch', 'ALUOp', 'Jump'];
const MAIN = {
  lw:   { op: '0000011', RegWrite: '1', ImmSrc: '00', ALUSrc: '1', MemWrite: '0', ResultSrc: '01', Branch: '0', ALUOp: '00', Jump: '0' },
  sw:   { op: '0100011', RegWrite: '0', ImmSrc: '01', ALUSrc: '1', MemWrite: '1', ResultSrc: 'xx', Branch: '0', ALUOp: '00', Jump: '0' },
  R:    { op: '0110011', RegWrite: '1', ImmSrc: 'xx', ALUSrc: '0', MemWrite: '0', ResultSrc: '00', Branch: '0', ALUOp: '10', Jump: '0' },
  beq:  { op: '1100011', RegWrite: '0', ImmSrc: '10', ALUSrc: '0', MemWrite: '0', ResultSrc: 'xx', Branch: '1', ALUOp: '01', Jump: '0' },
  I:    { op: '0010011', RegWrite: '1', ImmSrc: '00', ALUSrc: '1', MemWrite: '0', ResultSrc: '00', Branch: '0', ALUOp: '10', Jump: '0' },
  jal:  { op: '1101111', RegWrite: '1', ImmSrc: '11', ALUSrc: 'x', MemWrite: '0', ResultSrc: '10', Branch: '0', ALUOp: 'xx', Jump: '1' }
};
/* decodificador da ULA: devolve ALUControl (3 bits) ou null */
function aluDecoder(ALUOp, funct3, op5, funct7_5) {
  if (ALUOp === '00') return '000';
  if (ALUOp === '01') return '001';
  if (ALUOp !== '10') return null;
  switch (funct3) {
    case '000': return op5 && funct7_5 ? '001' : '000';
    case '010': return '101';
    case '110': return '011';
    case '111': return '010';
  }
  return null;
}
/* tempo de cada classe no monociclo: soma dos blocos que a instrução usa. d = {imem, rf, alu, dmem, wb} */
const USES = { lw: ['imem', 'rf', 'alu', 'dmem', 'wb'], sw: ['imem', 'rf', 'alu', 'dmem'], R: ['imem', 'rf', 'alu', 'wb'], beq: ['imem', 'rf', 'alu'], jal: ['imem', 'wb'] };
function monoTimes(d) {
  const t = {}; for (const k in USES) t[k] = USES[k].reduce((s, u) => s + d[u], 0);
  t.clock = Math.max(...Object.values(t)); return t;
}
/* modo prova: sinais esperados de uma linha (decodificador principal + ALUControl) */
function monoExpected(rowKey, funct3, op5, funct7_5) {
  const r = MAIN[rowKey], e = {};
  for (const k of SIGS) e[k] = r[k];
  e.ALUControl = aluDecoder(r.ALUOp, funct3, op5, funct7_5) || 'xxx';
  return e;
}
/* corrige as respostas: onde o esperado é x (tanto faz), vale qualquer valor com a largura certa */
function monoGrade(expected, answers) {
  const out = {};
  for (const k in expected) {
    const want = expected[k], got = String(answers[k] == null ? '' : answers[k]).trim().toLowerCase();
    out[k] = /x/.test(want) ? got.length === want.length && /^[01x]+$/.test(got) : got === want;
  }
  return out;
}

// ===================================================================== pipeline
const STAGES = ['IF', 'ID', 'EX', 'MEM', 'WB'];
/*
 * instrs = [{text, rd, reads:[...], load, redirect, flush:[texto, texto]}] na ordem em que executam.
 * redirect = desvio tomado ou salto (decidido no fim do EX; as 2 instruções seguintes são descartadas).
 * Sem encaminhamento: o ID de quem lê precisa cair no ciclo do WB de quem escreve (escreve na 1ª metade, lê na 2ª).
 * Com encaminhamento: EX de quem lê ≥ EX + 1 (ULA) ou MEM + 1 (lw) de quem escreve.
 * Devolve {rows: [{text, cells: {ciclo: rótulo}, stalls, kind}], cycles, stalls, flushed, n}
 */
function pipeline(instrs, opts = {}) {
  const fwd = !!opts.forwarding, rows = [], done = [];
  let nextIF = 1, prev = null, stalls = 0, flushed = 0;
  for (const ins of instrs) {
    const t = { IF: nextIF }, cells = {};
    const baseID = Math.max(t.IF + 1, prev ? prev.EX : 0);
    let needID = baseID, needEX = 0, why = null;
    for (const p of done) {
      if (!p.ins.rd || !(ins.reads || []).includes(p.ins.rd)) continue;
      if (!fwd) { if (p.WB > needID) { needID = p.WB; why = p.ins; } }
      else { const r = (p.ins.load ? p.MEM : p.EX) + 1; if (r > needEX) { needEX = r; why = p.ins; } }
    }
    t.ID = needID;
    const baseEX = Math.max(t.ID + 1, prev ? prev.MEM : 0);
    t.EX = Math.max(baseEX, needEX); t.MEM = t.EX + 1; t.WB = t.MEM + 1;
    cells[t.IF] = 'IF';
    for (let c = t.IF + 1; c < t.ID; c++) cells[c] = c >= baseID ? 'bolha' : 'espera';
    cells[t.ID] = 'ID';
    for (let c = t.ID + 1; c < t.EX; c++) cells[c] = c >= baseEX ? 'bolha' : 'espera';
    cells[t.EX] = 'EX'; cells[t.MEM] = 'MEM'; cells[t.WB] = 'WB';
    const s = Object.values(cells).filter(v => v === 'bolha').length;
    stalls += s;
    const rec = { ...t, ins }; done.push(rec);
    rows.push({ text: ins.text, cells, stalls: s, kind: 'ok', why: s ? why.text : null });
    if (ins.redirect) {
      const fl = ins.flush || ['(seguinte)', '(seguinte)'];
      const c1 = { [t.ID]: 'IF' }; for (let c = t.ID + 1; c < t.EX; c++) c1[c] = 'espera'; c1[t.EX] = 'ID'; c1[t.EX + 1] = '✕';
      rows.push({ text: fl[0], cells: c1, kind: 'flush' });
      rows.push({ text: fl[1], cells: { [t.EX]: 'IF', [t.EX + 1]: '✕' }, kind: 'flush' });
      flushed += 2; nextIF = t.EX + 1;
    } else nextIF = t.ID;
    prev = rec;
  }
  const cycles = done.length ? done[done.length - 1].WB : 0;
  return { rows, cycles, stalls, flushed, n: done.length };
}
/* roda o programa (rvasm) e devolve a lista dinâmica para pipeline(). */
function traceProgram(src, max = 40) {
  const A = LD.rvasm; if (!A) throw new Error('rvasm.js não carregado');
  const p = A.assemble(src); if (p.errors.length) return { errors: p.errors };
  const lines = src.split('\n'), M = A.Machine(p.mem); M.x[2] = 0x3f0;
  const word = a => p.mem[a] | p.mem[a + 1] << 8 | p.mem[a + 2] << 16 | p.mem[a + 3] << 24;
  const count = {}; for (const pc in p.pcLine) count[p.pcLine[pc]] = (count[p.pcLine[pc]] || 0) + 1;
  const textAt = pc => {
    const ln = p.pcLine[pc]; const d = decode(word(pc));
    if (ln && count[ln] === 1) return lines[ln - 1].replace(/#.*$/, '').replace(/^\s*[\w.]+:\s*/, '').trim();
    return d.asm || '?';
  };
  const out = [];
  while (!M.halted && out.length < max) {
    const pc = M.pc, d = decode(word(pc));
    if (d.error || d.kind === 'system') break;
    M.step();
    const redirect = M.pc !== ((pc + 4) | 0);
    out.push({ pc, text: textAt(pc), rd: d.writes || 0, reads: d.reads, load: d.kind === 'load', store: d.kind === 'store', kind: d.kind,
      redirect, flush: redirect ? [textAt(pc + 4), textAt(pc + 8)] : null });
  }
  return { list: out, truncated: !M.halted && out.length >= max && decode(word(M.pc)).kind !== 'system' };
}

// ===================================================================== multiplicação e divisão
/* passos de mul. alg = 1, 2 ou 3. Devolve linhas {iter, step, regs: {...}, changed: [...]} e o produto. */
function mulSteps(alg, mcand, mplier, n) {
  const rows = [], N2 = 2 * n, M2 = 2 ** N2, Mn = 2 ** n;
  let prod = 0, mc = mcand, mp = mplier;
  if (alg === 3) prod = mplier;
  const snap = (iter, step, changed) => {
    const regs = alg === 1 ? { 'Multiplicador': bin(mp, n), 'Multiplicando': bin(mc, N2), 'Produto': bin(prod, N2) }
      : alg === 2 ? { 'Multiplicador': bin(mp, n), 'Multiplicando': bin(mc, n), 'Produto': bin(prod, N2) }
      : { 'Multiplicando': bin(mc, n), 'Produto': bin(prod, N2) };
    rows.push({ iter, step, regs, changed });
  };
  snap(0, 'valores iniciais', []);
  for (let i = 1; i <= n; i++) {
    const bit = alg === 3 ? prod % 2 : mp % 2;
    if (bit) {
      if (alg === 1) prod = (prod + mc) % M2;
      else prod = (prod + mc * Mn) % (M2 * 2); // a metade esquerda pode ganhar um vai-um (bit extra), que o shift traz de volta
      snap(i, alg === 1 ? '1: produto += multiplicando' : '1: metade esquerda += multiplicando', ['Produto']);
    } else snap(i, '0: nada a somar', []);
    if (alg === 1) { mc = (mc * 2) % M2; snap(i, 'shift left multiplicando', ['Multiplicando']); }
    else { prod = Math.floor(prod / 2); snap(i, 'shift right produto', ['Produto']); }
    if (alg !== 3) { mp = Math.floor(mp / 2); snap(i, 'shift right multiplicador', ['Multiplicador']); }
  }
  return { rows, product: prod % M2 };
}
/* divisão com restauração (n+1 repetições). Resto e divisor com 2n bits; negativos aparecem em C2. */
function divSteps(dividend, divisor, n) {
  const rows = [], N2 = 2 * n, M2 = 2 ** N2;
  let q = 0, dv = divisor * 2 ** n, rem = dividend;
  const snap = (iter, step, changed) => rows.push({ iter, step, regs: { 'Quociente': bin(q, n), 'Divisor': bin(dv, N2), 'Resto': bin(((rem % M2) + M2) % M2, N2) }, changed });
  snap(0, 'valores iniciais', []);
  for (let i = 1; i <= n + 1; i++) {
    rem -= dv; snap(i, 'resto = resto − divisor', ['Resto']);
    if (rem < 0) { rem += dv; q = (q * 2) % 2 ** n; snap(i, 'resto < 0: restaura, quociente ← 0', ['Resto', 'Quociente']); }
    else { q = (q * 2 + 1) % 2 ** n; snap(i, 'resto ≥ 0: quociente ← 1', ['Quociente']); }
    dv = Math.floor(dv / 2); snap(i, 'shift right divisor', ['Divisor']);
  }
  return { rows, quotient: q, remainder: rem };
}

// ===================================================================== ponto flutuante
function fpFormat(ebits, fbits, name) {
  const bias = 2 ** (ebits - 1) - 1, Emax = 2 ** ebits - 1, total = 1 + ebits + fbits;
  const F = { ebits, fbits, bias, total, name: name || `${total} bits (1 + ${ebits} + ${fbits})` };
  F.fields = n => { const s = Math.floor(n / 2 ** (total - 1)) % 2, E = Math.floor(n / 2 ** fbits) % 2 ** ebits, f = n % 2 ** fbits; return { s, E, F: f }; };
  F.decode = n => {
    const { s, E, F: f } = F.fields(n), sg = s ? -1 : 1;
    if (E === Emax) return { s, E, F: f, kind: f ? 'NaN' : 'infinito', value: f ? NaN : sg * Infinity };
    if (E === 0) return { s, E, F: f, kind: f ? 'desnormalizado' : 'zero', exp: 1 - bias, lead: 0, value: sg * (f / 2 ** fbits) * 2 ** (1 - bias) };
    return { s, E, F: f, kind: 'normalizado', exp: E - bias, lead: 1, value: sg * (1 + f / 2 ** fbits) * 2 ** (E - bias) };
  };
  F.join = (s, E, f) => s * 2 ** (total - 1) + E * 2 ** fbits + f;
  /* número → bits (arredonda para o mais próximo, empate para o par). NaN → E máximo e F = 1…; estouro → infinito. */
  F.encode = x => {
    if (Number.isNaN(x)) return F.join(0, Emax, 2 ** (fbits - 1));
    const s = x < 0 || Object.is(x, -0) ? 1 : 0; let a = Math.abs(x);
    if (a === Infinity) return F.join(s, Emax, 0);
    if (a === 0) return F.join(s, 0, 0);
    const rnd = v => { let r = Math.floor(v); const d = v - r; if (d > 0.5 || (d === 0.5 && r % 2)) r++; return r; };
    let e = Math.floor(Math.log2(a)); if (2 ** e > a) e--; if (2 ** (e + 1) <= a) e++;
    if (e < 1 - bias) { const m = rnd(a / 2 ** (1 - bias - fbits)); return m >= 2 ** fbits ? F.join(s, 1, 0) : F.join(s, 0, m); }
    let m = rnd(a / 2 ** (e - fbits)); if (m >= 2 ** (fbits + 1)) { m /= 2; e++; }
    const E = e + bias; if (E >= Emax) return F.join(s, Emax, 0);
    return F.join(s, E, m - 2 ** fbits);
  };
  F.all = () => { const out = []; for (let n = 0; n < 2 ** total; n++) out.push({ n, ...F.decode(n) }); return out; };
  return F;
}
const FP32 = fpFormat(8, 23, 'precisão simples (32 bits)');
const FP64 = fpFormat(11, 52, 'precisão dupla (64 bits)');
// expansão binária de |x| (parte inteira, parte fracionária com até maxFrac dígitos)
function binExpand(x, maxFrac = 24) {
  let a = Math.abs(x), ip = Math.floor(a), fr = a - ip, fs = '';
  while (fr > 0 && fs.length < maxFrac) { fr *= 2; const b = fr >= 1 ? 1 : 0; fs += b; fr -= b; }
  return { int: ip.toString(2), frac: fs, exact: fr === 0 };
}
/*
 * soma x + y com significandos de p bits (1 implícito incluído), expoente sem limite.
 * Devolve passos com significandos escritos em binário ("1,110 × 2^-1").
 */
function fpAddSteps(x, y, p) {
  const parts = v => { if (v === 0) return null; let e = Math.floor(Math.log2(Math.abs(v))); if (2 ** e > Math.abs(v)) e--; if (2 ** (e + 1) <= Math.abs(v)) e++;
    const m = Math.abs(v) / 2 ** (e - (p - 1)); return { s: v < 0 ? -1 : 1, e, m }; };
  const X = parts(x), Y = parts(y);
  if (!X || !Y) return null;
  if (!Number.isInteger(X.m) || !Number.isInteger(Y.m)) return { error: `os operandos precisam caber em ${p} bits de significando` };
  const fmt = (m, k, s = 1) => { // m inteiro sobre 2^k
    let t = Math.abs(m).toString(2).padStart(k + 1, '0'); const ip = t.slice(0, t.length - k) || '0', fp = t.slice(t.length - k);
    return (s < 0 || m < 0 ? '−' : '') + ip + (k ? ',' + fp : ''); };
  const sci = (m, k, e, s) => `${fmt(m, k, s)} × 2^${e}`;
  const steps = [];
  const [B, Sm] = X.e >= Y.e ? [X, Y] : [Y, X];
  const d = B.e - Sm.e, k = p - 1 + d;
  const mb = B.m * 2 ** d, ms = Sm.m; // os dois sobre 2^k, com expoente B.e
  steps.push({ t: 'Escrever em notação científica', d: `${sci(X.m, p - 1, X.e, X.s)} e ${sci(Y.m, p - 1, Y.e, Y.s)}` });
  steps.push({ t: '1. Igualar os expoentes', d: d === 0 ? `Os expoentes já são iguais (${B.e}).` :
    `O de menor expoente (${Sm.e}) sobe para ${B.e}: o significando anda ${d} casa${d > 1 ? 's' : ''} para a direita → ${sci(ms, k, B.e, Sm.s)}.` });
  const sum = B.s * mb + Sm.s * ms;
  steps.push({ t: '2. Somar os significandos', d: `${fmt(B.s * mb, k)} ${Sm.s < 0 ? '−' : '+'} ${fmt(ms, k)} = ${fmt(sum, k)} (× 2^${B.e})` + (B.s !== Sm.s ? ' — sinais diferentes: subtrai' : '') });
  if (sum === 0) { steps.push({ t: '3. Resultado', d: 'Deu zero exato.' }); return { steps, value: 0 }; }
  // normalizar: valor = sum / 2^k × 2^B.e
  const v = sum / 2 ** k * 2 ** B.e, Z = parts(v);
  const shift = Z.e - B.e;
  const exactM = Z.m; // significando com p − 1 casas depois da vírgula (pode sobrar fração)
  steps.push({ t: '3. Normalizar', d: shift === 0 ? `Já está na forma 1,…: ${fmt(Math.abs(sum), k, Math.sign(sum))} × 2^${B.e}.`
    : shift > 0 ? `Deu vai-um: shift right ${shift} e expoente + ${shift} → expoente ${Z.e}.`
    : `${-shift} zero${-shift > 1 ? 's' : ''} à esquerda: shift left ${-shift} e expoente − ${-shift} → expoente ${Z.e}.` });
  let r = Math.floor(exactM); const fr = exactM - r;
  if (fr > 0.5 || (fr === 0.5 && r % 2)) r++;
  let e = Z.e; if (r >= 2 ** p) { r /= 2; e++; }
  steps.push({ t: '4. Arredondar', d: fr === 0 ? `Cabe em ${p} bits: nada muda.` : `Sobram bits além dos ${p} do significando: arredonda para o mais próximo → ${sci(r, p - 1, e, Z.s)}.` });
  const value = Z.s * r / 2 ** (p - 1) * 2 ** e;
  steps.push({ t: 'Resultado', d: `${sci(r, p - 1, e, Z.s)} = ${value}` });
  return { steps, value, rounded: fr !== 0 };
}

// ===================================================================== cache
/*
 * new Cache({blocks, ways, blockSize, policy: 'LRU'|'FIFO', write: 'WB'|'WT'})
 *   blocks = nº total de blocos (linhas); ways = associatividade (blocks = totalmente associativa)
 *   blockSize em unidades endereçáveis (bytes no RISC-V; 1 nos exercícios com "endereços de bloco")
 * WB = write-back + write-allocate; WT = write-through + no-write-allocate.
 */
class Cache {
  constructor(cfg) {
    this.cfg = Object.assign({ blocks: 8, ways: 1, blockSize: 1, policy: 'LRU', write: 'WB' }, cfg);
    const c = this.cfg;
    if (!isPow2(c.blocks) || !isPow2(c.ways) || !isPow2(c.blockSize) || c.ways > c.blocks) throw new Error('blocos, vias e tamanho do bloco precisam ser potências de 2 (vias ≤ blocos)');
    this.sets = c.blocks / c.ways; this.offBits = log2(c.blockSize); this.idxBits = log2(this.sets);
    this.reset();
  }
  reset() {
    this.t = 0; this.stats = { hits: 0, misses: 0, writeBacks: 0, memWrites: 0 };
    this.lines = Array.from({ length: this.sets }, () => Array.from({ length: this.cfg.ways }, () => ({ valid: 0, tag: 0, block: null, dirty: 0, used: 0, loaded: 0 })));
    this.log = [];
  }
  split(addr) {
    const block = Math.floor(addr / this.cfg.blockSize), offset = addr % this.cfg.blockSize;
    return { block, offset, index: block % this.sets, tag: Math.floor(block / this.sets) };
  }
  access(addr, write = false) {
    const c = this.cfg, s = this.split(addr), set = this.lines[s.index], ev = { addr, write, ...s, hit: false, way: -1, victim: null, writeBack: false, memWrite: false };
    this.t++;
    let w = set.findIndex(l => l.valid && l.tag === s.tag);
    if (w >= 0) {
      ev.hit = true; ev.way = w; this.stats.hits++;
      set[w].used = this.t;
      if (write) { if (c.write === 'WB') set[w].dirty = 1; else { ev.memWrite = true; this.stats.memWrites++; } }
    } else {
      this.stats.misses++;
      if (write && c.write === 'WT') { ev.memWrite = true; this.stats.memWrites++; ev.noAlloc = true; }
      else {
        w = set.findIndex(l => !l.valid);
        if (w < 0) {
          const key = c.policy === 'FIFO' ? 'loaded' : 'used';
          w = 0; set.forEach((l, k) => { if (l[key] < set[w][key]) w = k; });
          const v = set[w]; ev.victim = { tag: v.tag, block: v.block, dirty: v.dirty };
          if (v.dirty) { ev.writeBack = true; this.stats.writeBacks++; }
        }
        set[w] = { valid: 1, tag: s.tag, block: s.block, dirty: write && c.write === 'WB' ? 1 : 0, used: this.t, loaded: this.t };
        ev.way = w;
      }
    }
    this.log.push(ev);
    return ev;
  }
  addrFields(addrBits) {
    return { tag: addrBits - this.idxBits - this.offBits, index: this.idxBits, offset: this.offBits };
  }
}
/* CPI real com cache: base + Σ (acessos por instrução × miss rate × penalidade) */
function cpiWithCache({ base, imiss, dmiss, memFrac, penalty }) {
  const i = imiss * penalty, d = memFrac * dmiss * penalty;
  return { i, d, cpi: base + i + d, speedupIfPerfect: (base + i + d) / base };
}

// ===================================================================== memória virtual
/*
 * new VM({pageSize, vaBits, frames, tlbSize, map: {vpn: ppn}})
 * Substituição de páginas e da TLB: LRU. access(va, write) devolve o que aconteceu.
 */
class VM {
  constructor(cfg) {
    this.cfg = Object.assign({ pageSize: 4096, vaBits: 16, frames: 4, tlbSize: 2, map: {} }, cfg);
    const c = this.cfg; this.offBits = log2(c.pageSize); this.vpns = 2 ** (c.vaBits - this.offBits);
    this.reset();
  }
  reset() {
    const c = this.cfg; this.t = 0;
    this.pt = Array.from({ length: this.vpns }, () => ({ valid: 0, ppn: null, dirty: 0, used: 0 }));
    this.frames = Array.from({ length: c.frames }, () => null);
    for (const k in c.map) { const v = +k, f = c.map[k]; this.pt[v] = { valid: 1, ppn: f, dirty: 0, used: 0 }; this.frames[f] = v; }
    this.tlb = []; this.stats = { tlbHits: 0, tlbMisses: 0, faults: 0, diskWrites: 0 };
  }
  split(va) { return { vpn: Math.floor(va / this.cfg.pageSize), offset: va % this.cfg.pageSize }; }
  access(va, write = false) {
    const c = this.cfg, s = this.split(va), ev = { va, write, ...s, tlbHit: false, fault: false, evicted: null, tlbEvicted: null };
    this.t++;
    if (s.vpn >= this.vpns) { ev.error = 'endereço fora do espaço virtual'; return ev; }
    const te = this.tlb.find(e => e.vpn === s.vpn);
    if (te) { ev.tlbHit = true; this.stats.tlbHits++; te.used = this.t; }
    else {
      this.stats.tlbMisses++;
      if (!this.pt[s.vpn].valid) {
        ev.fault = true; this.stats.faults++;
        let f = this.frames.indexOf(null);
        if (f < 0) {
          let vict = null; this.frames.forEach((v, k) => { if (vict === null || this.pt[v].used < this.pt[this.frames[vict]].used) vict = k; });
          f = vict; const old = this.frames[f], pe = this.pt[old];
          ev.evicted = { vpn: old, ppn: f, dirty: pe.dirty };
          if (pe.dirty) this.stats.diskWrites++;
          this.pt[old] = { valid: 0, ppn: null, dirty: 0, used: 0 };
          this.tlb = this.tlb.filter(e => e.vpn !== old);
        }
        this.frames[f] = s.vpn; this.pt[s.vpn] = { valid: 1, ppn: f, dirty: 0, used: this.t };
      }
      if (this.tlb.length >= c.tlbSize) {
        let k = 0; this.tlb.forEach((e, j) => { if (e.used < this.tlb[k].used) k = j; });
        ev.tlbEvicted = this.tlb[k].vpn; this.tlb.splice(k, 1);
      }
      this.tlb.push({ vpn: s.vpn, ppn: this.pt[s.vpn].ppn, used: this.t });
    }
    const pe = this.pt[s.vpn]; pe.used = this.t; if (write) pe.dirty = 1;
    ev.ppn = pe.ppn; ev.pa = pe.ppn * c.pageSize + s.offset;
    return ev;
  }
}

const api = {
  hex, bin, isPow2, log2,
  mem: { TYPES, bytesOf, layout },
  dec: { decode, immOf, FIELDS, ABI },
  alu: { alu1, aluN, ALU_PH, aluHarris, ALUCTL },
  mono: { SIGS, MAIN, aluDecoder, monoTimes, USES, monoExpected, monoGrade },
  pipe: { STAGES, pipeline, traceProgram },
  md: { mulSteps, divSteps },
  fp: { fpFormat, FP32, FP64, binExpand, fpAddSteps },
  Cache, cpiWithCache, VM
};
LD.aoc = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
