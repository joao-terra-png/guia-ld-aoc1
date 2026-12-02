// Modelo ciclo a ciclo do riscvmulti.sv conferido contra a máquina validada do
// Simulador VGA (mesmos registradores, mesma memória e mesmos ciclos 4/5/6 no fim).
const t = require('./t.cjs');
const A = require('../js/lib/rvasm.js');
const M = require('../js/lib/multicycle.js');

function both(src) {
  const r = A.assemble(src);
  if (r.errors.length) throw new Error(JSON.stringify(r.errors));
  const ref = A.Machine(r.mem);
  let guard = 0;
  while (!ref.halted && guard++ < 20000) ref.step();
  const cpu = M.createMulti(r.mem);
  cpu.run(200000);
  return { ref, cpu, r };
}
function compare(src, tag) {
  const { ref, cpu } = both(src);
  const regsRef = Array.from(ref.x, v => v >>> 0), regs = Array.from(cpu.regs);
  t.eq(regs, regsRef, `${tag}: registradores`);
  t.ok(Buffer.compare(Buffer.from(cpu.mem), Buffer.from(ref.mem)) === 0, `${tag}: memória`);
  t.eq(cpu.cycle, ref.cycles, `${tag}: total de ciclos`);
  t.eq(cpu.instrs, ref.instrs, `${tag}: instruções executadas`);
  return { ref, cpu };
}

// ---------- programas escritos à mão ----------
const progs = {
  aritmetica: `
    addi t0, zero, 7
    addi t1, zero, -3
    add  t2, t0, t1
    sub  t3, t0, t1
    slt  t4, t1, t0
    sltu t5, t1, t0
    xori t6, t0, 0x55
    slli s0, t0, 28
    srai s1, s0, 4
    srli s2, s0, 4
    lui  s3, 0xABCDE
    auipc s4, 1
    ebreak`,
  memoria: `
    li   s0, 0x200
    li   t0, 0x12345678
    sw   t0, 0(s0)
    lw   t1, 0(s0)
    lb   t2, 1(s0)
    lbu  t3, 3(s0)
    lh   t4, 2(s0)
    li   t5, -2
    sb   t5, 5(s0)
    sh   t5, 10(s0)
    lw   t6, 4(s0)
    lhu  s1, 10(s0)
    ebreak`,
  lacos: `
    addi s1, zero, 0
    addi s0, zero, 0
    addi t0, zero, 10
  for:
    beq  s0, t0, done
    add  s1, s1, s0
    addi s0, s0, 1
    j    for
  done:
    li   sp, 0x3F0
    addi a0, zero, 5
    jal  ra, dobro
    mv   s2, a0
    ebreak
  dobro:
    addi sp, sp, -4
    sw   ra, 0(sp)
    add  a0, a0, a0
    lw   ra, 0(sp)
    addi sp, sp, 4
    ret`,
  desvios: `
    addi t0, zero, -1
    addi t1, zero, 1
    blt  t0, t1, a
    addi s0, zero, 99
  a: bltu t0, t1, b
    addi s1, zero, 11
  b: bge  t1, t0, c
    addi s2, zero, 22
  c: bne  t0, t0, d
    addi s3, zero, 33
  d: bgeu t0, t1, e
    addi s4, zero, 44
  e: ebreak`
};
for (const [k, src] of Object.entries(progs)) compare(src, k);

