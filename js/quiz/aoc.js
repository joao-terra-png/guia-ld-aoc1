/* Geradores de questões das lições 1–6 e 8–12 de AOC. Respostas calculadas por aoc.js e rvasm.js. */
(function () {
'use strict';
const LD = window.LDAOC, Q = LD.quiz, C = LD.aoc, A = LD.rvasm;
const m = s => `<span class="mono">${s}</span>`;
const pick = (r, pool) => { const s = r.pick(pool); const { choices, answer } = Q.shuffleChoices(r, s.a, s.w); return { html: s.q, choices, answer, explain: s.e }; };
// lê número: decimal, 0x…, 0b…, com vírgula ou ponto, sinal de menos tipográfico
function readNum(s) {
  const t = String(s).trim().replace(/\s/g, '').replace('−', '-').replace(',', '.').toLowerCase();
  if (/^-?0x[0-9a-f]+$/.test(t)) return (t[0] === '-' ? -1 : 1) * parseInt(t.replace('-', ''), 16);
  if (/^-?0b[01]+$/.test(t)) return (t[0] === '-' ? -1 : 1) * parseInt(t.replace(/-?0b/, ''), 2);
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return NaN;
}
const numIn = (want, show, ph = 'número', tol = 0) => ({ placeholder: ph, check: s => {
  const v = readNum(s); if (Number.isNaN(v)) return { ok: false, msg: `Não entendi o número. Resposta: ${show}.` };
  return Math.abs(v - want) <= tol ? { ok: true } : { ok: false, msg: `Resposta: ${show}.` }; } });
const hexIn = (want, digits, ph = 'ex.: 0x1A2B') => ({ placeholder: ph, check: s => {
  const t = String(s).trim().replace(/\s/g, '').toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]+$/.test(t)) return { ok: false, msg: `Escreva em hexadecimal. Resposta: ${m('0x' + C.hex(want, digits))}.` };
  return parseInt(t, 16) === want ? { ok: true } : { ok: false, msg: `Resposta: ${m('0x' + C.hex(want, digits))}.` }; } });
const binIn = (want, ph = 'bits') => ({ placeholder: ph, check: s => {
  const t = String(s).replace(/\s/g, '');
  if (!/^[01]+$/.test(t)) return { ok: false, msg: `Escreva só 0 e 1. Resposta: ${m(want)}.` };
  return t === want ? { ok: true } : { ok: false, msg: `Resposta: ${m(want)}.` }; } });
const fmtDec = v => String(+v.toFixed(6)).replace('.', ',').replace('-', '−');

// ======================================================================== lição 1
const MODES = ['imediato', 'registrador', 'direto (absoluto)', 'indireto por registrador', 'indireto duplo (à memória)', 'base + deslocamento', 'relativo ao PC'];
Q.register('aoc01-mode', r => {
  const k = r.int(1, 7), j = r.int(1, 7), n = r.int(2, 99), ad = (r.int(16, 250) * 16).toString(16).toUpperCase(), off = 4 * r.int(1, 12);
  const items = [
    [`LOAD R${k}, #${n}`, 0], [`ADD R${k}, R${j}, R${(j % 7) + 1}`, 1], [`LOAD R${k}, [0x${ad}]`, 2], [`LOAD R${k}, (R${j})`, 3],
    [`LOAD R${k}, ((R${j}))`, 4], [`lw t${r.int(0, 2)}, ${off}(s${r.int(0, 1)})`, 5], [`bne t0, t1, depois  # destino = PC + deslocamento`, 6]];
  const [ins, a] = r.pick(items);
  const { choices, answer } = Q.shuffleChoices(r, MODES[a], r.shuffle(MODES.filter((_, i) => i !== a)).slice(0, 3));
  const why = ['O valor está escrito na própria instrução (#).', 'Os operandos já estão em registradores.', 'A instrução traz o endereço do dado.',
    'O registrador guarda o endereço do dado: Mem[R].', 'Dois acessos: Mem[Mem[R]].', 'Endereço = registrador base + constante.', 'Desvios calculam o destino somando um deslocamento ao PC.'][a];
  return { html: `Qual é o modo de endereçamento do operando em ${m(ins)}?`, choices, answer, explain: why };
});
Q.register('aoc01-acc', r => {
  const a = r.int(0, 5), acc = [0, 0, 1, 1, 2, 1][a];
  const { choices, answer } = Q.shuffleChoices(r, String(acc), ['0', '1', '2', '3'].filter(x => x !== String(acc)).slice(0, 3));
  return { html: `No modo <b>${MODES[a]}</b>, quantos acessos à memória são feitos para <b>buscar o dado</b> (sem contar a busca da instrução)?`, choices, answer,
    explain: 'Imediato e registrador: nenhum. Direto, indireto por registrador e base + deslocamento: um. Indireto duplo: dois (primeiro o endereço, depois o dado).' };
});
const ISA_POOL = [
  { q: 'Em qual arquitetura instruções e dados ficam numa <b>única</b> memória?', a: 'Von Neumann', w: ['Harvard', 'Load-store', 'Acumulador'], e: 'Harvard separa a memória de instruções da de dados; Von Neumann usa uma só.' },
  { q: 'O processador monociclo busca uma instrução e lê um dado no mesmo ciclo. Que organização de memória isso exige?', a: 'Harvard (memórias separadas)', w: ['Von Neumann (memória única)', 'Pilha', 'Acumulador'], e: 'Com uma memória só, haveria dois acessos no mesmo ciclo: conflito estrutural.' },
  { q: 'No modelo de <b>acumulador</b>, como é uma subtração?', a: 'acumulador = acumulador − Mem[x]', w: ['R1 = R2 − R3', 'tira os dois valores do topo da pilha e empilha a diferença', 'Mem[x] = Mem[y] − Mem[z]'], e: 'Um registrador especial, o acumulador, sempre é um dos operandos e o destino.' },
  { q: 'O RISC-V segue qual modelo?', a: 'registrador-registrador (load-store)', w: ['registrador-memória', 'acumulador', 'pilha'], e: 'Contas só com registradores; a memória só é acessada por load e store.' },
  { q: 'No modelo de <b>pilha</b>, o que fazer antes de subtrair dois valores que estão na memória?', a: 'empilhar (PUSH) os dois', w: ['carregar um no acumulador', 'carregar os dois em registradores', 'nada: a subtração lê a memória'], e: 'As operações sempre usam o topo da pilha.' },
  { q: 'O que a ISA define?', a: 'as instruções e as regras visíveis ao programador (registradores, memória, formatos)', w: ['quantos estágios o pipeline tem', 'o tamanho da cache', 'a frequência do clock'], e: 'A ISA é o contrato hardware/software. Pipeline, cache e clock são da organização (microarquitetura).' }
];
Q.register('aoc01-isa', r => pick(r, ISA_POOL));

