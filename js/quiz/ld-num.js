/* Geradores de questões das lições 1, 2, 8 e 9 de LD (bits, bases, complemento de 2, somadores).
 * Respostas calculadas por numsys.js. Questões digitadas trazem `solution` para os testes. */
(function () {
'use strict';
const LD = window.LDAOC, Q = LD.quiz, N = LD.num;
const m = s => `<span class="mono">${s}</span>`;
const f = v => Object.is(v, -0) ? '−0' : String(v).replace('-', '−');
const clean = s => String(s).trim().toUpperCase().replace(/[\s_]/g, '').replace(/^0[BX]/, '').replace(/[₀-₉]+$/, '');
const numInput = (right, base, ph) => ({
  placeholder: ph,
  check: s => { const v = N.parseBase(clean(s), base); return v === right ? { ok: true } : { ok: false, msg: `Resposta: ${m(N.toBase(right, base))}.` }; }
});
const pick4 = (r, right, cands) => Q.shuffleChoices(r, right, cands.filter(x => x !== right).slice(0, 3));

// ---------------------------------------------------------------- lição 1
Q.register('ld01-count', r => {
  const n = r.int(3, 10), right = String(2 ** n);
  const { choices, answer } = pick4(r, right, [String(2 * n), String(n * n), String(2 ** n - 1), String(2 ** (n + 1))]);
  return { html: `Quantos valores <b>diferentes</b> dá para representar com ${n} bits?`, choices, answer,
    explain: `Cada bit dobra as possibilidades: 2<sup>${n}</sup> = ${right} (de 0 a ${2 ** n - 1}, se forem números sem sinal).` };
});
Q.register('ld01-ascii', r => {
  const d = r.int(0, 9), code = 0x30 + d;
  const right = N.toBase(code, 2, 7);
  const { choices, answer } = pick4(r, right, [N.toBase(d, 2, 7), N.toBase(code + 16, 2, 7), N.toBase(0x40 + d, 2, 7), N.toBase(code ^ 1, 2, 7)]);
  return { html: `Qual é o código ASCII (7 bits) do <b>caractere</b> ${m("'" + d + "'")}?`, choices: choices.map(m), answer,
    explain: `Os dígitos começam em ${m('011 0000')} (48). Os 3 bits de cima são ${m('011')} e os 4 de baixo são o próprio dígito: ${m(right.slice(0, 3) + ' ' + right.slice(3))} = ${code}. Caractere '${d}' ≠ número ${d}.` };
});
const CAD = [
  ['descrever o circuito, por esquemático ou HDL', 'entrada do projeto (design entry)'],
  ['gerar portas a partir da descrição e otimizar as expressões', 'síntese lógica'],
  ['conferir o comportamento supondo atraso zero nas portas', 'simulação funcional'],
  ['mapear o circuito nos recursos do chip e definir as ligações', 'projeto físico (implementação)'],
  ['conferir o comportamento com os atrasos reais de portas e fios', 'simulação temporal'],
  ['gravar a configuração numa FPGA ou fabricar o chip', 'configuração ou fabricação']
];
Q.register('ld01-cad', r => {
  const [desc, right] = r.pick(CAD);
  const { choices, answer } = Q.shuffleChoices(r, right, r.shuffle(CAD.map(c => c[1]).filter(x => x !== right)).slice(0, 3));
  return { html: `No fluxo de projeto com ferramentas CAD, qual etapa serve para <b>${desc}</b>?`, choices, answer,
    explain: 'Ordem típica: entrada do projeto → síntese → simulação funcional → projeto físico → simulação temporal → configuração/fabricação.' };
});
Q.register('ld01-tech', r => {
  const opts = [
    ['Um produto vendido aos milhões que precisa do melhor desempenho e menor consumo possível', 'ASIC (chip sob medida)'],
    ['Um protótipo que vai mudar várias vezes, feito em pouca quantidade', 'FPGA (dispositivo programável)'],
    ['Montar uma função simples com chips prontos de portas, como nos anos 70', 'chips padrão (standard chips)']
  ];
  const [q, right] = r.pick(opts);
  const { choices, answer } = Q.shuffleChoices(r, right, opts.map(o => o[1]).filter(x => x !== right));
  return { html: `${q}. Qual tecnologia combina melhor?`, choices, answer,
    explain: 'ASIC: caro e demorado para projetar, mas imbatível em grande escala. FPGA: reprogramável, ótimo para protótipos e baixa escala. Chips padrão: funções fixas ligadas numa placa.' };
});

// ---------------------------------------------------------------- lição 2
Q.register('ld02-tobin', r => {
  const v = r.int(20, 250);
  return { html: `Converta ${m(v + '<sub>10</sub>')} para <b>binário</b>.`, input: numInput(v, 2, 'ex.: 10110'), solution: N.toBase(v, 2),
    explain: `Divisões por 2: restos ${N.divSteps(v).map(s => s.r).join(', ')} (do LSB para o MSB) → ${m(N.toBase(v, 2))}. Ou some potências: ${N.weights(N.toBase(v, 2), 2).filter(x => x.d).map(x => x.w).join(' + ')} = ${v}.` };
});
Q.register('ld02-tohex', r => {
  const v = r.int(40, 4000), b = N.toBase(v, 2);
  return { html: `Converta ${m(b + '<sub>2</sub>')} para <b>hexadecimal</b>.`, input: numInput(v, 16, 'ex.: 3F'), solution: N.toBase(v, 16),
    explain: `Grupos de 4 a partir da direita: ${N.groupBits(b, 4).map(g => `${g}→${N.toBase(parseInt(g, 2), 16)}`).join(' ')} → ${m(N.toBase(v, 16))}.` };
});
Q.register('ld02-todec', r => {
  const v = r.int(17, 255), h = N.toBase(v, 16);
  return { html: `Quanto vale ${m(h + '<sub>16</sub>')} em <b>decimal</b>?`, input: numInput(v, 10, 'número decimal'), solution: String(v),
    explain: N.weights(h, 16).map(x => `${x.d}·16<sup>${x.p}</sup>`).join(' + ') + ` = ${v}.` };
});
Q.register('ld02-oct', r => {
  let v; do { v = r.int(64, 511); } while (N.toBase(v, 2).length % 3 === 0);
  const b = N.toBase(v, 2), right = N.toBase(v, 8);
  // erro comum: agrupar a partir da esquerda
  const wrongL = []; for (let i = 0; i < b.length; i += 3) wrongL.push(parseInt(b.slice(i, i + 3), 2));
  const { choices, answer } = pick4(r, right, [wrongL.join(''), N.toBase(v, 16), N.toBase(v + 1, 8), N.toBase(v ^ 8, 8)]);
  return { html: `Quanto vale ${m(b + '<sub>2</sub>')} em <b>octal</b>?`, choices: choices.map(m), answer,
    explain: `Grupos de 3 <b>a partir da direita</b> (completando com zeros à esquerda): ${N.groupBits(b, 3).join(' ')} → ${right}. Agrupar a partir da esquerda dá ${wrongL.join('')}, que está errado.` };
});
Q.register('ld02-range', r => {
  const n = r.int(4, 16), right = String(2 ** n - 1);
  const { choices, answer } = pick4(r, right, [String(2 ** n), String(2 ** (n - 1)), String(2 ** (n - 1) - 1)]);
  return { html: `Qual é o <b>maior</b> número sem sinal que cabe em ${n} bits?`, choices, answer, explain: `Todos os bits em 1: 2<sup>${n}</sup> − 1 = ${right}.` };
});

// ---------------------------------------------------------------- lição 8
Q.register('ld08-enc', r => {
  const n = 8, v = -r.int(1, 128), b = N.encode(v, n, 'c2');
  return { html: `Represente ${m(f(v))} em <b>complemento de 2</b> com 8 bits.`, input: { placeholder: '8 bits',
      check: s => { const t = clean(s); return t === b ? { ok: true } : { ok: false, msg: /^[01]{8}$/.test(t) ? `Resposta: ${m(b)} (seu padrão vale ${f(N.decode(t, 'c2'))}).` : `Escreva 8 bits. Resposta: ${m(b)}.` }; } },
    solution: b, explain: `+${-v} = ${m(N.toBase(-v, 2, 8))}; inverte → ${m(N.invert(N.toBase(-v, 2, 8)))}; soma 1 → ${m(b)}.` + (v === -128 ? ' (−128 é o único sem positivo correspondente em 8 bits.)' : '') };
});
Q.register('ld08-dec', r => {
  const v = r.int(-128, 127), b = N.encode(v, 8, 'c2');
  return { html: `Quanto vale ${m(b)} em complemento de 2 (8 bits)?`, input: { placeholder: 'ex.: -37',
      check: s => { const x = parseInt(String(s).replace('−', '-'), 10); return x === v ? { ok: true } : { ok: false, msg: `Resposta: ${f(v)}.` }; } },
    solution: String(v), explain: b[0] === '1' ? `O MSB pesa −128: −128 + ${parseInt(b.slice(1), 2)} = ${f(v)}.` : `MSB = 0: positivo, leia normalmente: ${v}.` };
});
Q.register('ld08-ovf', r => {
  const a = r.int(-8, 7), b = r.int(-8, 7), sum = a + b, ovf = sum > 7 || sum < -8;
  const ab = N.encode(a, 4, 'c2'), bb = N.encode(b, 4, 'c2'), res = N.add(ab, bb, 0);
  const right = ovf ? 'sim' : 'não';
  const { choices, answer } = Q.shuffleChoices(r, right, [ovf ? 'não' : 'sim']);
  return { html: `Em 4 bits com complemento de 2: ${m(ab)} + ${m(bb)} (= ${f(a)} + ${f(b)}). O resultado ${m(res.sum)} tem <b>overflow</b>?`, choices, answer,
    explain: `c<sub>4</sub> = ${res.c[4]}, c<sub>3</sub> = ${res.c[3]} → V = c<sub>4</sub> ⊕ c<sub>3</sub> = ${res.V}. ` + (ovf ? `${f(sum)} não cabe em −8..+7; o padrão ${res.sum} seria lido como ${f(N.decode(res.sum, 'c2'))}.` : `${f(sum)} cabe em 4 bits.`) + (res.cout && !ovf ? ' Houve carry de saída, mas carry não é overflow.' : '') };
});
Q.register('ld08-rep', r => {
  const b = '1' + N.toBase(r.int(0, 7), 2, 3), reps = [['sinal-magnitude', 'sm'], ['complemento de 1', 'c1'], ['complemento de 2', 'c2']];
  const [name, k] = r.pick(reps), right = f(N.decode(b, k));
  const others = reps.filter(x => x[1] !== k).map(x => f(N.decode(b, x[1]))).concat([String(parseInt(b, 2))]);
  const { choices, answer } = pick4(r, right, others);
  return { html: `Os bits ${m(b)} representam qual valor em <b>${name}</b> (4 bits)?`, choices, answer,
    explain: `Sinal-magnitude: ${f(N.decode(b, 'sm'))} · C1: ${f(N.decode(b, 'c1'))} · C2: ${f(N.decode(b, 'c2'))} · sem sinal: ${parseInt(b, 2)}.` };
});
Q.register('ld08-ext', r => {
  const v = r.int(-8, 7), b = N.encode(v, 4, 'c2'), right = N.signExtend(b, 8);
  const { choices, answer } = pick4(r, right, [N.zeroExtend(b, 8), b + '0000', N.signExtend(N.invert(b), 8)]);
  return { html: `Estenda ${m(b)} (C2, 4 bits) para 8 bits <b>sem mudar o valor</b>.`, choices: choices.map(m), answer,
    explain: `Repita o bit de sinal (${b[0]}) à esquerda: ${m(right)} = ${f(v)}. Completar com zeros só funciona para positivos.` };
});

// ---------------------------------------------------------------- lição 9
Q.register('ld09-fa', r => {
  const x = r.int(0, 1), y = r.int(0, 1), c = r.int(0, 1), res = N.fullAdd(x, y, c);
  const right = `c<sub>out</sub> = ${res.c}, s = ${res.s}`;
  const all = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => `c<sub>out</sub> = ${a}, s = ${b}`);
  const { choices, answer } = Q.shuffleChoices(r, right, all.filter(a => a !== right));
  return { html: `Somador completo com x = ${x}, y = ${y}, c<sub>in</sub> = ${c}. Quais são as saídas?`, choices, answer,
    explain: `${x} + ${y} + ${c} = ${x + y + c} = ${m(String(res.c) + res.s)}<sub>2</sub>: s = x ⊕ y ⊕ c<sub>in</sub> = ${res.s}; c<sub>out</sub> = maioria das três = ${res.c}.` };
});
Q.register('ld09-carries', r => {
  const x = N.toBase(r.int(0, 15), 2, 4), y = N.toBase(r.int(0, 15), 2, 4), res = N.add(x, y, 0);
  const right = res.c.slice(1).reverse().join('');
  return { html: `Some ${m(x)} + ${m(y)} num ripple-carry de 4 bits (c<sub>0</sub> = 0). Escreva os carries ${m('c4 c3 c2 c1')} (4 bits).`,
    input: { placeholder: 'c4c3c2c1', check: s => clean(s) === right ? { ok: true } : { ok: false, msg: `Resposta: ${m(right)}; soma ${m(res.sum)}.` } }, solution: right,
    explain: `Coluna a coluna, da direita para a esquerda: c<sub>i+1</sub> = 1 quando pelo menos dois de x<sub>i</sub>, y<sub>i</sub>, c<sub>i</sub> valem 1. Soma = ${m(res.sum)}.` };
});
Q.register('ld09-gp', r => {
  const x = N.toBase(r.int(0, 15), 2, 4), y = N.toBase(r.int(0, 15), 2, 4), c = N.cla(x, y, 0);
  const k = r.int(2, 4), right = String(c.c[k]);
  const { choices, answer } = Q.shuffleChoices(r, right, [right === '1' ? '0' : '1']);
  return { html: `Lookahead com x = ${m(x)}, y = ${m(y)}, c<sub>0</sub> = 0. Quanto vale c<sub>${k}</sub>? (g = ${m(c.g.slice().reverse().join(''))}, p = ${m(c.p.slice().reverse().join(''))})`, choices, answer,
    explain: `c<sub>${k}</sub> = ${N.claExpr(k).replace(/([gpc])(\d)/g, '$1<sub>$2</sub>')}. Um carry nasce onde g = 1 e atravessa os estágios com p = 1.` };
});
Q.register('ld09-delay', r => {
  const n = r.pick([4, 8, 16, 32, 64]), right = String(2 * n);
  const { choices, answer } = pick4(r, right, [String(n), String(4 * n), String(2 * Math.log2(n)), '2']);
  return { html: `Num ripple-carry de ${n} bits, cada somador completo leva 2 atrasos de porta do c<sub>in</sub> ao c<sub>out</sub>. Quantos atrasos até c<sub>${n}</sub> ficar pronto (pior caso)?`, choices, answer,
    explain: `O carry atravessa os ${n} estágios: ${n} × 2 = ${right}. O atraso cresce com n — é o que o carry-lookahead evita.` };
});
LD.quizLdNum = { clean };
})();
