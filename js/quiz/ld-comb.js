/* Geradores de questões das lições combinacionais de LD (3, 4, 5, 7, 10, 11, 12).
 * Respostas calculadas por boolmin.js e numsys.js. */
(function () {
'use strict';
const LD = window.LDAOC, Q = LD.quiz, B = LD.bool, N = LD.num;
const m = s => `<span class="mono">${B.htmlVars(s)}</span>`;
const tt = (src, vars) => B.truthTable(B.parseExpr(src), vars).join('');
const VARS3 = ['x', 'y', 'z'];
const equiv = (a, b, vars) => tt(a, vars) === tt(b, vars);

// ---------------------------------------------------------------- lição 3
const GATES2 = { AND: '0001', OR: '0111', NAND: '1110', NOR: '1000', XOR: '0110', XNOR: '1001' };
Q.register('ld03-which', r => {
  const names = Object.keys(GATES2), right = r.pick(names), col = GATES2[right];
  const table = `<table class="tt" style="margin:.4rem 0"><thead><tr><th>x</th><th>y</th><th class="sep">f</th></tr></thead><tbody>${[0, 1, 2, 3].map(i => `<tr><td>${i >> 1}</td><td>${i & 1}</td><td class="sep">${col[i]}</td></tr>`).join('')}</tbody></table>`;
  const { choices, answer } = Q.shuffleChoices(r, right, r.shuffle(names.filter(n => n !== right)).slice(0, 3));
  return { html: 'Que porta tem esta tabela-verdade?' + table, choices, answer,
    explain: { AND: 'Só dá 1 com as duas entradas em 1.', OR: 'Dá 1 se pelo menos uma entrada é 1.', NAND: 'É o AND invertido: só dá 0 com as duas em 1.', NOR: 'É o OR invertido: só dá 1 com as duas em 0.', XOR: 'Dá 1 quando as entradas são diferentes.', XNOR: 'Dá 1 quando as entradas são iguais.' }[right] };
});
const EXPRS = ["x y + z'", "(x + y)'z", "x ⊕ y ⊕ z", "(x y)' + x z", "x'(y + z)", "(x + y')(y + z)", "(x ⊕ y)' z", "x y z + x' y' z'"];
Q.register('ld03-eval', r => {
  const e = r.pick(EXPRS), v = [r.int(0, 1), r.int(0, 1), r.int(0, 1)];
  const out = B.evalExpr(B.parseExpr(e), { x: v[0], y: v[1], z: v[2] });
  const { choices, answer } = Q.shuffleChoices(r, String(out), [String(1 - out)]);
  return { html: `Quanto vale ${m('f = ' + e)} com x = ${v[0]}, y = ${v[1]}, z = ${v[2]}?`, choices, answer,
    explain: 'Resolva por partes, na precedência: NOT, depois AND, depois OR (parênteses primeiro). Em XOR, conte os 1s: ímpar dá 1.' };
});
const UNIV = [
  ['um NOT', 'um NAND com as duas entradas ligadas em x', ['um NAND com uma entrada em 0', 'dois NAND em série', 'não dá para fazer NOT só com NAND']],
  ['um AND', 'um NAND seguido de um NAND usado como inversor', ['dois NAND em paralelo', 'um NAND com as entradas invertidas', 'um NOR seguido de um NAND']],
  ['um OR', 'inverter cada entrada (NAND como inversor) e passar por um NAND', ['um NAND seguido de inversor', 'um NAND com três entradas', 'dois NAND em série sem inversor']]
];
Q.register('ld03-universal', r => {
  const [what, right, wr] = r.pick(UNIV);
  const { choices, answer } = Q.shuffleChoices(r, right, wr);
  return { html: `Como fazer <b>${what}</b> usando só portas NAND?`, choices, answer,
    explain: "(x·x)' = x' (inversor). AND = NAND invertido. OR: por DeMorgan, x + y = (x'·y')', ou seja, NAND das entradas invertidas. Por isso o NAND é uma porta <b>universal</b>." };
});

// ---------------------------------------------------------------- lição 4
// complemento de uma SOP de 2 termos com 2 literais cada
function randLit(r, v) { return v + (r() < 0.5 ? "'" : ''); }
const neg = l => l.endsWith("'") ? l.slice(0, -1) : l + "'";
Q.register('ld04-demorgan', r => {
  for (let k = 0; k < 50; k++) {
    const vs = r.shuffle(VARS3);
    const t1 = [randLit(r, vs[0]), randLit(r, vs[1])], t2 = [randLit(r, vs[2]), randLit(r, vs[r.int(0, 1)])];
    if (t2[0][0] === t2[1][0]) continue;
    const src = `(${t1.join('')} + ${t2.join('')})'`;
    const right = `(${t1.map(neg).join(' + ')})(${t2.map(neg).join(' + ')})`;
    const w1 = `${t1.map(neg).join('')} + ${t2.map(neg).join('')}`;            // esqueceu de trocar o operador
    const w2 = `(${t1.join(' + ')})(${t2.join(' + ')})`;                       // esqueceu de complementar
    const w3 = `(${t1.map(neg).join(' + ')}) + (${t2.map(neg).join(' + ')})`;  // trocou só por dentro
    const wr = [w1, w2, w3].filter(w => !equiv(w, src, VARS3));
    if (!equiv(right, src, VARS3) || wr.length < 2) continue;
    const { choices, answer } = Q.shuffleChoices(r, right, wr);
    return { html: `Aplique DeMorgan: ${m(src)} = ?`, choices: choices.map(m), answer,
      explain: `Complemento de uma soma = produto dos complementos; complemento de cada produto = soma dos literais complementados. Resultado: ${m(right)}.` };
  }
  return Q.gens['ld04-identity'](r);
});
const IDS = [
  ["x + x'y = x + y", 'identidade 16 (eliminação do complemento)'], ['x + xy = x', 'absorção (13)'], ["xy + xy' = x", 'combinação (14)'],
  ["(xy)' = x' + y'", 'DeMorgan (15)'], ["xy + yz + x'z = xy + x'z", 'consenso (17)'], ['x + yz = (x + y)(x + z)', 'distributiva (12b)'],
  ["x + x' = 1", 'complemento (8b)'], ['x + x = x', 'idempotência (7b)'], ['x · 0 = 0', 'elemento nulo (5a)']
];
Q.register('ld04-identity', r => {
  const [eq, right] = r.pick(IDS);
  const { choices, answer } = Q.shuffleChoices(r, right, r.shuffle(IDS.map(i => i[1]).filter(x => x !== right)).slice(0, 3));
  return { html: `Que propriedade justifica ${m(eq)}?`, choices, answer, explain: 'Os números seguem a tabela de identidades da lição (a mesma numeração do livro-texto).' };
});
const SIMP = ["x y + x y'", "x + x' y", "x y + x y z", "(x + y)(x + y')", "x y + x' z + y z", "x' y' z + x' y z + x y z", "x (x' + y)", "x y' + x y + x' y", "(x + y)(x' + z)(y + z)"];
Q.register('ld04-simplify', r => {
  const e = r.pick(SIMP), vars = B.sortVars(B.exprVars(B.parseExpr(e)));
  const t = B.truthTable(B.parseExpr(e), vars), ones = t.map((v, i) => v ? i : -1).filter(i => i >= 0);
  const min = B.minimizeSOP(vars.length, ones, []), sol = B.sopStr(min.best, vars);
  return { html: `Simplifique ${m(e)} (escreva em soma de produtos, com o menor número de literais).`,
    input: { placeholder: "ex.: x + y'z", check: s => {
      let a; try { a = B.parseExpr(s); } catch (err) { return { ok: false, msg: 'Não consegui ler: ' + err.message }; }
      const extra = [...B.exprVars(a)].filter(v => !vars.includes(v));
      if (extra.length) return { ok: false, msg: `Use só ${vars.join(', ')}.` };
      if (B.truthTable(a, vars).join('') !== t.join('')) return { ok: false, msg: `Não é equivalente. Uma resposta: ${m(sol)}.` };
      const c = B.twoLevelCost(a, 'sop');
      if (c && c.lits <= min.lits) return { ok: true, msg: `Mínima: ${m(sol)}.` };
      return { ok: false, msg: `Equivalente, mas dá para simplificar mais: ${m(sol)} (${min.lits} literal(is)).` };
    } }, solution: sol, explain: 'Procure x + x\'y = x + y, absorção, combinação (xy + xy\' = x) e consenso. Na dúvida, desenhe o mapa de Karnaugh.' };
});

// ---------------------------------------------------------------- lição 5
function randFn3(r) { let f; do { f = Array.from({ length: 8 }, () => r() < 0.5 ? 1 : 0); } while (f.every(v => v) || f.every(v => !v)); return f; }
const ttHtml = f => `<table class="tt" style="margin:.4rem 0"><thead><tr><th>#</th><th>x<sub>1</sub>x<sub>2</sub>x<sub>3</sub></th><th class="sep">f</th></tr></thead><tbody>${f.map((v, i) => `<tr><td class="muted">${i}</td><td>${i.toString(2).padStart(3, '0')}</td><td class="sep">${v}</td></tr>`).join('')}</tbody></table>`;
const listOf = (f, v) => f.map((x, i) => x === v ? i : -1).filter(i => i >= 0);
Q.register('ld05-sigma', r => {
  const f = randFn3(r), ones = listOf(f, 1);
  return { html: 'Escreva f como soma de mintermos: digite os índices (separados por vírgula).' + ttHtml(f),
    input: { placeholder: 'ex.: 1, 4, 5', check: s => {
      const got = [...new Set(String(s).replace(/Σm|\(|\)/gi, '').split(/[\s,;]+/).filter(Boolean).map(Number))].sort((a, b) => a - b);
      return got.join() === ones.join() ? { ok: true } : { ok: false, msg: `f = Σm(${ones.join(', ')}).` };
    } }, solution: ones.join(', '), explain: 'Os mintermos de f são as linhas onde f = 1.' };
});
Q.register('ld05-pi', r => {
  const f = randFn3(r), ones = listOf(f, 1), zeros = listOf(f, 0);
  const right = `ΠM(${zeros.join(', ')})`;
  const cand = [`ΠM(${ones.join(', ')})`, `ΠM(${zeros.map(i => 7 - i).sort().join(', ')})`, `ΠM(${zeros.slice(1).join(', ') || '0'})`];
  const { choices, answer } = Q.shuffleChoices(r, right, cand.filter(c => c !== right));
  return { html: `Se f = Σm(${ones.join(', ')}) (3 variáveis), qual é o produto de maxtermos?`, choices: choices.map(c => `<span class="mono">${c}</span>`), answer,
    explain: 'Os maxtermos são as linhas que <b>faltam</b> na lista de mintermos (onde f = 0). Não se troca nem se inverte o número da linha.' };
});
Q.register('ld05-term', r => {
  const i = r.int(0, 7), bits = i.toString(2).padStart(3, '0'), names = ['x1', 'x2', 'x3'], isMax = r() < 0.5;
  const right = isMax ? B.sumStr(bits, names) : B.productStr(bits, names);
  const flip = bits.replace(/[01]/g, b => b === '0' ? '1' : '0');
  const cands = isMax ? [B.sumStr(flip, names), '(' + B.productStr(bits, names) + ')', B.sumStr(bits.replace(/^./, c => c === '0' ? '1' : '0'), names)]
    : [B.productStr(flip, names), B.sumStr(bits, names), B.productStr(bits.replace(/.$/, c => c === '0' ? '1' : '0'), names)];
  const { choices, answer } = Q.shuffleChoices(r, right, cands.filter(c => c !== right));
  return { html: `Qual é o ${isMax ? '<b>maxtermo</b> M' : '<b>mintermo</b> m'}<sub>${i}</sub> de f(x<sub>1</sub>, x<sub>2</sub>, x<sub>3</sub>)?`, choices: choices.map(m), answer,
    explain: isMax ? `Linha ${bits}: no maxtermo, bit 0 → variável normal, bit 1 → complementada (vale 0 só nessa linha): ${m(right)}.` : `Linha ${bits}: no mintermo, bit 1 → variável normal, bit 0 → complementada (vale 1 só nessa linha): ${m(right)}.` };
});

// ---------------------------------------------------------------- lição 7
const VQ = [
  ["Num <code>always @(*)</code>, um <code>if</code> sem <code>else</code> atribui a saída só às vezes. O que a síntese gera?", 'um latch (a saída precisa lembrar o valor antigo)', ['um flip-flop disparado por borda', 'um circuito combinacional comum', 'um erro de compilação']],
  ["Qual é a diferença entre <code>assign</code> e <code>always @(*)</code> para lógica combinacional?", 'nenhuma no hardware: são dois jeitos de descrever o mesmo circuito', ['assign gera flip-flops', 'always @(*) é mais rápido no circuito', 'assign só funciona com 1 bit']],
  ["Uma cadeia <code>if … else if … else if</code> com condições que nunca acontecem juntas gera:", 'lógica de prioridade, mais cara que o necessário', ['um decodificador simples', 'latches', 'um laço de software']],
  ["Na instância <code>fulladd st (a, b, c, d, e);</code> do módulo <code>fulladd (Cin, x, y, s, Cout)</code>, qual sinal vai para Cout?", 'e', ['a', 'd', 'c']],
  ["O que faz <code>{a, b}</code> se a tem 3 bits e b tem 2?", 'um vetor de 5 bits com a nos bits mais significativos', ['a soma a + b', 'um vetor de 3 bits', 'o AND de a e b']],
  ["Em <code>output reg f</code>, o <code>reg</code> significa que:", 'f recebe valor dentro de um always (não é necessariamente um registrador)', ['f sempre vira um flip-flop', 'f é uma memória RAM', 'f não pode ser usado em assign']]
];
Q.register('ld07-concept', r => {
  const [q, right, wr] = r.pick(VQ);
  const { choices, answer } = Q.shuffleChoices(r, right, wr);
  return { html: q, choices, answer, explain: 'Verilog descreve hardware: pense no circuito que cada linha produz.' };
});
Q.register('ld07-number', r => {
  const base = r.pick([['b', 2], ['o', 8], ['h', 16], ['d', 10]]), v = r.int(5, 200);
  const bits = Math.max(N.toBase(v, 2).length, r.int(6, 10));
  const lit = `${bits}'${base[0]}${N.toBase(v, base[1]).toLowerCase()}`;
  return { html: `Qual é o valor decimal do literal Verilog <code>${lit}</code>?`, input: { placeholder: 'decimal', check: s => +s === v ? { ok: true } : { ok: false, msg: `Resposta: ${v}.` } },
    solution: String(v), explain: `<code>${bits}'</code> é a largura (${bits} bits), <code>${base[0]}</code> a base (${base[1]}) e o resto o valor: ${N.toBase(v, base[1])}<sub>${base[1]}</sub> = ${v}.` };
});
Q.register('ld07-ops', r => {
  const a = r.int(0, 15), b = r.int(0, 15), op = r.pick(['&', '|', '^']);
  const v = op === '&' ? a & b : op === '|' ? a | b : a ^ b, right = N.toBase(v, 2, 4);
  const cands = [N.toBase(a & b, 2, 4), N.toBase(a | b, 2, 4), N.toBase(a ^ b, 2, 4), N.toBase(~v & 15, 2, 4)];
  const { choices, answer } = Q.shuffleChoices(r, right, cands.filter(c => c !== right));
  return { html: `Com <code>a = 4'b${N.toBase(a, 2, 4)}</code> e <code>b = 4'b${N.toBase(b, 2, 4)}</code>, quanto vale <code>a ${op} b</code>?`, choices: choices.map(c => `<code>4'b${c}</code>`), answer,
    explain: 'Operadores bit a bit agem em cada posição separadamente: & é AND, | é OR, ^ é XOR.' };
});

// ---------------------------------------------------------------- lição 10
Q.register('ld10-mux', r => {
  const d = [r.int(0, 1), r.int(0, 1), r.int(0, 1), r.int(0, 1)], s = r.int(0, 3);
  if (d.every(x => x === d[0])) d[(s + 1) % 4] ^= 1;
  const { choices, answer } = Q.shuffleChoices(r, String(d[s]), [String(1 - d[s])]);
  return { html: `Mux 4-1 com w0..w3 = ${d.join(', ')} e s1s0 = ${s.toString(2).padStart(2, '0')}. Qual é a saída?`, choices, answer, explain: `s1s0 = ${s} escolhe w${s} = ${d[s]}.` };
});
Q.register('ld10-shannon', r => {
  const f = randFn3(r), k = r.int(0, 3), right = LD.muxResidue ? LD.muxResidue(f, k) : (f[2 * k] === f[2 * k + 1] ? String(f[2 * k]) : f[2 * k + 1] ? 'w3' : "w3'");
  const ones = listOf(f, 1);
  const { choices, answer } = Q.shuffleChoices(r, right, ['0', '1', 'w3', "w3'"].filter(x => x !== right));
  return { html: `Implemente f(w1, w2, w3) = Σm(${ones.join(', ')}) com um mux 4-1 (seletores w1 w2). O que vai na entrada de dados <b>w${k}</b> (w1w2 = ${k.toString(2).padStart(2, '0')})?`, choices: choices.map(m), answer,
    explain: `Olhe as linhas ${2 * k} e ${2 * k + 1} (w3 = 0 e w3 = 1): f = ${f[2 * k]} e ${f[2 * k + 1]} → ${m(right)}.` };
});
Q.register('ld10-tree', r => {
  const k = r.int(2, 5), n = 2 ** k, right = String(n - 1);
  const { choices, answer } = Q.shuffleChoices(r, right, [String(n), String(n / 2), String(k), String(2 * k)].filter(x => x !== right).slice(0, 3));
  return { html: `Quantos mux 2-1 são necessários para montar um mux ${n}-1 em árvore?`, choices, answer,
    explain: `Cada mux 2-1 elimina uma candidata; de ${n} entradas sobra 1: ${n} − 1 = ${right} (${[...Array(k).keys()].map(i => n >> (i + 1)).join(' + ')} por camada).` };
});

// ---------------------------------------------------------------- lição 11
Q.register('ld11-dec', r => {
  const n = r.pick([2, 3]), w = r.int(0, 2 ** n - 1), en = r() < 0.8 ? 1 : 0;
  const right = en ? `só y${w} = 1` : 'todas em 0';
  const cands = [`só y${w} = 1`, `só y${(w + 1) % (2 ** n)} = 1`, `só y${(2 ** n - 1) - w} = 1`, 'todas em 0', 'todas em 1'];
  const { choices, answer } = Q.shuffleChoices(r, right, cands.filter(c => c !== right).slice(0, 3));
  return { html: `Decodificador ${n}-para-${2 ** n} com entrada ${w.toString(2).padStart(n, '0')} e En = ${en}. Como ficam as saídas?`, choices, answer,
    explain: en ? `A entrada vale ${w}, então só y${w} acende.` : 'Com En = 0 todas as saídas ficam em 0.' };
});
Q.register('ld11-prio', r => {
  let w; do { w = r.int(0, 15); } while (!w);
  const y = 31 - Math.clz32(w), right = y.toString(2).padStart(2, '0');
  const low = Math.min(...[0, 1, 2, 3].filter(i => (w >> i) & 1));
  const { choices, answer } = Q.shuffleChoices(r, right, ['00', '01', '10', '11'].filter(x => x !== right));
  return { html: `Codificador de prioridade 4-2 (w3 tem a maior prioridade). Com w3w2w1w0 = ${w.toString(2).padStart(4, '0')}, quanto vale y1y0?`, choices: choices.map(c => `<span class="mono">${c}</span>`), answer,
    explain: `A entrada ativa de maior índice é w${y}${low !== y ? ` (w${low} também está ativa, mas perde)` : ''}: y = ${right}. z = 1.` };
});
Q.register('ld11-tree', r => {
  const [n, right, why] = r.pick([[3, '2', 'um para cada metade, escolhida pelo bit mais alto (que vai no enable)'], [4, '5', 'um decodifica os 2 bits altos e habilita um dos outros quatro']]);
  const { choices, answer } = Q.shuffleChoices(r, right, ['4', '8', '3', '6'].filter(x => x !== right).slice(0, 3));
  return { html: `Quantos decodificadores 2-4 são necessários para um decodificador ${n}-para-${2 ** n} em árvore (usando os enables)?`, choices, answer, explain: `${right}: ${why}.` };
});

// ---------------------------------------------------------------- lição 12
Q.register('ld12-seg', r => {
  const seg = r.pick([...'abcdefg']), d = r.int(0, 15), pat = LD.SEG7 ? LD.SEG7[d] : null;
  if (!pat) return Q.gens['ld12-shift'](r);
  const on = pat.includes(seg) ? 'aceso' : 'apagado';
  const { choices, answer } = Q.shuffleChoices(r, on, [on === 'aceso' ? 'apagado' : 'aceso']);
  return { html: `No display de 7 segmentos mostrando <b>${N.toBase(d, 16)}</b>${d === 11 || d === 13 ? ' (minúsculo)' : ''}, o segmento <b>${seg}</b> fica:`, choices, answer,
    explain: `${N.toBase(d, 16)} acende os segmentos ${pat.split('').join(', ')}. (a em cima, depois b, c no sentido horário, d embaixo, e, f à esquerda e g no meio.)` };
});
Q.register('ld12-shift', r => {
  const w = r.int(1, 15), s = r.int(1, 3), ww = (w << 4) | w, right = N.toBase((ww >> s) & 15, 2, 4);
  const cands = [N.toBase((w << s) & 15, 2, 4), N.toBase(w >> s, 2, 4), N.toBase(((w << s) | (w >> (4 - s))) & 15, 2, 4)];
  const { choices, answer } = Q.shuffleChoices(r, right, cands.filter(c => c !== right));
  return { html: `Barrel shifter que <b>rotaciona à direita</b>: W = ${m(N.toBase(w, 2, 4))}, S = ${s}. Qual é a saída?`, choices: choices.map(m), answer,
    explain: `Rotação: os bits que saem pela direita voltam pela esquerda. {W, W} = ${N.toBase(w, 2, 4)}${N.toBase(w, 2, 4)}, desloca ${s} e pega os 4 de baixo: ${right}.` };
});
Q.register('ld12-reduce', r => {
  const v = r.int(1, 254), op = r.pick(['&', '|', '^']), bits = N.toBase(v, 2, 8);
  const ones = bits.split('').filter(b => b === '1').length;
  const res = op === '&' ? (ones === 8 ? 1 : 0) : op === '|' ? (ones ? 1 : 0) : ones % 2;
  const { choices, answer } = Q.shuffleChoices(r, String(res), [String(1 - res)]);
  return { html: `Com <code>x = 8'b${bits}</code>, quanto vale a redução <code>${op}x</code>?`, choices, answer,
    explain: { '&': 'Redução AND: 1 só se todos os bits forem 1.', '|': 'Redução OR: 1 se algum bit for 1.', '^': `Redução XOR: paridade — ${ones} bits em 1, ${ones % 2 ? 'ímpar' : 'par'}.` }[op] };
});
Q.register('ld12-cmp', r => {
  const a = r.int(0, 15), b = r.int(0, 15), res = N.addSub(N.toBase(a, 2, 4), N.toBase(b, 2, 4), 1);
  const signed = r() < 0.5, sa = N.decode(N.toBase(a, 2, 4), 'c2'), sb = N.decode(N.toBase(b, 2, 4), 'c2');
  const lt = signed ? sa < sb : a < b, eq = a === b, right = eq ? 'A = B' : lt ? 'A < B' : 'A > B';
  const { choices, answer } = Q.shuffleChoices(r, right, ['A < B', 'A = B', 'A > B'].filter(x => x !== right));
  return { html: `Comparador por subtração (4 bits${signed ? ', números com sinal' : ', sem sinal'}): A = ${m(N.toBase(a, 2, 4))}, B = ${m(N.toBase(b, 2, 4))}. A − B deu ${m(res.sum)}, com c<sub>4</sub> = ${res.cout}, V = ${res.V}, N = ${res.N}, Z = ${res.Z}. Conclusão?`, choices, answer,
    explain: signed ? `Com sinal: A < B quando N ⊕ V = 1 (aqui ${res.N ^ res.V}); A = B quando Z = 1. (${sa} e ${sb})` : `Sem sinal: A < B quando c<sub>4</sub> = 0 (houve “empréstimo”); A = B quando Z = 1. (${a} e ${b})` };
});
})();