// ======================================================================== lição 2
Q.register('aoc02-byte', r => {
  const bytes = r.shuffle([0x11, 0x2A, 0x3C, 0x4E, 0x5F, 0x6B, 0x7D, 0x81, 0x9E, 0xA7, 0xB2, 0xC4, 0xD9, 0xE1]).slice(0, 4);
  const v = bytes.reduce((s, b) => s * 256 + b, 0), base = r.int(2, 60) * 4, k = r.int(0, 3), little = r() < 0.6;
  const got = C.mem.bytesOf(v, 4, little)[k];
  const opts = bytes.map(b => m('0x' + C.hex(b, 2)));
  const { choices, answer } = Q.shuffleChoices(r, m('0x' + C.hex(got, 2)), opts.filter(o => o !== m('0x' + C.hex(got, 2))));
  return { html: `O int ${m('0x' + C.hex(v))} é guardado a partir do endereço ${base} numa máquina <b>${little ? 'little' : 'big'}-endian</b>. Que byte fica no endereço ${base + k}?`, choices, answer,
    explain: little ? 'Little-endian: o byte menos significativo (o da direita) vai no menor endereço; a ordem fica invertida.' : 'Big-endian: o byte mais significativo vai no menor endereço, na ordem em que escrevemos.' };
});
Q.register('aoc02-sizeof', r => {
  const T = ['char', 'short', 'int', 'double'], n = r.int(3, 5);
  const f = Array.from({ length: n }, (_, i) => ({ name: 'abcdef'[i], type: r.pick(r() < 0.25 ? T : T.slice(0, 3)) }));
  const L = C.mem.layout(f, { tail: true });
  const decl = `struct { ${f.map(x => `${x.type} ${x.name};`).join(' ')} }`;
  return { html: `Numa memória alinhada (char 1, short 2, int 4, double 8 bytes), quantos bytes ocupa ${m(decl)}? Conte o padding do fim, como o ${m('sizeof')} do C.`,
    input: numIn(L.size, `${L.size} bytes`, 'bytes'), solution: String(L.size),
    explain: `Endereços: ${L.items.map(i => `${i.name} em ${i.addr}`).join(', ')}; padding total = ${L.pad} byte(s)${L.tailPad ? `, sendo ${L.tailPad} no fim para completar múltiplo de ${L.maxAlign}` : ''}.` };
});
Q.register('aoc02-align', r => {
  const t = r.pick([['short', 2], ['int', 4], ['double', 8]]), base = r.int(4, 60) * 8;
  const good = base + t[1] * r.int(0, 2);
  const bad = r.shuffle([1, 2, 3, 4, 5, 6, 7].filter(d => d % t[1])).slice(0, 3).map(d => good + d);
  const { choices, answer } = Q.shuffleChoices(r, String(good), bad.map(String));
  return { html: `Numa memória alinhada, em qual destes endereços um <b>${t[0]}</b> (${t[1]} bytes) pode começar?`, choices, answer,
    explain: `Precisa ser múltiplo de ${t[1]}: ${good} ÷ ${t[1]} = ${good / t[1]}.` };
});

// ======================================================================== lição 3
const REGN = ['t0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a5', 's2', 's3', 's4', 't3', 't5'];
function randIns(r) {
  const d = r.pick(REGN), a = r.pick(REGN), b = r.pick(REGN), k = r.int(0, 6);
  return [`${r.pick(['add', 'sub', 'and', 'or', 'xor', 'slt'])} ${d}, ${a}, ${b}`, `${r.pick(['addi', 'andi', 'ori', 'slti'])} ${d}, ${a}, ${r.int(-40, 90)}`,
    `${r.pick(['lw', 'lb', 'lh'])} ${d}, ${4 * r.int(-4, 12)}(${a})`, `${r.pick(['sw', 'sb', 'sh'])} ${b}, ${4 * r.int(-4, 12)}(${a})`,
    `${r.pick(['beq', 'bne', 'blt', 'bge'])} ${a}, ${b}, ${4 * r.int(-8, 8) || 8}`, `lui ${d}, 0x${r.int(1, 0xfffff).toString(16)}`, `jal ${r.pick(['ra', 'zero'])}, ${4 * r.int(-20, 40) || 12}`][k];
}
const word = s => { const p = A.assemble(s); return (p.mem[0] | p.mem[1] << 8 | p.mem[2] << 16 | p.mem[3] << 24) >>> 0; };
Q.register('aoc03-fmt', r => {
  const ins = randIns(r), d = C.dec.decode(word(ins));
  const { choices, answer } = Q.shuffleChoices(r, d.fmt, r.shuffle(['R', 'I', 'S', 'B', 'U', 'J'].filter(x => x !== d.fmt)).slice(0, 3));
  return { html: `Em que formato é codificada ${m(ins)}?`, choices, answer,
    explain: { R: 'Dois registradores de origem e um de destino.', I: 'Um registrador de origem e um imediato de 12 bits (loads e jalr também são I).', S: 'Store: sem rd; o imediato é dividido em dois pedaços.', B: 'Desvio condicional: imediato par, picotado.', U: 'Imediato de 20 bits na parte alta.', J: 'Salto com link (jal): imediato de 20 bits picotado.' }[d.fmt] };
});
Q.register('aoc03-field', r => {
  let ins, d, f;
  do { ins = randIns(r); d = C.dec.decode(word(ins)); f = r.pick(d.fields.filter(x => /^(rd|rs1|rs2|funct3|opcode)$/.test(x.name))); } while (!f);
  return { html: `Quais são os bits do campo <b>${f.name}</b> de ${m(ins)}?`, input: binIn(f.bits, `${f.hi - f.lo + 1} bits`), solution: f.bits,
    explain: /^r/.test(f.name) ? `${f.name} = ${C.dec.ABI[f.value]} = x${f.value} = ${f.bits} em 5 bits. Use o número do registrador, não o nome.` : `${f.name} de ${d.name} = ${f.bits} (vem da tabela de codificação).` };
});
Q.register('aoc03-reg', r => {
  const i = r.pick([1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 15, 17, 18, 19, 20, 21, 24, 27, 28, 31]), name = C.dec.ABI[i];
  return { html: `O registrador ${m(name)} é o ${m('x?')}. Digite o número.`, input: numIn(i, `x${i}`, 'ex.: 12'), solution: String(i),
    explain: 'ra = x1, sp = x2, t0–t2 = x5–x7, s0–s1 = x8–x9, a0–a7 = x10–x17, s2–s11 = x18–x27, t3–t6 = x28–x31.' };
});
Q.register('aoc03-imm', r => {
  const ins = r() < 0.5 ? `addi ${r.pick(REGN)}, ${r.pick(REGN)}, ${r.int(-200, 200)}` : `lw ${r.pick(REGN)}, ${r.int(-30, 60)}(${r.pick(REGN)})`;
  const w = word(ins), d = C.dec.decode(w);
  return { html: `A instrução ${m('0x' + C.hex(w))} é um ${m(d.name)}. Qual é o valor do imediato, em decimal?`, input: numIn(d.imm, String(d.imm), 'ex.: -12'), solution: String(d.imm),
    explain: `Os 12 bits de cima (31…20) são ${d.fields[0].bits}; com extensão de sinal, ${d.imm}. A instrução é ${m(d.asm)}.` };
});

