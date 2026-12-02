// Modelos de AOC (js/lib/aoc.js): conferidos contra aritmética comum, contra o montador e contra os exemplos clássicos.
const t = require('./t.cjs');
globalThis.window = globalThis;
const A = require('../js/lib/rvasm.js');
const C = require('../js/lib/aoc.js');
const rnd = t.rng(2026);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

t.section('endianness e alinhamento');
t.eq(C.mem.bytesOf(0x05060708, 4, true), [8, 7, 6, 5], 'little-endian inverte os bytes');
t.eq(C.mem.bytesOf(0x05060708, 4, false), [5, 6, 7, 8], 'big-endian mantém a ordem do papel');
t.eq(C.mem.bytesOf(0xBEEF, 2, true), [0xEF, 0xBE], 'short em little-endian');
{
  const f = [{ name: 'a', type: 'char' }, { name: 'b', type: 'int' }, { name: 'c', type: 'short' }, { name: 'd', type: 'char' }];
  const L = C.mem.layout(f, { tail: true });
  t.eq(L.items.map(i => i.addr), [0, 4, 8, 10], 'char,int,short,char alinhado: endereços');
  t.eq([L.size, L.pad, L.tailPad], [12, 4, 1], 'sizeof = 12 com 4 bytes de padding (3 + 1 no fim)');
  const U = C.mem.layout(f, { aligned: false });
  t.eq([U.size, U.pad], [8, 0], 'sem alinhamento: 8 bytes, nenhum padding');
  const R = C.mem.layout([{ name: 'b', type: 'int' }, { name: 'c', type: 'short' }, { name: 'a', type: 'char' }, { name: 'd', type: 'char' }], { tail: true });
  t.eq(R.size, 8, 'reordenar do maior para o menor elimina o padding');
  const B = C.mem.layout([{ name: 'x', type: 'char' }, { name: 'y', type: 'short' }], { base: 0x101 });
  t.eq(B.items.map(i => i.addr), [0x101, 0x102], 'base ímpar: short vai para o próximo par');
}