// ---------- estados e sinais de cada classe de instrução ----------
function trace(src, index) { // sinais dos ciclos da instrução número "index"
  const r = A.assemble(src);
  const cpu = M.createMulti(r.mem);
  let out;
  for (let i = 0; i <= index; i++) out = cpu.stepInstr();
  return out;
}
const base = 'li s0, 0x200\nli t0, 41\n';
const lw = trace(base + 'lw t1, 8(s0)\nebreak', 2);
t.eq(lw.map(s => s.stateName), ['FETCH_INSTR', 'WAIT_INSTR', 'FETCH_REGS', 'EXECUTE', 'LOAD', 'WAIT_DATA'], 'lw percorre 6 estados');
t.eq(lw.map(s => s.writeBackEn), [0, 0, 0, 0, 0, 1], 'lw: writeBackEn só no WAIT_DATA');
t.eq(lw.map(s => s.Address >>> 0), [8, 8, lw[2].Address, 0x208, 0x208, 0x208], 'lw: Address = PC na busca e LoadStoreAddress depois');
const sw = trace(base + 'sw t0, 4(s0)\nebreak', 2);
t.eq(sw.map(s => s.stateName), ['FETCH_INSTR', 'WAIT_INSTR', 'FETCH_REGS', 'EXECUTE', 'STORE'], 'sw percorre 5 estados');
t.eq(sw.map(s => s.MemWrite), [0, 0, 0, 0, 1], 'sw: MemWrite só no STORE');
t.eq([sw[4].WriteData, sw[4].WriteMask, sw[4].Address], [41, 15, 0x204], 'sw: WriteData, WriteMask e Address no STORE');
const add = trace(base + 'add t1, t0, t0\nebreak', 2);
t.eq(add.map(s => s.stateName), ['FETCH_INSTR', 'WAIT_INSTR', 'FETCH_REGS', 'EXECUTE'], 'add percorre 4 estados');
t.eq([add[3].writeBackEn, add[3].writeBackData], [1, 82], 'add: escreve 82 no EXECUTE');
const sb = trace(base + 'sb t0, 6(s0)\nebreak', 2);
t.eq([sb[4].WriteMask, sb[4].WriteData >>> 0], [4, 0x00290029], 'sb no byte 2: máscara 0100 e o byte nas posições 0 e 2 (como no .sv)');
const jal = trace('jal ra, f\nnop\nf: ebreak', 0);
t.eq([jal.length, jal[3].writeBackData, jal[3].PCNext], [4, 4, 8], 'jal: 4 ciclos, ra = PC+4, PCNext = alvo');
t.eq([M.cyclesFor(0x00002083), M.cyclesFor(0x00102023), M.cyclesFor(0x00000033)], [6, 5, 4], 'ciclos por classe: load 6, store 5, demais 4');

// ---------- programas aleatórios ----------
const r = t.rng(77);
const pick = a => a[Math.floor(r() * a.length)];
const regs = ['t0', 't1', 't2', 't3', 's1', 's2', 'a0', 'a1'];
let nprog = 0;
for (let p = 0; p < 150; p++) {
  const lines = ['li s0, 0x200'];
  for (const x of regs) lines.push(`li ${x}, ${Math.floor(r() * 4096) - 2048}`);
  const n = 30;
  for (let i = 0; i < n; i++) {
    const k = r();
    const rd = pick(regs), a = pick(regs), b = pick(regs);
    if (k < 0.35) lines.push(`${pick(['add', 'sub', 'and', 'or', 'xor', 'slt', 'sltu', 'sll', 'srl', 'sra'])} ${rd}, ${a}, ${b}`);
    else if (k < 0.55) lines.push(`${pick(['addi', 'andi', 'ori', 'xori', 'slti', 'sltiu'])} ${rd}, ${a}, ${Math.floor(r() * 4096) - 2048}`);
    else if (k < 0.62) lines.push(`${pick(['slli', 'srli', 'srai'])} ${rd}, ${a}, ${Math.floor(r() * 32)}`);
    else if (k < 0.75) { const op = pick(['lw', 'lh', 'lhu', 'lb', 'lbu']); const al = op === 'lw' ? 4 : op[1] === 'h' ? 2 : 1; lines.push(`${op} ${rd}, ${al * Math.floor(r() * (64 / al))}(s0)`); }
    else if (k < 0.88) { const op = pick(['sw', 'sh', 'sb']); const al = op === 'sw' ? 4 : op === 'sh' ? 2 : 1; lines.push(`${op} ${a}, ${al * Math.floor(r() * (64 / al))}(s0)`); }
    else if (k < 0.96) lines.push(`${pick(['beq', 'bne', 'blt', 'bge', 'bltu', 'bgeu'])} ${a}, ${b}, L${i}`, `addi ${rd}, ${rd}, 1`, `L${i}:`);
    else lines.push(`lui ${rd}, ${Math.floor(r() * 0x100000)}`);
  }
  lines.push('ebreak');
  const res = compare(lines.join('\n'), `aleatório #${p}`);
  if (!res) break;
  nprog++;
}
t.info(`${nprog} programas aleatórios: modelo multiciclo = emulador validado`);