// ======================================================================== lição 4
Q.register('aoc04-trace', r => {
  const a = r.int(3, 9), k = r.int(1, 3), kind = r.int(0, 2);
  const src = [
    `li t0, ${a}\nli t1, 0\nlaco: add t1, t1, t0\naddi t0, t0, -${k}\nbgtz t0, laco\nebreak`,
    `li t0, 0\nli t1, 1\nlaco: slli t1, t1, 1\naddi t0, t0, 1\nli t2, ${Math.min(a, 7)}\nblt t0, t2, laco\nebreak`,
    `li t0, ${a}\nli t1, ${k + 1}\nli t2, 0\nlaco: blt t0, t1, fim\nsub t0, t0, t1\naddi t2, t2, 1\nj laco\nfim: ebreak`][kind];
  const M = A.Machine(A.assemble(src).mem); let n = 0; while (!M.halted && n++ < 500) M.step();
  const reg = kind === 2 ? 't2' : 't1', v = M.x[A.REG[reg]];
  return { html: `Qual é o valor de ${m(reg)} quando o programa chega ao ${m('ebreak')}?<pre class="mono small">${src}</pre>`, input: numIn(v, String(v)), solution: String(v),
    explain: ['Soma t0 + (t0 − k) + … enquanto t0 > 0.', 'Dobra t1 a cada volta: 2 elevado ao número de voltas.', 'Subtrai repetidamente: t2 é o quociente da divisão inteira.'][kind] + ` Confira passo a passo no simulador.` };
});
const CALL_POOL = [
  { q: `O que faz ${m('jal ra, f')}?`, a: 'guarda PC + 4 em ra e desvia para f', w: ['guarda f em ra e desvia para PC + 4', 'empilha o PC e desvia para f', 'desvia para f só se ra ≠ 0'], e: 'jal = jump and link: o “link” é o endereço de retorno em rd.' },
  { q: 'Quem deve preservar os registradores <b>s0–s11</b>?', a: 'a função chamada (callee-saved)', w: ['quem chama a função (caller-saved)', 'o sistema operacional', 'ninguém: eles são temporários'], e: 'Se a função usar um s, ela o salva na pilha no começo e o restaura antes do ret.' },
  { q: 'Quem deve salvar <b>t0–t6</b> se precisar deles depois de uma chamada?', a: 'quem chama (caller-saved)', w: ['a função chamada (callee-saved)', 'o hardware, automaticamente', 'ninguém: o jal salva todos'], e: 'A função chamada pode destruir os t livremente.' },
  { q: 'Por que uma função que chama outra precisa salvar <b>ra</b> na pilha?', a: 'porque o jal interno sobrescreve ra e ela perderia o caminho de volta', w: ['porque o ret só funciona com sp', 'porque ra é caller-saved e some a cada instrução', 'não precisa: ra é salvo automaticamente'], e: 'Cada jal escreve ra. Sem guardar o ra antigo, o ret da função de fora voltaria para o lugar errado.' },
  { q: 'Em que registrador uma função devolve o resultado?', a: 'a0 (e a1, se precisar de mais)', w: ['ra', 'sp', 's0'], e: 'a0–a7 levam argumentos; a0/a1 trazem o retorno.' },
  { q: `A pilha do RISC-V cresce para…`, a: 'endereços menores (sp diminui no push)', w: ['endereços maiores (sp aumenta no push)', 'qualquer lado, conforme a função', 'a pilha não usa memória'], e: `Push: ${m('addi sp, sp, -4')} e depois ${m('sw x, 0(sp)')}.` },
  { q: `Para que serve o registrador ${m('a7')} num ${m('ecall')}?`, a: 'diz qual serviço do sistema é pedido', w: ['guarda o endereço de retorno', 'conta quantas ecalls já foram feitas', 'é o valor de retorno do serviço'], e: 'O número do serviço vai em a7; argumentos em a0, a1….' }
];
Q.register('aoc04-call', r => pick(r, CALL_POOL));
Q.register('aoc04-stack', r => {
  const sp0 = r.pick([0x400, 0x7FF0, 0x1000, 0x3F0]), push = r.int(2, 5), pop = r.int(0, push - 1);
  const sp = sp0 - 4 * push + 4 * pop;
  return { html: `O ${m('sp')} vale ${m('0x' + C.hex(sp0, 4))}. Uma função empilha ${push} registradores (4 bytes cada) e depois desempilha ${pop}. Quanto vale o sp agora? (hexa)`,
    input: hexIn(sp, 4), solution: '0x' + C.hex(sp, 4), explain: `Cada push desce 4: ${m('0x' + C.hex(sp0, 4))} − ${4 * push} + ${4 * pop} = ${m('0x' + C.hex(sp, 4))}.` };
});