t.section('decodificador × montador');
{
  const w = s => { const p = A.assemble(s); if (p.errors.length) throw new Error(s + JSON.stringify(p.errors)); return (p.mem[0] | p.mem[1] << 8 | p.mem[2] << 16 | p.mem[3] << 24) >>> 0; };
  const d1 = C.dec.decode(w('add s4, s5, s6'));
  t.eq(d1.fields.map(f => f.bits), ['0000000', '10110', '10101', '000', '10100', '0110011'], 'add s4, s5, s6: campos');
  const d2 = C.dec.decode(w('lw s4, 5(s3)'));
  t.eq(d2.fields.map(f => f.bits), ['000000000101', '10011', '010', '10100', '0000011'], 'lw s4, 5(s3): campos');
  const d3 = C.dec.decode(w('bne s3, s4, 8'));
  t.eq(d3.fields.map(f => f.bits), ['0000000', '10100', '10011', '001', '01000', '1100011'], 'bne s3, s4, 8: campos');
  t.eq(d3.imm, 8, 'bne: imediato 8');
  const regs = ['zero', 'ra', 'sp', 't0', 't1', 's0', 's1', 'a0', 'a1', 'a5', 's11', 't6'];
  const ops = [
    () => `${['add', 'sub', 'and', 'or', 'xor', 'slt', 'sltu', 'sll', 'srl', 'sra'][ri(0, 9)]} ${regs[ri(0, 11)]}, ${regs[ri(0, 11)]}, ${regs[ri(0, 11)]}`,
    () => `${['addi', 'andi', 'ori', 'xori', 'slti', 'sltiu'][ri(0, 5)]} ${regs[ri(0, 11)]}, ${regs[ri(0, 11)]}, ${ri(-2048, 2047)}`,
    () => `${['slli', 'srli', 'srai'][ri(0, 2)]} ${regs[ri(0, 11)]}, ${regs[ri(0, 11)]}, ${ri(0, 31)}`,
    () => `${['lw', 'lh', 'lb', 'lbu', 'lhu'][ri(0, 4)]} ${regs[ri(0, 11)]}, ${ri(-2048, 2047)}(${regs[ri(0, 11)]})`,
    () => `${['sw', 'sh', 'sb'][ri(0, 2)]} ${regs[ri(0, 11)]}, ${ri(-2048, 2047)}(${regs[ri(0, 11)]})`,
    () => `jalr ${regs[ri(0, 11)]}, ${ri(-2048, 2047)}(${regs[ri(0, 11)]})`,
    () => `lui ${regs[ri(0, 11)]}, 0x${ri(0, 0xfffff).toString(16)}`
  ];
  let bad = 0;
  for (let i = 0; i < 1500; i++) {
    const src = ops[ri(0, ops.length - 1)]();
    const word = w(src), d = C.dec.decode(word);
    if (d.error || w(d.asm) !== word) { bad++; if (bad < 4) t.info(`${src} → ${d.asm || d.error}`); }
  }
  t.ok(bad === 0, '1500 instruções: montar → desmontar → montar dá a mesma palavra');
  // desvios e saltos: o imediato decodificado é o deslocamento até o rótulo
  let bb = 0;
  for (let i = 0; i < 300; i++) {
    const k = ri(1, 60), back = rnd() < 0.5;
    const pre = Array(back ? k : 0).fill('nop').join('\n'), post = Array(back ? 0 : k).fill('nop').join('\n');
    const op = rnd() < 0.5 ? 'jal ra, alvo' : `${['beq', 'bne', 'blt', 'bge', 'bltu', 'bgeu'][ri(0, 5)]} t0, a1, alvo`;
    const src = back ? `alvo: ${pre}\n${op}` : `${op}\n${post}\nalvo: nop`;
    const p = A.assemble(src), at = back ? 4 * k : 0;
    const word = (p.mem[at] | p.mem[at + 1] << 8 | p.mem[at + 2] << 16 | p.mem[at + 3] << 24) >>> 0;
    const d = C.dec.decode(word), want = back ? -4 * k : 4 * (k + 1);
    if (d.imm !== want) bb++;
  }
  t.ok(bb === 0, '300 desvios/saltos: deslocamento decodificado = distância até o rótulo');
  t.ok(C.dec.decode(0x02c58533).name === 'mul', 'reconhece mul (RV32M)');
  t.ok(!!C.dec.decode(0xffffffff).error, 'palavra inválida dá erro');
  t.eq(C.dec.decode(0x00000073).name, 'ecall', 'ecall');
}

t.section('ULA de 1 bit replicada');
{
  let bad = 0;
  for (const n of [4, 8]) {
    const M = 2 ** n, sg = v => v >= M / 2 ? v - M : v;
    for (let i = 0; i < 1200; i++) {
      const a = ri(0, M - 1), b = ri(0, M - 1);
      const chk = (k, want) => { const r = C.alu.aluN(a, b, n, C.alu.ALU_PH[k]); if (r.result !== want) bad++; return r; };
      chk('and', a & b); chk('or', a | b);
      const ad = chk('add', (a + b) % M), sb = chk('sub', (a - b + M) % M);
      chk('slt', sg(a) < sg(b) ? 1 : 0);
      const ovA = sg(a) + sg(b) !== sg((a + b) % M), ovS = sg(a) - sg(b) !== sg((a - b + M) % M);
      if (ad.overflow !== +ovA || sb.overflow !== +ovS) bad++;
      if (sb.zero !== +(a === b)) bad++;
    }
  }
  t.ok(bad === 0, '2400 pares (4 e 8 bits): and, or, add, sub, slt, overflow e Zero corretos');
  const naive = C.alu.aluN(8, 1, 4, C.alu.ALU_PH.slt, false), fixed = C.alu.aluN(8, 1, 4, C.alu.ALU_PH.slt, true);
  t.eq([naive.result, fixed.result], [0, 1], '−8 < 1: o slt ingênuo erra (overflow), Set = sinal ⊕ overflow acerta');
  t.eq(C.alu.aluHarris(5, 9, '101').y, 1, 'ULA Harris: slt');
  t.eq(C.alu.aluHarris(5, 5, '001').zero, 1, 'ULA Harris: sub igual → Zero');
}

