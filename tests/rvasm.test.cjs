// Montador: (1) é cópia literal do Simulador VGA; (2) codificações conhecidas;
// (3) se o riscv64-unknown-elf-as estiver instalado, compara byte a byte com ele.
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const t = require('./t.cjs');
const A = require('../js/lib/rvasm.js');
const { extract, DEFAULT } = require('../tools/extract-rvasm.cjs');

// (1) cópia literal
const lib = fs.readFileSync(path.join(__dirname, '..', 'js', 'lib', 'rvasm.js'), 'utf8').replace(/\r\n?/g, '\n');
const block = lib.split('//@@INICIO@@\n')[1].split('\n//@@FIM@@')[0];
if (fs.existsSync(DEFAULT)) t.eq(block === extract(fs.readFileSync(DEFAULT, 'utf8')), true, 'js/lib/rvasm.js é cópia literal do Simulador VGA RISC-V.html');
else t.info('Simulador VGA RISC-V.html não encontrado ao lado: pulei a conferência da cópia literal');

// (2) codificações conhecidas (exemplos do guia de AOC e casos de borda)
const word = (mem, a) => (mem[a] | mem[a + 1] << 8 | mem[a + 2] << 16 | mem[a + 3] << 24) >>> 0;
function enc(src) { const r = A.assemble(src); if (r.errors.length) throw new Error(src + ' ' + JSON.stringify(r.errors)); return r; }
const golden = [
  ['add s4, s5, s6', 0x016a8a33],
  ['lw s4, 5(s3)', 0x0059aa03],
  ['sub t0, t1, t2', 0x407302b3],
  ['addi t0, t0, -1', 0xfff28293],
  ['sw ra, 0(sp)', 0x00112023],
  ['lui a0, 0x12345', 0x12345537],
  ['srai a1, a1, 3', 0x4035d593],
  ['ebreak', 0x00100073],
  ['ret', 0x00008067]
];
for (const [src, w] of golden) t.eq(word(enc(src).mem, 0).toString(16), w.toString(16), `codificação de "${src}"`);
{ // desvio de 8 bytes à frente (bne s3, s4, +8): imm[4:1] = 0100
  const r = enc('bne s3, s4, alvo\nnop\nalvo: nop');
  t.eq(word(r.mem, 0).toString(16), (0x01499463).toString(16), 'bne s3, s4, +8 (exemplo do guia)');
  const j = enc('nop\nnop\njal ra, 0');
  t.eq(word(j.mem, 8).toString(16), 'ff9ff0ef', 'jal para trás (-8)');
}
t.ok(A.assemble('addi t0, t0, 5000').errors.length === 1, 'imediato fora de 12 bits gera erro');
t.ok(A.assemble('foo t0').errors.length === 1, 'instrução desconhecida gera erro');

// (3) GNU as, quando houver
function which(cmd) { try { execFileSync(cmd, ['--version'], { stdio: 'ignore' }); return true; } catch (_) { return false; } }
const AS = 'riscv64-unknown-elf-as', OC = 'riscv64-unknown-elf-objcopy';
if (which(AS) && which(OC)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rvasm-'));
  const src = golden.map(g => g[0]).concat(['beq t0, t1, fim', 'li a0, 0x12345678', 'jal ra, fim', 'andi a2, a3, 255', 'fim: sltu a0, a1, a2']).join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'p.s'), src);
  execFileSync(AS, ['-march=rv32i', '-mabi=ilp32', '-o', path.join(dir, 'p.o'), path.join(dir, 'p.s')]);
  execFileSync(OC, ['-O', 'binary', '-j', '.text', path.join(dir, 'p.o'), path.join(dir, 'p.bin')]);
  const gnu = fs.readFileSync(path.join(dir, 'p.bin'));
  const ours = Buffer.from(enc(src).mem.slice(0, gnu.length));
  t.ok(Buffer.compare(gnu, ours) === 0, 'mesmos bytes do riscv64-unknown-elf-as');
} else t.info('riscv64-unknown-elf-as não instalado: pulei a comparação com o GNU as');