// ======================================================================== lição 5
Q.register('aoc05-ovf', r => {
  const n = r.pick([4, 8]), M = 2 ** n, H = M / 2, sub = r() < 0.5;
  let a, b; do { a = r.int(-H, H - 1); b = r.int(-H, H - 1); } while (r() < 0.5 && !((sub ? a - b : a + b) >= H || (sub ? a - b : a + b) < -H));
  const exact = sub ? a - b : a + b, wrap = ((exact % M) + M + H) % M - H, ov = exact !== wrap, f = x => String(x).replace('-', '−');
  const right = `${f(wrap)}, ${ov ? 'com' : 'sem'} overflow`;
  const wrongs = [`${f(wrap)}, ${ov ? 'sem' : 'com'} overflow`, `${f(exact)}, sem overflow`, `${f(-wrap === wrap ? wrap + 1 : -wrap)}, ${ov ? 'com' : 'sem'} overflow`].filter(x => x !== right);
  const { choices, answer } = Q.shuffleChoices(r, right, wrongs);
  return { html: `Em ${n} bits com sinal (C2), quanto dá ${f(a)} ${sub ? '−' : '+'} ${b < 0 ? `(${f(b)})` : b} e há overflow?`, choices, answer,
    explain: `A conta exata dá ${f(exact)}; em ${n} bits cabe de −${H} a ${H - 1}. ${ov ? `Não cabe: o resultado “dá a volta” para ${f(wrap)}.` : 'Cabe, então não há overflow.'}` };
});
Q.register('aoc05-ctl', r => {
  const ops = Object.keys(C.alu.ALU_PH), op = r.pick(ops), c = C.alu.ALU_PH[op];
  const fmt = x => `Bnegate = ${x.bnegate}, Operation = ${x.op.toString(2).padStart(2, '0')}`;
  const { choices, answer } = Q.shuffleChoices(r, fmt(c), r.shuffle(ops.filter(o => o !== op)).slice(0, 3).map(o => fmt(C.alu.ALU_PH[o])));
  return { html: `Na ULA feita de ULAs de 1 bit, que sinais de controle fazem <b>${op}</b>?`, choices, answer,
    explain: 'AND 0/00, OR 0/01, add 0/10, sub 1/10 (b invertido + CarryIn = 1), slt 1/11 (subtrai e mostra Less).' };
});
const ALU_POOL = [
  { q: 'Como a ULA calcula a − b?', a: 'a + (NOT b) + 1, com Binvert = 1 e CarryIn da ULA0 = 1', w: ['com um circuito subtrator separado', 'a + b e depois troca o sinal', 'NOT(a + b)'], e: 'Em C2, −b = NOT b + 1. O mesmo somador serve para as duas contas.' },
  { q: 'Como o sinal <b>Zero</b> é gerado?', a: 'NOR de todos os bits do resultado', w: ['AND de todos os bits do resultado', 'é o CarryOut do bit mais significativo', 'é o bit de sinal do resultado'], e: 'Zero = 1 só se nenhum bit do resultado for 1. O beq usa Zero depois de subtrair.' },
  { q: 'No slt, para onde vai a saída <b>Set</b> da ULA do bit mais significativo?', a: 'para a entrada Less da ULA0', w: ['para o CarryIn da ULA0', 'para o sinal Zero', 'para a entrada Less de todas as ULAs'], e: 'As outras entradas Less recebem 0; o resultado fica 000…0001 ou 000…0000.' },
  { q: 'Por que Set = (bit de sinal de a − b) <b>XOR overflow</b>?', a: 'porque, se a subtração der overflow, o bit de sinal está errado', w: ['para tratar números sem sinal', 'porque o slt precisa de dois bits', 'para o resultado sair invertido'], e: 'Exemplo em 4 bits: −8 − 1 dá 0111 (positivo), mas −8 < 1.' },
  { q: 'Qual é a desvantagem do somador ripple-carry?', a: 'o vai-um atravessa todos os bits em série: o atraso cresce com o número de bits', w: ['não sabe subtrair', 'usa uma memória', 'não detecta overflow'], e: 'O bit 31 só fica certo depois que o carry passou pelos 31 anteriores (caminho crítico).' },
  { q: 'Como se detecta overflow numa soma em C2?', a: 'CarryIn do bit de sinal ≠ CarryOut do bit de sinal', w: ['CarryOut do bit de sinal = 1', 'o resultado é negativo', 'os dois operandos são negativos'], e: 'Equivale a “dois positivos deram negativo ou dois negativos deram positivo”.' }
];
Q.register('aoc05-alu', r => pick(r, ALU_POOL));