t.section('monociclo');
{
  const D = C.mono.aluDecoder;
  t.eq([D('00', '010', 0, 0), D('01', '000', 1, 0), D('10', '000', 1, 1), D('10', '000', 0, 1), D('10', '000', 1, 0), D('10', '010', 1, 0), D('10', '110', 1, 0), D('10', '111', 0, 0)],
    ['000', '001', '001', '000', '000', '101', '011', '010'], 'decodificador da ULA: lw, beq, sub, addi (funct7 lixo), add, slt, or, andi');
  const T = C.mono.monoTimes({ imem: 4, rf: 1, alu: 2, dmem: 4, wb: 1 });
  t.eq([T.lw, T.sw, T.R, T.beq, T.jal, T.clock], [12, 11, 8, 7, 5, 12], 'tempos por classe (jal: busca + escrita)');
}

t.section('pipeline');
{
  const P = C.pipe.pipeline;
  const mk = (list) => list.map(([text, rd, reads, load]) => ({ text, rd, reads, load: !!load }));
  const cases = [ // [produtor é lw?, distância, paradas sem enc., paradas com enc.]
    [false, 1, 2, 0], [false, 2, 1, 0], [false, 3, 0, 0], [true, 1, 2, 1], [true, 2, 1, 0], [true, 3, 0, 0]];
  for (const [ld, dist, s0, s1] of cases) {
    const L = [[ld ? 'lw s0, 0(t1)' : 'add s0, s2, s3', 8, [ld ? 6 : 18], ld]];
    for (let k = 1; k < dist; k++) L.push(['addi t3, t4, 1', 28, [29]]);
    L.push(['sub t0, s0, t1', 5, [8, 6]]);
    const a = P(mk(L)), b = P(mk(L), { forwarding: true });
    t.eq([a.stalls, b.stalls], [s0, s1], `${ld ? 'lw' : 'ULA'} a distância ${dist}: paradas sem/com encaminhamento`);
  }
  // fórmula 5 + n − 1 + s (+ 2 por desvio tomado) em sequências aleatórias
  let bad = 0;
  for (let i = 0; i < 400; i++) {
    const n = ri(2, 12), L = [];
    for (let k = 0; k < n; k++) L.push({ text: 'i' + k, rd: ri(0, 5), reads: [ri(1, 5), ri(1, 5)], load: rnd() < 0.3, redirect: rnd() < 0.15 });
    for (const fwd of [false, true]) {
      const r = P(L, { forwarding: fwd });
      const red = L.slice(0, -1).filter(x => x.redirect).length; // desvio na última não atrasa ninguém
      if (r.cycles !== 5 + n - 1 + r.stalls + 2 * red) bad++;
      // nenhuma coluna tem duas instruções no mesmo estágio
      const seen = {};
      for (const row of r.rows) for (const c in row.cells) { const st = row.cells[c]; if (/^(IF|ID|EX|MEM|WB)$/.test(st)) { const key = c + st; if (seen[key]) bad++; seen[key] = 1; } }
    }
  }
  t.ok(bad === 0, '800 sequências: ciclos = 5 + n − 1 + paradas + 2·desvios, e um estágio por ciclo');
  const tr = C.pipe.traceProgram('li t0, 3\nloop: addi t0, t0, -1\nbnez t0, loop\nebreak');
  t.eq(tr.list.map(x => x.redirect), [false, false, true, false, true, false, false], 'rastro: o bnez desvia 2 vezes e cai fora na 3ª');
  t.eq(tr.list[2].flush, ['ebreak', '(fim)'].slice(0, 1).concat([tr.list[2].flush[1]]), 'rastro: instruções descartadas vêm da memória');
}