// ======================================================================== lição 6
Q.register('aoc06-sig', r => {
  const cls = r.pick(['lw', 'sw', 'R', 'beq', 'I', 'jal']), sigs = C.mono.SIGS.filter(s => s !== 'ALUOp' || cls !== 'jal');
  const s = r.pick(sigs), v = C.mono.MAIN[cls][s];
  const all = s === 'ImmSrc' || s === 'ResultSrc' || s === 'ALUOp' ? ['00', '01', '10', '11', 'xx'] : ['0', '1', 'x'];
  const { choices, answer } = Q.shuffleChoices(r, v, all.filter(x => x !== v));
  const nm = { R: 'uma instrução tipo R', I: 'um addi', lw: 'o lw', sw: 'o sw', beq: 'o beq', jal: 'o jal' }[cls];
  return { html: `No monociclo dos slides, quanto vale <b>${s}</b> para ${nm}?`, choices: choices.map(m), answer,
    explain: `Linha ${{ R: 'do tipo R', I: 'do addi', lw: 'do lw', sw: 'do sw', beq: 'do beq', jal: 'do jal' }[cls]}: ${C.mono.SIGS.map(k => `${k} = ${C.mono.MAIN[cls][k]}`).join(', ')}. “x” = tanto faz (o valor não é usado).` };
});
Q.register('aoc06-time', r => {
  const d = { imem: r.int(15, 30) * 10, rf: r.int(5, 15) * 10, alu: r.int(10, 25) * 10, dmem: r.int(15, 30) * 10, wb: r.int(5, 12) * 10 };
  const T = C.mono.monoTimes(d), ask = r.pick(['clock', 'beq', 'R', 'sw']);
  const txt = `memória de instruções ${d.imem} ps, leitura do banco ${d.rf} ps, ULA ${d.alu} ps, memória de dados ${d.dmem} ps, escrita no banco ${d.wb} ps`;
  return { html: ask === 'clock' ? `Atrasos: ${txt}. Qual é o <b>período do clock</b> do monociclo, em ps?`
    : `Atrasos: ${txt}. Quanto tempo o caminho de ${ask === 'R' ? 'uma instrução tipo R' : 'um ' + ask} <b>realmente usa</b>, em ps?`,
    input: numIn(T[ask], `${T[ask]} ps`, 'ps'), solution: String(T[ask]),
    explain: ask === 'clock' ? `O clock precisa caber a instrução mais lenta, o lw: ${d.imem} + ${d.rf} + ${d.alu} + ${d.dmem} + ${d.wb} = ${T.lw} ps.`
      : `${ask}: ${C.mono.USES[ask].map(u => d[u]).join(' + ')} = ${T[ask]} ps. Mesmo assim ela leva um ciclo inteiro (${T.clock} ps).` };
});
const MONO_POOL = [
  { q: 'Para que serve o mux controlado por <b>ALUSrc</b>?', a: 'escolher se a 2ª entrada da ULA é um registrador (RD2) ou o imediato', w: ['escolher o próximo PC', 'escolher o que é escrito no banco de registradores', 'escolher entre a memória de instruções e a de dados'], e: 'ALUSrc = 0 para tipo R e beq; 1 para lw, sw e addi.' },
  { q: 'O que o mux de <b>ResultSrc</b> escolhe no jal?', a: 'PC + 4 (endereço de retorno)', w: ['o resultado da ULA', 'o dado lido da memória', 'PC + imediato'], e: 'ResultSrc = 10: PCPlus4 vai para rd.' },
  { q: 'Como é calculado <b>PCSrc</b>?', a: 'Branch · Zero + Jump', w: ['Branch + Zero', 'Jump · Zero', 'RegWrite · Branch'], e: 'Desvia se for beq e a subtração deu zero, ou se for jal.' },
  { q: 'Por que o monociclo é lento?', a: 'o clock tem de caber a instrução mais longa (lw), e todas levam esse tempo', w: ['porque executa uma instrução em vários ciclos', 'porque não tem banco de registradores', 'porque a ULA é de 64 bits'], e: 'Um add, que precisaria de bem menos, espera o mesmo período do lw.' },
  { q: 'No sw, por que ResultSrc vale “x”?', a: 'porque RegWrite = 0: nada é escrito no banco, então o resultado não importa', w: ['porque o sw escreve o resultado da ULA na memória', 'porque o sw usa os dois caminhos ao mesmo tempo', 'é um erro da tabela'], e: 'Um “x” (don’t care) permite simplificar a lógica do decodificador.' },
  { q: 'Quais são os três passos de toda instrução no monociclo?', a: 'buscar a instrução, ler os registradores e executar', w: ['buscar, decodificar e escrever na cache', 'ler a memória, escrever a memória e desviar', 'somar, subtrair e comparar'], e: 'Depois disso, cada classe usa um pedaço diferente do caminho (memória, escrita no banco ou desvio).' }
];
Q.register('aoc06-mono', r => pick(r, MONO_POOL));

// ======================================================================== lição 8
Q.register('aoc08-stalls', r => {
  const ld = r() < 0.5, dist = r.int(1, 3), fwd = r() < 0.5;
  const s = !fwd ? Math.max(0, 3 - dist) : (ld && dist === 1 ? 1 : 0);
  const prod = ld ? 'lw s1, 0(a0)' : 'add s1, s2, s3', mid = ['addi t4, t4, 1', 'or t5, t6, t2'].slice(0, dist - 1);
  const code = [prod, ...mid, 'sub t0, s1, t1'].join('\n');
  const { choices, answer } = Q.shuffleChoices(r, String(s), ['0', '1', '2', '3'].filter(x => x !== String(s)));
  return { html: `Pipeline de 5 estágios, <b>${fwd ? 'com' : 'sem'} encaminhamento</b>. Quantas paradas o ${m('sub')} sofre?<pre class="mono small">${code}</pre>`, choices, answer,
    explain: !fwd ? 'Sem encaminhamento, o ID de quem lê precisa cair no WB de quem escreve: distância 1 → 2 paradas, 2 → 1, 3 → 0.'
      : ld ? 'Com encaminhamento, só o load-use logo em seguida para (1 bolha): o dado do lw só existe no fim do MEM.' : 'Com encaminhamento, o resultado de ULA vai do EX/MEM ou do MEM/WB direto para a ULA: nenhuma parada.' };
});
Q.register('aoc08-clock', r => {
  const st = Array.from({ length: 5 }, () => r.int(5, 35) * 10), ask = r.pick(['pipe', 'mono', 'lat', 'n']), n = r.int(5, 20);
  const pipe = Math.max(...st), mono = st.reduce((a, b) => a + b, 0);
  const val = { pipe, mono, lat: 5 * pipe, n: (5 + n - 1) * pipe }[ask];
  const q = { pipe: 'Qual é o período do clock <b>com</b> pipeline?', mono: 'Qual é o período do clock <b>sem</b> pipeline (monociclo)?', lat: 'Qual é a latência de uma instrução <b>com</b> pipeline?', n: `Quanto tempo levam ${n} instruções no pipeline, sem paradas?` }[ask];
  return { html: `Estágios IF, ID, EX, MEM, WB com ${st.join(', ')} ps. ${q} (em ps)`, input: numIn(val, `${val} ps`, 'ps'), solution: String(val),
    explain: { pipe: `O estágio mais lento: ${pipe} ps.`, mono: `A soma: ${mono} ps.`, lat: `5 estágios × ${pipe} = ${5 * pipe} ps (pior que os ${mono} ps do monociclo!).`, n: `(5 + ${n} − 1) × ${pipe} = ${val} ps.` }[ask] };
});
Q.register('aoc08-cycles', r => {
  const n = r.int(6, 30), s = r.int(0, 6), b = r.int(0, 3), tot = 5 + n - 1 + s + 2 * b;
  return { html: `Um programa executa ${n} instruções no pipeline de 5 estágios, com ${s} paradas e ${b} desvio${b === 1 ? '' : 's'} tomado${b === 1 ? '' : 's'} (cada um descarta 2 instruções). Quantos ciclos leva?`,
    input: numIn(tot, String(tot), 'ciclos'), solution: String(tot), explain: `5 + ${n} − 1 + ${s} + 2 × ${b} = ${tot}.` };
});
Q.register('aoc08-stage', r => {
  const k = r.int(1, 6), c = r.int(k, k + 4), j = c - k + 1, names = C.pipe.STAGES;
  const { choices, answer } = Q.shuffleChoices(r, names[j - 1], names.filter(x => x !== names[j - 1]).slice(0, 3));
  return { html: `Sem paradas, a ${k}ª instrução entra no IF no ciclo ${k}. Em que estágio ela está no ciclo ${c}?`, choices, answer, explain: `Estágio nº ${c} − ${k} + 1 = ${j}: ${names[j - 1]}.` };
});

// ======================================================================== lição 9
Q.register('aoc09-mul', r => {
  const a = r.int(2, 15), b = r.int(2, 15), it = r.int(1, 3), R = C.md.mulSteps(3, a, b, 4);
  const row = R.rows.filter(x => x.iter === it).pop();
  return { html: `Algoritmo 3 com 4 bits: multiplicando ${C.bin(a, 4)} (${a}), multiplicador ${C.bin(b, 4)} (${b}). Qual é o registrador Produto (8 bits) no <b>fim da iteração ${it}</b>?`,
    input: binIn(row.regs.Produto, '8 bits'), solution: row.regs.Produto,
    explain: `Começa com ${C.bin(b, 8)} (multiplicador na metade direita). Em cada iteração: se Produto₀ = 1, soma ${C.bin(a, 4)} na metade esquerda; depois shift right.` };
});
Q.register('aoc09-div', r => {
  const n = 4, b = r.int(2, 7), a = r.int(b, 15), R = C.md.divSteps(a, b, n), ask = r.pick(['q', 'r', 'n']);
  const val = { q: R.quotient, r: R.remainder, n: n + 1 }[ask];
  return { html: ask === 'n' ? 'Na divisão com restauração de 4 bits (divisor começando na metade esquerda de um registrador de 8 bits), quantas vezes o laço se repete?'
    : `Divisão com restauração, 4 bits: ${C.bin(a, 4)} ÷ ${C.bin(b, 4)}. Quanto vale o <b>${ask === 'q' ? 'quociente' : 'resto'}</b> no fim (decimal)?`,
    input: numIn(val, String(val)), solution: String(val),
    explain: ask === 'n' ? 'n + 1 = 5: a primeira subtração nunca cabe, porque o divisor começa deslocado n casas para a esquerda.' : `${a} = ${R.quotient} × ${b} + ${R.remainder}.` };
});
const MD_POOL = [
  { q: 'O que muda do algoritmo 1 para o 2 da multiplicação?', a: 'o produto anda para a direita e o multiplicando fica parado: ULA de 32 bits em vez de 64', w: ['o multiplicador passa a morar no produto', 'passa a usar uma ULA de 64 bits', 'passa a testar o bit mais significativo'], e: 'O efeito relativo é o mesmo, mas a soma é feita só na metade esquerda.' },
  { q: 'Onde fica o multiplicador no algoritmo 3?', a: 'na metade direita do registrador Produto', w: ['num registrador próprio de 32 bits', 'na metade esquerda do Produto', 'no registrador Multiplicando'], e: 'A cada shift right sai um bit já usado do multiplicador e entra um bit do produto.' },
  { q: 'Quantos bits tem o produto de dois números de n bits?', a: '2n', w: ['n', 'n + 1', 'n²'], e: 'O maior caso, (2ⁿ − 1)², precisa de 2n bits.' },
  { q: `O que faz ${m('mulh')} no RISC-V?`, a: 'devolve os 32 bits de cima do produto de 64 bits (com sinal)', w: ['multiplica só a metade de cima dos registradores', 'devolve os 32 bits de baixo do produto', 'multiplica números de 16 bits'], e: 'mul dá os 32 de baixo; mulh/mulhu/mulhsu dão os de cima.' },
  { q: 'Na divisão com restauração, o que acontece quando o resto fica negativo?', a: 'soma o divisor de volta (restaura) e o quociente recebe 0', w: ['o quociente recebe 1', 'a divisão para com erro', 'o divisor anda para a esquerda'], e: 'O resto negativo significa que o divisor “não coube”.' },
  { q: 'Como se multiplica com sinal no jeito mais simples?', a: 'multiplica os módulos e aplica o sinal SA XOR SB', w: ['multiplica direto em C2 sem cuidado', 'soma os sinais', 'usa sempre o sinal do multiplicando'], e: 'Sinais iguais → positivo; diferentes → negativo.' }
];
Q.register('aoc09-md', r => pick(r, MD_POOL));