t.section('multiplicação e divisão');
{
  let bad = 0;
  for (const alg of [1, 2, 3]) for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) if (C.md.mulSteps(alg, a, b, 4).product !== a * b) bad++;
  t.ok(bad === 0, 'algoritmos 1, 2 e 3: os 256 produtos de 4 bits');
  const r3 = C.md.mulSteps(3, 3, 5, 4).rows;
  t.eq(r3[r3.length - 1].regs.Produto, '00001111', 'algoritmo 3: 3 × 5 termina com 0000 1111');
  const r1 = C.md.mulSteps(1, 2, 3, 4).rows;
  t.eq(r1.length, 1 + 4 * 3, 'algoritmo 1: 3 linhas por iteração');
  let dbad = 0;
  for (let a = 0; a < 16; a++) for (let b = 1; b < 16; b++) { const r = C.md.divSteps(a, b, 4); if (r.quotient !== Math.floor(a / b) || r.remainder !== a % b) dbad++; }
  t.ok(dbad === 0, 'divisão com restauração: 240 divisões de 4 bits');
  const dv = C.md.divSteps(7, 2, 4);
  t.eq([dv.rows.filter(r => r.step.startsWith('resto =')).length, dv.rows[2].regs.Resto], [5, '00000111'], '7 ÷ 2: 5 subtrações (n + 1); 1ª restaura');
  t.eq(dv.rows[1].regs.Resto, '11100111', '7 ÷ 2: resto negativo aparece em C2');
}

t.section('ponto flutuante');
{
  const F6 = C.fp.fpFormat(3, 2);
  const pos = F6.all().filter(x => x.s === 0);
  t.eq(pos.slice(0, 8).map(x => x.value), [0, 0.0625, 0.125, 0.1875, 0.25, 0.3125, 0.375, 0.4375], '6 bits: zero, desnormalizados e primeiros normalizados');
  t.eq([pos[27].value, pos[28].value, pos[29].kind], [14, Infinity, 'NaN'], '6 bits: maior = 14, depois +∞ e NaN');
  let bad = 0;
  for (const x of F6.all()) if (x.kind !== 'NaN' && F6.decode(F6.encode(x.value)).value !== x.value) bad++;
  t.ok(bad === 0, '6 bits: encode(decode(n)) volta ao mesmo valor');
  const dv = new DataView(new ArrayBuffer(4));
  let b32 = 0;
  const samples = [0.1, -0.75, 1, 2.5, 3.4e38, 1e-40, -1e-45, 6.5e-39, 1 / 3, 123456.789, -0, 1e39];
  for (let i = 0; i < 3000; i++) samples.push((rnd() - 0.5) * 10 ** ri(-44, 38));
  for (const x of samples) { dv.setFloat32(0, x); if (C.fp.FP32.encode(x) !== dv.getUint32(0)) { b32++; if (b32 < 4) t.info('fp32 ' + x); } }
  t.ok(b32 === 0, `FP32: ${samples.length} valores codificados igual ao hardware (Float32)`);
  let d32 = 0;
  for (let i = 0; i < 3000; i++) { const n = Math.floor(rnd() * 2 ** 32); dv.setUint32(0, n); const v = dv.getFloat32(0), d = C.fp.FP32.decode(n).value; if (!(Object.is(v, d) || (Number.isNaN(v) && Number.isNaN(d)))) d32++; }
  t.ok(d32 === 0, 'FP32: 3000 padrões de bits decodificados igual ao hardware');
  const s = C.fp.fpAddSteps(0.5, -0.4375, 4);
  t.eq(s.value, 0.0625, '0,5 + (−0,4375) com 4 bits = 0,0625');
  let ab = 0;
  for (let i = 0; i < 500; i++) {
    const x = F6.decode(ri(1, 27)).value * (rnd() < 0.5 ? -1 : 1), y = F6.decode(ri(1, 27)).value * (rnd() < 0.5 ? -1 : 1);
    if (!x || !y) continue;
    const r = C.fp.fpAddSteps(x, y, 3);
    const want = Math.abs(x + y) < 1e-12 ? 0 : C.fp.fpFormat(20, 2).decode(C.fp.fpFormat(20, 2).encode(x + y)).value;
    if (r.value !== want) { ab++; if (ab < 4) t.info(`${x} + ${y}: ${r.value} ≠ ${want}`); }
  }
  t.ok(ab === 0, 'soma passo a passo = soma exata arredondada para 3 bits de significando');
}