// ======================================================================== lição 10
const F8 = C.fp.fpFormat(4, 3);
Q.register('aoc10-decode', r => {
  let n, d; do { n = r.int(0, 255); d = F8.decode(n); } while (d.kind === 'NaN' || d.kind === 'infinito' || (d.kind !== 'normalizado' && r() < 0.7));
  const b = C.bin(n, 8);
  return { html: `Formato de 8 bits: 1 de sinal, 4 de expoente (bias 7) e 3 de fração. Quanto vale ${m(`${b[0]} ${b.slice(1, 5)} ${b.slice(5)}`)}?`,
    input: numIn(d.value, fmtDec(d.value), 'ex.: -2,75', 1e-9), solution: String(d.value),
    explain: d.kind === 'zero' ? 'E = 0 e F = 0: zero.' : d.kind === 'desnormalizado' ? `E = 0: desnormalizado, (0,${C.bin(d.F, 3)})₂ × 2⁻⁶ = ${fmtDec(d.value)}.`
      : `E = ${d.E}, expoente real ${d.E} − 7 = ${d.exp}; (1,${C.bin(d.F, 3)})₂ × 2^${d.exp} = ${fmtDec(d.value)}.` };
});
Q.register('aoc10-encode', r => {
  const s = r() < 0.5 ? -1 : 1, mant = r.pick([1, 1.25, 1.5, 1.75, 1.125, 1.375, 1.625, 1.875]), e = r.int(-4, 6), x = s * mant * 2 ** e;
  const n = C.fp.FP32.encode(x), d = C.fp.FP32.decode(n);
  const wr = [C.fp.FP32.join(d.s ? 0 : 1, d.E, d.F), C.fp.FP32.join(d.s, d.E - 1, d.F), C.fp.FP32.join(d.s, e + 128, d.F)].filter(v => v !== n);
  const hx = v => m('0x' + C.hex(v));
  const { choices, answer } = Q.shuffleChoices(r, hx(n), wr.map(hx));
  return { html: `Qual é a codificação IEEE 754 de precisão simples de ${fmtDec(x)}?`, choices, answer,
    explain: `${fmtDec(x)} = ${s < 0 ? '−' : ''}${C.fp.binExpand(mant).int},${C.fp.binExpand(mant).frac || '0'} × 2^${e}. S = ${d.s}, E = ${e} + 127 = ${d.E} = ${C.bin(d.E, 8)}, F = ${C.bin(d.F, 23).replace(/0+$/, '') || '0'}000…` };
});
const FP_POOL = [
  { q: 'E com todos os bits em 1 e F ≠ 0 representa…', a: 'NaN', w: ['infinito', 'o maior número normalizado', 'um desnormalizado'], e: 'E máximo: F = 0 é infinito, F ≠ 0 é NaN.' },
  { q: 'E = 0 e F ≠ 0 representa…', a: 'um número desnormalizado (sem o 1 implícito)', w: ['zero', 'NaN', 'o menor normalizado'], e: 'Os desnormalizados preenchem o buraco entre 0 e o menor normalizado (underflow gradual).' },
  { q: 'Por que o expoente é guardado com <b>bias</b> (polarizado)?', a: 'para números maiores terem padrões de bits maiores: dá para comparar como inteiros', w: ['para caber números negativos na fração', 'para ganhar um bit de precisão', 'porque o C2 não funciona com 8 bits'], e: 'Expoente pequeno (negativo) vira um padrão pequeno; a ordem dos campos faz o resto.' },
  { q: 'Na multiplicação em ponto flutuante, o expoente do resultado é…', a: 'Ex + Ey − bias', w: ['Ex + Ey', 'Ex × Ey', 'Ex − Ey + bias'], e: 'Somando dois expoentes polarizados, o bias entra duas vezes; tira-se um.' },
  { q: 'Qual é o primeiro passo da soma em ponto flutuante?', a: 'igualar os expoentes, deslocando o significando do menor', w: ['somar os expoentes', 'multiplicar os significandos', 'arredondar os dois operandos'], e: 'Só se somam significandos com as vírgulas alinhadas.' },
  { q: 'Quantos bits de expoente e de fração tem a precisão simples?', a: '8 de expoente e 23 de fração', w: ['11 de expoente e 52 de fração', '7 de expoente e 24 de fração', '8 de expoente e 24 de fração'], e: '1 + 8 + 23 = 32. A dupla usa 1 + 11 + 52 = 64.' },
  { q: 'Por que 0,1 + 0,2 não dá exatamente 0,3 num computador?', a: '0,1 e 0,2 não têm representação binária finita, então já estão arredondados', w: ['porque a ULA de ponto flutuante tem defeito', 'porque o expoente estoura', 'porque a soma é feita em inteiros'], e: '0,1 = 0,0001100110011…₂ (dízima): é guardado o valor mais próximo.' }
];
Q.register('aoc10-fp', r => pick(r, FP_POOL));

// ======================================================================== lição 11
Q.register('aoc11-split', r => {
  const blocks = 2 ** r.int(4, 10), ways = 2 ** r.int(0, 3), bs = 2 ** r.int(2, 6);
  const c = new C.Cache({ blocks, ways: Math.min(ways, blocks), blockSize: bs }), F = c.addrFields(32), ask = r.pick(['tag', 'index', 'offset']);
  const right = String(F[ask]);
  const wr = [F.tag, F.index, F.offset, F[ask] + 1, Math.max(0, F[ask] - 1), F[ask] + 2].map(String).filter(x => x !== right);
  const { choices, answer } = Q.shuffleChoices(r, right, [...new Set(wr)].slice(0, 3));
  const nm = { tag: 'tag', index: 'índice', offset: 'offset' }[ask];
  return { html: `Cache de ${blocks} blocos de ${bs} bytes, ${ways === 1 ? 'mapeamento direto' : ways + ' vias'}, endereços de 32 bits. Quantos bits tem o <b>${nm}</b>?`, choices, answer,
    explain: `offset = log₂(${bs}) = ${F.offset}; conjuntos = ${blocks} ÷ ${ways} = ${c.sets} → índice = ${F.index}; tag = 32 − ${F.index} − ${F.offset} = ${F.tag}.` };
});
Q.register('aoc11-seq', r => {
  const blocks = r.pick([4, 8]), ways = r.pick([1, 1, 2]), seq = Array.from({ length: 7 }, () => r.int(0, 20));
  const c = new C.Cache({ blocks, ways }), hits = seq.filter(a => c.access(a).hit).length;
  return { html: `Cache de ${blocks} blocos de 1 palavra, ${ways === 1 ? 'mapeamento direto' : '2 vias com LRU'}, começando vazia. Endereços de palavra: ${m(seq.join(', '))}. Quantos <b>hits</b>?`,
    input: numIn(hits, String(hits), 'hits'), solution: String(hits), explain: `Resultado: ${c.log.map(e => e.hit ? 'H' : 'M').join(' ')}. Confira no simulador com a mesma configuração.` };
});
Q.register('aoc11-cpi', r => {
  const base = r.pick([1, 1.5, 2]), im = r.pick([1, 2, 3]) / 100, dm = r.pick([2, 4, 5, 8]) / 100, mf = r.pick([20, 25, 30, 36, 40]) / 100, pen = r.pick([40, 50, 80, 100, 200]);
  const R = C.cpiWithCache({ base, imiss: im, dmiss: dm, memFrac: mf, penalty: pen }), v = +R.cpi.toFixed(2);
  return { html: `CPI base ${fmtDec(base)}; miss rate da cache de instruções ${fmtDec(im * 100)}%, da de dados ${fmtDec(dm * 100)}%; penalidade ${pen} ciclos; ${fmtDec(mf * 100)}% das instruções são loads/stores. Qual é o CPI real? (2 casas)`,
    input: numIn(v, fmtDec(v), 'ex.: 4,52', 0.011), solution: String(v),
    explain: `${fmtDec(base)} + 1 × ${fmtDec(im)} × ${pen} + ${fmtDec(mf)} × ${fmtDec(dm)} × ${pen} = ${fmtDec(base)} + ${fmtDec(R.i)} + ${fmtDec(R.d)} = ${fmtDec(v)}.` };
});
const CACHE_POOL = [
  { q: 'Percorrer um vetor em ordem aproveita principalmente qual localidade?', a: 'espacial', w: ['temporal', 'nenhuma', 'de controle'], e: 'Vizinhos no endereço são usados em seguida: trazer blocos ajuda.' },
  { q: 'Num laço, a mesma variável é lida a cada volta. Qual localidade é essa?', a: 'temporal', w: ['espacial', 'sequencial', 'associativa'], e: 'O mesmo endereço volta a ser usado logo.' },
  { q: 'O que o bit <b>sujo</b> (dirty) indica numa cache write-back?', a: 'que o bloco foi modificado e precisa ir para a memória quando sair', w: ['que o bloco é inválido', 'que o bloco foi lido muitas vezes', 'que o bloco está na TLB'], e: 'Se D = 0, a cópia da memória ainda é igual e não precisa ser escrita.' },
  { q: 'Qual combinação de políticas de escrita é a mais comum?', a: 'write-back + write-allocate', w: ['write-back + no-write-allocate', 'write-through + write-allocate', 'nenhuma: caches não aceitam escrita'], e: 'E write-through costuma vir com no-write-allocate.' },
  { q: 'Por que se usa uma cache L2?', a: 'para que um miss na L1 não precise ir até a DRAM, que é muito mais lenta', w: ['para dobrar o tamanho do bloco da L1', 'para guardar a tabela de páginas', 'para a L1 poder ser de mapeamento direto'], e: 'A L1 foca no tempo de acerto; a L2 em reduzir os misses que vão à memória.' },
  { q: 'Aumentar a associatividade de 1 para 2 vias tende a…', a: 'diminuir os misses por conflito', w: ['aumentar a miss rate', 'eliminar todos os misses', 'diminuir o tempo de acerto'], e: 'Dois blocos que disputavam a mesma linha agora cabem juntos no conjunto. O maior ganho é de 1 para 2 vias.' }
];
Q.register('aoc11-cache', r => pick(r, CACHE_POOL));