t.section('cache');
{
  const run = (cfg, seq) => { const c = new C.Cache(cfg); return seq.map(a => c.access(a).hit ? 'H' : 'M').join(''); };
  t.eq(run({ blocks: 8, ways: 1 }, [22, 26, 22, 26, 16, 3, 16, 18]), 'MMHHMMHM', 'direta, 8 blocos: sequência clássica');
  t.eq(run({ blocks: 4, ways: 1 }, [0, 8, 0, 6, 8]), 'MMMMM', 'direta, 4 blocos: 5 misses');
  t.eq(run({ blocks: 4, ways: 2 }, [0, 8, 0, 6, 8]), 'MMHMM', '2 vias LRU: 4 misses');
  t.eq(run({ blocks: 4, ways: 4 }, [0, 8, 0, 6, 8]), 'MMHMH', 'totalmente associativa: 3 misses');
  const c = new C.Cache({ blocks: 4, ways: 1, blockSize: 16 });
  t.eq(c.split(0x1234), { block: 0x123, offset: 4, index: 3, tag: 0x48 }, 'divisão tag/índice/offset');
  t.eq(c.addrFields(32), { tag: 26, index: 2, offset: 4 }, 'bits de cada campo com endereço de 32 bits');
  const wb = new C.Cache({ blocks: 2, ways: 1, write: 'WB' });
  wb.access(0, true); wb.access(2); wb.access(0);
  t.eq(wb.stats.writeBacks, 1, 'write-back: bloco sujo expulso é escrito na memória');
  const wt = new C.Cache({ blocks: 2, ways: 1, write: 'WT' });
  const e = wt.access(5, true);
  t.eq([e.hit, e.noAlloc, wt.stats.memWrites, wt.access(5).hit], [false, true, 1, false], 'write-through sem alocação: miss de escrita não traz o bloco');
  const fifo = run({ blocks: 2, ways: 2, policy: 'FIFO' }, [1, 2, 1, 3, 1]), lru = run({ blocks: 2, ways: 2, policy: 'LRU' }, [1, 2, 1, 3, 1]);
  t.eq([fifo, lru], ['MMHMM', 'MMHMH'], 'FIFO expulsa o mais antigo, LRU o menos usado');
  t.eq(+C.cpiWithCache({ base: 2, imiss: 0.02, dmiss: 0.04, memFrac: 0.36, penalty: 100 }).cpi.toFixed(2), 5.44, 'CPI com misses: 2 + 2 + 1,44');
}
{
  // implementação de referência, escrita de outro jeito: cada conjunto é uma lista em ordem de uso (LRU) ou de chegada (FIFO)
  function refCache({ blocks, ways, blockSize, policy, write }) {
    const nsets = blocks / ways, sets = Array.from({ length: nsets }, () => []);
    const st = { hits: 0, misses: 0, writeBacks: 0, memWrites: 0 };
    return {
      st, access(addr, w) {
        const blk = Math.floor(addr / blockSize), set = sets[blk % nsets];
        const i = set.findIndex(l => l.blk === blk);
        if (i >= 0) {
          st.hits++;
          const l = set[i];
          if (policy === 'LRU') { set.splice(i, 1); set.push(l); }
          if (w) { if (write === 'WB') l.dirty = true; else st.memWrites++; }
          return 'H';
        }
        st.misses++;
        if (w && write === 'WT') { st.memWrites++; return 'M'; } // sem alocação
        if (set.length === ways) { const out = set.shift(); if (out.dirty) st.writeBacks++; }
        set.push({ blk, dirty: !!w && write === 'WB' });
        return 'M';
      }
    };
  }
  let bad = 0, runs = 0;
  for (const blocks of [2, 4, 8, 16]) for (const ways of [1, 2, 4, 16]) {
    if (ways > blocks && ways !== 16) continue;
    const w = Math.min(ways, blocks);
    for (const blockSize of [1, 2, 4, 8]) for (const policy of ['LRU', 'FIFO']) for (const write of ['WB', 'WT']) {
      for (let k = 0; k < 6; k++) {
        const cfg = { blocks, ways: w, blockSize, policy, write };
        const c = new C.Cache(cfg), r = refCache(cfg);
        const n = ri(5, 40), span = ri(16, 256);
        let a = '', b = '';
        for (let j = 0; j < n; j++) { const addr = ri(0, span - 1), wr = rnd() < 0.3; a += c.access(addr, wr).hit ? 'H' : 'M'; b += r.access(addr, wr); }
        runs++;
        if (a !== b || JSON.stringify(c.stats) !== JSON.stringify(r.st)) bad++;
      }
    }
  }
  t.ok(bad === 0, `cache igual à implementação de referência em ${runs} sequências aleatórias (hits, misses, write-backs, escritas na memória)`);
}

t.section('monociclo: modo prova');
{
  const e = C.mono.monoExpected('R', '000', 1, 1);
  t.eq([e.RegWrite, e.ALUOp, e.ALUControl], ['1', '10', '001'], 'sub: RegWrite 1, ALUOp 10, ALUControl 001');
  const all = ans => Object.values(C.mono.monoGrade(e, ans)).every(Boolean);
  t.ok(all(e), 'a própria resposta é aceita');
  t.ok(all({ ...e, ImmSrc: '01' }), 'onde a tabela tem xx, qualquer valor de 2 bits vale');
  t.ok(!all({ ...e, ImmSrc: '1' }), 'mas precisa ter a largura certa');
  t.ok(!all({ ...e, ALUOp: '00' }), 'um sinal errado é apontado');
  t.ok(all({ ...e, RegWrite: ' 1 ' }), 'espaços são ignorados');
  const j = C.mono.monoExpected('jal', '—');
  t.eq([j.ALUControl, j.Jump], ['xxx', '1'], 'jal: ULA não usada, Jump 1');
}

t.section('memória virtual');
{
  const vm = new C.VM({ pageSize: 4096, vaBits: 24, frames: 0x200, tlbSize: 4, map: { 0x403: 0x12F } });
  const e = vm.access(0x403A7C);
  t.eq([e.vpn, e.offset, e.ppn, e.pa, e.fault], [0x403, 0xA7C, 0x12F, 0x12FA7C, false], 'tradução: troca o número da página, o offset passa igual');
  t.eq(vm.access(0x403000).tlbHit, true, 'segundo acesso à mesma página: TLB hit');
  const v2 = new C.VM({ pageSize: 256, vaBits: 12, frames: 2, tlbSize: 1 });
  const ev = [0x010, 0x120, 0x015, 0x230, 0x1FF].map(a => v2.access(a));
  t.eq(ev.map(x => (x.tlbHit ? 'T' : '') + (x.fault ? 'F' : '')), ['F', 'F', '', 'F', 'F'], 'faltas de página e TLB de 1 entrada');
  t.eq(ev[3].evicted.vpn, 1, 'LRU: a página 1 (usada há mais tempo) sai');
  t.eq(v2.stats, { tlbHits: 0, tlbMisses: 5, faults: 4, diskWrites: 0 }, 'contadores');
}