// ======================================================================== lição 12
Q.register('aoc12-translate', r => {
  const vpn = r.int(0x10, 0xFFFFF), off = r.int(0, 0xFFF), ppn = r.int(0x10, 0x3FFFF), va = vpn * 4096 + off, pa = ppn * 4096 + off;
  return { html: `Páginas de 4 KB, endereços de 32 bits. A tabela de páginas diz que a página virtual ${m('0x' + C.hex(vpn, 5))} está na página física ${m('0x' + C.hex(ppn, 5))}. Qual é o endereço físico de ${m('0x' + C.hex(va))}?`,
    input: hexIn(pa, 8, 'ex.: 0x0012FA7C'), solution: '0x' + C.hex(pa),
    explain: `Offset de 12 bits = 3 dígitos hexa (${C.hex(off, 3)}), que passam iguais. VPN ${C.hex(vpn, 5)} → PPN ${C.hex(ppn, 5)}: ${m('0x' + C.hex(pa))}.` };
});
Q.register('aoc12-bits', r => {
  const vb = r.pick([32, 32, 36, 40, 48]), pb = r.int(12, 16), ask = r.pick(['off', 'vpn', 'size']), eb = r.pick([4, 8]);
  const val = { off: pb, vpn: vb - pb, size: null }[ask];
  if (ask === 'size') {
    const mb = 2 ** (vb - pb) * eb / 2 ** 20;
    const fmtB = x => x >= 1024 ? `${x / 1024} GB` : x >= 1 ? `${x} MB` : `${x * 1024} KB`;
    const right = fmtB(mb), wr = [fmtB(mb * 2), fmtB(mb / 2), fmtB(mb * eb), `${2 ** (vb - pb - 10)} KB`].filter(x => x !== right);
    const { choices, answer } = Q.shuffleChoices(r, right, [...new Set(wr)].slice(0, 3));
    return { html: `Endereços virtuais de ${vb} bits, páginas de ${2 ** pb / 1024} KB e entradas de ${eb} bytes. Qual o tamanho da tabela de páginas (de um nível) de cada processo?`, choices, answer,
      explain: `2^${vb} / 2^${pb} = 2^${vb - pb} entradas × ${eb} bytes = ${right}.` };
  }
  return { html: `Endereços virtuais de ${vb} bits e páginas de ${2 ** pb / 1024} KB. Quantos bits tem o <b>${ask === 'off' ? 'offset' : 'número da página virtual (VPN)'}</b>?`,
    input: numIn(val, String(val), 'bits'), solution: String(val), explain: `offset = log₂(${2 ** pb}) = ${pb}; VPN = ${vb} − ${pb} = ${vb - pb}.` };
});
const VM_POOL = [
  { q: 'TLB miss significa que…', a: 'a tradução não estava na TLB; a página pode estar na RAM ou não', w: ['a página com certeza não está na RAM', 'o dado não está na cache', 'o endereço virtual é inválido'], e: 'Só depois de olhar a tabela de páginas se sabe se é falta de página de verdade.' },
  { q: 'Quem trata uma falta de página?', a: 'o sistema operacional (é uma exceção)', w: ['só o hardware da MMU', 'a cache L2', 'o próprio programa, com um if'], e: 'Custa milhões de ciclos (disco); vale gastar software para escolher bem a página que sai.' },
  { q: 'Na tradução, o que muda entre o endereço virtual e o físico?', a: 'só o número da página; o offset passa igual', w: ['só o offset', 'os dois', 'nada: a MMU só verifica permissões'], e: 'Página virtual e física têm o mesmo tamanho.' },
  { q: 'Por que a memória virtual usa páginas grandes e colocação totalmente associativa?', a: 'porque uma falta de página é caríssima (disco), então vale tudo para ter menos faltas', w: ['porque a RAM é mais rápida que a cache', 'para a TLB não ser necessária', 'porque as páginas ficam na cache L1'], e: 'Penalidade de milhões de ciclos muda as prioridades do projeto.' },
  { q: 'O que a TLB guarda?', a: 'traduções recentes de página virtual para física', w: ['cópias dos dados mais usados', 'a tabela de páginas inteira', 'as páginas que estão no disco'], e: 'É uma cache de traduções, pequena (dezenas a centenas de entradas).' },
  { q: 'Como a memória virtual protege um processo do outro?', a: 'cada processo tem sua tabela de páginas, e não consegue gerar endereço físico de outro', w: ['criptografando a RAM', 'dando a cada processo uma cache própria', 'impedindo dois processos na RAM ao mesmo tempo'], e: 'O SO controla as tabelas; o processo só enxerga o próprio espaço de endereços.' }
];
Q.register('aoc12-vm', r => pick(r, VM_POOL));
})();
