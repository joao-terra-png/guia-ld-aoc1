/* Geradores de questões das lições sequenciais de LD (13 a 20).
 * Respostas calculadas por seq.js (latches, contadores, tempo, máquinas de estados). */
(function () {
'use strict';
const LD = window.LDAOC, Q = LD.quiz, S = LD.seq;
const m = s => `<span class="mono">${s}</span>`;
const bin = (v, n) => v.toString(2).padStart(n, '0');
// alternativas: a certa + até 3 erradas distintas
const pick4 = (r, right, cands) => Q.shuffleChoices(r, String(right), [...new Set(cands.map(String))].filter(x => x !== String(right)).slice(0, 3));
// variações de uma sequência de bits (para distratores)
const flips = (r, s, k = 6) => { const out = []; for (let i = 0; i < k; i++) { const j = r.int(0, s.length - 1); out.push(s.slice(0, j) + (s[j] === '1' ? '0' : '1') + s.slice(j + 1)); } return out; };
const fromPool = (r, pool) => { const [q, right, wrongs, why] = r.pick(pool); const { choices, answer } = Q.shuffleChoices(r, right, wrongs); return { html: q, choices, answer, explain: why }; };

// ---------------------------------------------------------------- lição 13
Q.register('ld13-sr', r => {
  const q0 = r.int(0, 1), s = r.int(0, 1), rr = r.int(0, 1);
  const right = s && rr ? 'proibido: Q = Q\' = 0' : s ? '1' : rr ? '0' : String(q0);
  const why = s && rr ? 'S = R = 1 força as duas saídas a 0 — não é um estado de memória válido.' : s ? 'S = 1 (set) leva Q a 1.' : rr ? 'R = 1 (reset) leva Q a 0.' : `S = R = 0: o latch <b>mantém</b> o valor anterior, ${q0}.`;
  const { choices, answer } = Q.shuffleChoices(r, right, ['0', '1', 'proibido: Q = Q\' = 0'].filter(x => x !== right));
  return { html: `Latch SR com NOR: Q valia ${q0}. Agora S = ${s} e R = ${rr}. Quanto vale Q?`, choices, answer, explain: why };
});
// mesma forma de onda em latch D, FF D (subida) e mestre-escravo (descida)
Q.register('ld13-dtype', r => {
  const C = [0, 1, 1, 0, 0, 1, 1, 0], n = C.length;
  let D;
  do { D = C.map(() => r.int(0, 1)); } while (new Set(['dlatch', 'dff', 'ms'].map(k => S.simulate(k, C.map((c, i) => ({ C: c, D: D[i] }))).map(o => o.q).join(''))).size < 3);
  const kind = r.pick(['dlatch', 'dff', 'ms']);
  const q = k => S.simulate(k, C.map((c, i) => ({ C: c, D: D[i] }))).map(o => o.q).join('');
  const right = q(kind), names = { dlatch: 'latch D (transparente com C = 1)', dff: 'flip-flop D na borda de subida', ms: 'flip-flop D mestre-escravo (muda na borda de descida)' };
  const { choices, answer } = pick4(r, right, [q('dlatch'), q('dff'), q('ms'), ...flips(r, right)]);
  return { html: `Com Q = 0 no início, um <b>${names[kind]}</b> recebe, instante a instante:<br>${m('C = ' + C.join(''))}<br>${m('D = ' + D.join(''))}<br>Qual é a sequência de Q?`,
    choices: choices.map(m), answer,
    explain: { dlatch: 'Enquanto C = 1, Q segue D; com C = 0, Q congela.', dff: 'Q só muda nos instantes em que C passa de 0 para 1, copiando D daquele instante.', ms: 'O mestre segue D enquanto C = 1; quando C cai, Q recebe o último valor que o mestre guardou.' }[kind] };
});
Q.register('ld13-tff', r => {
  if (r() < 0.5) {
    const f = r.pick([10, 20, 50, 100]), k = r.int(1, 3), right = `${f / 2 ** k} MHz`;
    const { choices, answer } = pick4(r, right, [`${f} MHz`, `${f * 2} MHz`, `${f / 2 ** (k + 1)} MHz`, `${f / 2 ** Math.max(0, k - 1)} MHz`, `${f / (k + 1)} MHz`]);
    return { html: `${k === 1 ? 'Um flip-flop T' : `${k} flip-flops T em cascata (cada saída é o clock do próximo)`}, com T = 1, recebe${k === 1 ? '' : 'm'} um clock de ${f} MHz. Qual a frequência da${k === 1 ? '' : ' última'} saída?`, choices, answer,
      explain: `Com T = 1, Q inverte a cada borda de subida: dá uma volta completa a cada duas bordas, ou seja, divide a frequência por 2. ${k > 1 ? `${k} estágios: ÷ 2<sup>${k}</sup>.` : ''}` };
  }
  const q0 = r.int(0, 1), T = Array.from({ length: 5 }, () => r.int(0, 1)), ones = T.filter(Boolean).length, right = String(q0 ^ (ones & 1));
  const { choices, answer } = Q.shuffleChoices(r, right, [String(1 - +right)]);
  return { html: `Flip-flop T com Q = ${q0}. Nas próximas 5 bordas de subida, T vale ${m(T.join(', '))}. Quanto vale Q depois da última?`, choices, answer,
    explain: `Cada borda com T = 1 inverte Q. Foram ${ones} inversões (${ones % 2 ? 'ímpar: Q troca' : 'par: Q volta ao que era'}), então Q = ${right}.` };
});
const C13 = [
  ['Qual destes elementos é <b>sensível a nível</b> (pode mudar durante todo o tempo em que o clock está em 1)?', 'latch D', ['flip-flop D', 'flip-flop mestre-escravo', 'flip-flop T'], 'O latch é transparente enquanto a habilitação está ativa; flip-flops só mudam na borda.'],
  ['Para que serve a entrada de <b>Clear</b> assíncrona de um flip-flop?', 'zerar Q imediatamente, sem esperar o clock', ['zerar Q na próxima borda de subida', 'inverter Q', 'impedir que o clock chegue ao flip-flop'], 'Assíncrona = independe do clock. Ela age assim que é ativada.'],
  ['Por que contadores e registradores usam <b>flip-flops</b> e não latches?', 'com latch, a saída realimentada passaria por várias mudanças enquanto o clock está em 1', ['latches são mais lentos', 'latches não guardam valor', 'flip-flops gastam menos transistores'], 'O flip-flop limita a mudança a um instante (a borda), quebrando a corrida da realimentação.'],
  ['O que acontece num latch SR com NOR quando S e R voltam <b>juntos</b> de 1 para 0?', 'o estado final é imprevisível', ['Q vai para 1', 'Q vai para 0', 'Q mantém 1 e Q\' mantém 1'], 'As duas portas tentam mudar ao mesmo tempo; quem ganha depende de atrasos minúsculos. Por isso S = R = 1 é evitado.']
];
Q.register('ld13-concept', r => fromPool(r, C13));

// ---------------------------------------------------------------- lição 14
const CK = { up: 'contador crescente', down: 'contador decrescente', ring: 'contador em anel (desloca à direita)', johnson: 'contador Johnson (desloca à direita, entra o inverso do último bit)' };
Q.register('ld14-next', r => {
  const kind = r.pick(['up', 'down', 'ring', 'johnson']), n = r.pick([3, 4]);
  let v = r.int(0, 2 ** n - 1);
  if (kind === 'ring') v = 1 << r.int(0, n - 1);
  if (kind === 'johnson') v = S.counterCycle('johnson', n)[r.int(0, 2 * n - 1)];
  const right = bin(S.counterNext(kind, v, n), n);
  const cands = ['up', 'down', 'ring', 'johnson'].map(k => bin(S.counterNext(k, v, n), n)).concat([bin(((v << 1) | (v >> (n - 1))) & (2 ** n - 1), n), bin(v ^ 1, n)]);
  const { choices, answer } = pick4(r, right, cands);
  return { html: `Um <b>${CK[kind]}</b> de ${n} bits está em ${m(bin(v, n))}. Qual é o próximo valor?`, choices: choices.map(m), answer,
    explain: { up: 'Soma 1.', down: 'Subtrai 1 (de 0 volta para o maior valor).', ring: 'O 1 anda uma posição e o bit que sai volta do outro lado.', johnson: 'Desloca à direita e entra, pela esquerda, o inverso do bit que saiu.' }[kind] + ` ${m(bin(v, n))} → ${m(right)}.` };
});
Q.register('ld14-states', r => {
  const n = r.int(3, 6), kind = r.pick(['ring', 'johnson', 'up']), right = { ring: n, johnson: 2 * n, up: 2 ** n }[kind];
  const { choices, answer } = pick4(r, right, [n, 2 * n, 2 ** n, n + 1, 2 * n - 1, 2 ** n - 1]);
  return { html: `Quantos estados distintos percorre um <b>${{ ring: 'contador em anel', johnson: 'contador Johnson', up: 'contador binário' }[kind]}</b> de ${n} flip-flops?`, choices, answer,
    explain: { ring: `O único 1 passa por cada uma das ${n} posições: ${n} estados.`, johnson: `Os 1s vão entrando (${n} passos) e depois os 0s (${n} passos): ${2 * n} estados.`, up: `Todas as combinações: 2<sup>${n}</sup> = ${right}.` }[kind] };
});
Q.register('ld14-ripple', r => {
  const n = 4;
  let v; do { v = r.int(0, 14); } while ((v & 1) === 0);
  const tr = S.rippleTransitions(v, n, 'up'), mid = tr.slice(1, -1).map(x => bin(x, n));
  if (r() < 0.5 && mid.length) {
    const right = mid[0];
    const { choices, answer } = pick4(r, right, [bin(v + 1, n), bin(v ^ 2, n), bin(v - 1, n), bin(v ^ 3, n), bin(v ^ 15, n)]);
    return { html: `Contador <b>assíncrono</b> (ripple) crescente de 4 bits, indo de ${m(bin(v, n))} para ${m(bin(v + 1, n))}. Qual é o <b>primeiro</b> valor que aparece na saída?`, choices: choices.map(m), answer,
      explain: `Primeiro só Q0 inverte (${m(right)}); a queda de Q0 dispara Q1, e assim por diante: ${tr.map(x => m(bin(x, n))).join(' → ')}.` };
  }
  const right = String(tr.length - 2);
  const { choices, answer } = pick4(r, right, [0, 1, 2, 3, 4].map(String));
  return { html: `Contador <b>assíncrono</b> (ripple) crescente de 4 bits, indo de ${m(bin(v, n))} para ${m(bin(v + 1, n))}. Quantos valores <b>errados</b> aparecem rapidamente na saída antes do valor final?`, choices, answer,
    explain: `Cada flip-flop espera o anterior cair de 1 para 0: ${tr.map(x => m(bin(x, n))).join(' → ')}. Os do meio (${right}) são transitórios.` };
});
Q.register('ld14-mod', r => {
  const N = r.int(5, 14);
  if (r() < 0.5) {
    const right = String(Math.ceil(Math.log2(N)));
    const { choices, answer } = pick4(r, right, [N, Math.ceil(N / 2), Math.ceil(Math.log2(N)) + 1, Math.ceil(Math.log2(N)) - 1]);
    return { html: `Quantos flip-flops, no mínimo, tem um contador <b>módulo ${N}</b> (conta de 0 a ${N - 1})?`, choices, answer,
      explain: `Precisamos de 2<sup>k</sup> ≥ ${N}: k = ${right}.` };
  }
  const right = bin(N, 4);
  const { choices, answer } = pick4(r, right, [bin(N - 1, 4), bin(N + 1, 4), bin(0, 4), bin(15, 4)]);
  return { html: `Um contador módulo ${N} de 4 bits é feito com reset <b>assíncrono</b>: uma porta detecta um valor e zera os flip-flops. Que valor a porta detecta?`, choices: choices.map(m), answer,
    explain: `O contador chega a ${N} (${m(right)}) e é zerado logo em seguida — por isso ${N} aparece por um instante (glitch). Com reset <b>síncrono</b>, detectaríamos ${N - 1}.` };
});
Q.register('ld14-syncT', r => {
  const n = 4, v = r.int(0, 15), t = S.syncTInputs(v, n), right = t.slice().reverse().join('');
  const cands = [bin(v, 4), bin(v ^ 15, 4), bin((v + 1) & 15, 4), bin(((v + 1) ^ v) >> 1, 4), '0001', '1111'];
  const { choices, answer } = pick4(r, right, cands);
  return { html: `Contador <b>síncrono</b> crescente de 4 bits com flip-flops T (En = 1), valor atual ${m(bin(v, 4))}. Quanto vale ${m('T3 T2 T1 T0')}?`, choices: choices.map(m), answer,
    explain: `T<sub>i</sub> = 1 quando todos os bits abaixo de i valem 1 (T0 é sempre 1). Bits que vão inverter: ${m(right)}; e de fato ${m(bin(v, 4))} ⊕ ${m(right)} = ${m(bin((v + 1) & 15, 4))}.` };
});

// ---------------------------------------------------------------- lição 15
// três registradores com = ou <=, em ordem embaralhada: quantas bordas até d chegar a q3?
Q.register('ld15-nb', r => {
  const op = r() < 0.6 ? '=' : '<=';
  const stm = [['q1', 'd'], ['q2', 'q1'], ['q3', 'q2']], order = r() < 0.3 ? stm : r.shuffle(stm.slice());
  const st = { d: 1, q1: 0, q2: 0, q3: 0 };
  let edges = 0;
  while (st.q3 !== 1 && edges < 5) {
    edges++;
    if (op === '=') order.forEach(([a, b]) => { st[a] = st[b]; });
    else { const old = Object.assign({}, st); order.forEach(([a, b]) => { st[a] = old[b]; }); }
  }
  const right = String(edges);
  const code = `always @(posedge clk) begin\n${order.map(([a, b]) => `  ${a} ${op === '<=' ? '&lt;=' : '='} ${b};`).join('\n')}\nend`;
  const { choices, answer } = Q.shuffleChoices(r, right, ['1', '2', '3'].filter(x => x !== right));
  return { html: `Todos os registradores começam em 0 e d passa a valer 1. Depois de quantas bordas de subida q3 vale 1?<pre><code>${code}</code></pre>`, choices, answer,
    explain: op === '<=' ? 'Com <code>&lt;=</code> todas as atribuições usam os valores de <b>antes</b> da borda: é um registrador de deslocamento de 3 estágios, em qualquer ordem.'
      : `Com <code>=</code> cada linha já vê o valor novo das linhas de cima. Nesta ordem, d chega a q3 em ${right} borda${right === '1' ? '' : 's'}. Por isso, em lógica sequencial, use <code>&lt;=</code>.` };
});
Q.register('ld15-load', r => {
  const q = r.int(0, 15), d = r.int(0, 15), L = r.int(0, 1), en = r.int(0, 1);
  const right = bin(L ? d : en ? (q + 1) & 15 : q, 4);
  const code = `always @(posedge clk)\n  if (L)       Q &lt;= D;\n  else if (E)  Q &lt;= Q + 1;`;
  const { choices, answer } = pick4(r, right, [bin(d, 4), bin((q + 1) & 15, 4), bin(q, 4), bin((d + 1) & 15, 4), bin(0, 4)]);
  return { html: `Q = ${m(bin(q, 4))}, D = ${m(bin(d, 4))}, L = ${L}, E = ${en}. Quanto vale Q depois da borda?<pre><code>${code}</code></pre>`, choices: choices.map(m), answer,
    explain: L ? 'L = 1 tem prioridade: carrega D.' : en ? 'L = 0 e E = 1: conta.' : 'L = 0 e E = 0: nenhum caso atribui Q, então ele mantém o valor (num bloco com clock isso é o comportamento desejado de um registrador, não um latch).' };
});
const C15 = [
  ['Qual lista de sensibilidade descreve um flip-flop com reset <b>assíncrono</b> ativo em 0 (Resetn)?', '<code>@(posedge clk, negedge Resetn)</code>', ['<code>@(posedge clk)</code>', '<code>@(*)</code>', '<code>@(posedge clk, posedge Resetn)</code>'], 'Assíncrono: o reset também dispara o bloco. Ativo em 0: a borda que interessa é a de descida.'],
  ['Num reset <b>síncrono</b>, quando Q vai a 0?', 'na próxima borda de clock com reset ativo', ['imediatamente', 'quando o reset é desativado', 'só se D = 0'], 'Síncrono: o reset é só mais uma condição testada dentro do bloco com <code>posedge clk</code>.'],
  ['Em lógica <b>sequencial</b> (bloco com <code>posedge clk</code>), qual atribuição usar?', '<code>&lt;=</code> (não bloqueante)', ['<code>=</code> (bloqueante)', '<code>assign</code>', 'tanto faz'], 'Com <code>&lt;=</code> todos os registradores são atualizados juntos, como no hardware real.'],
  ['Um bloco <code>always @(posedge clk)</code> com <code>if (E) Q &lt;= D;</code> e sem <code>else</code> gera…', 'um registrador com habilitação (enable)', ['um latch indesejado', 'um erro de síntese', 'lógica combinacional'], 'Com clock, “manter o valor” é exatamente o que um registrador faz. O problema do latch é só em <code>always @(*)</code>.']
];
Q.register('ld15-concept', r => fromPool(r, C15));

// ---------------------------------------------------------------- lição 16
Q.register('ld16-fmax', r => {
  const tcq = r.pick([0.5, 1, 1.5, 2]), tl = r.int(3, 12), tsu = r.pick([0.5, 1, 1.5, 2]);
  const T = S.timing({ tcqMin: tcq, tcqMax: tcq, tsu, th: 0, tlMax: tl, tlMin: 1 }).Tmin;
  const f = x => String(Math.round(x * 100) / 100).replace('.', ',') + ' ns';
  const right = f(T);
  const { choices, answer } = pick4(r, right, [f(tl), f(tl + tsu), f(tcq + tl), f(tcq + tl + 2 * tsu), f(tcq + tl - tsu)]);
  return { html: `Entre dois flip-flops há lógica com atraso máximo de ${tl} ns. t<sub>cQ</sub> = ${String(tcq).replace('.', ',')} ns e t<sub>su</sub> = ${String(tsu).replace('.', ',')} ns, sem skew. Qual é o <b>menor período</b> de clock?`, choices, answer,
    explain: `T<sub>min</sub> = t<sub>cQ</sub> + t<sub>lógica</sub> + t<sub>su</sub> = ${right}, ou seja, F<sub>max</sub> ≈ ${Math.round(1000 / T)} MHz.` };
});
Q.register('ld16-hold', r => {
  const p = { tcqMin: r.pick([0.5, 1]), tcqMax: 2, tlMin: r.pick([0, 0.5, 1, 2]), tlMax: 8, tsu: 1, th: r.pick([0.5, 1, 1.5]), skew: r.pick([0, 0, 0.5, 1, 2]) };
  const t = S.timing(p), right = t.holdOk ? 'sim' : 'não';
  const s = x => String(x).replace('.', ',');
  const { choices, answer } = Q.shuffleChoices(r, right, [right === 'sim' ? 'não' : 'sim']);
  return { html: `t<sub>cQ,mín</sub> = ${s(p.tcqMin)} ns, menor atraso da lógica = ${s(p.tlMin)} ns, t<sub>h</sub> = ${s(p.th)} ns${p.skew ? ` e o clock chega ${s(p.skew)} ns mais tarde no flip-flop de destino` : ', sem skew'}. O hold é respeitado?`, choices, answer,
    explain: `O dado novo chega em t<sub>cQ,mín</sub> + t<sub>lógica,mín</sub> = ${s(t.holdArrival)} ns e precisa chegar depois de t<sub>h</sub> + skew = ${s(t.holdNeed)} ns: ${t.holdOk ? 'ok' : 'violação — e aumentar o período não resolve'}.` };
});
const C16 = [
  ['Um circuito viola o <b>tempo de setup</b>. O que resolve?', 'diminuir a frequência do clock', ['aumentar a frequência do clock', 'nada: só refazendo o circuito', 'aumentar o tempo de hold'], 'Setup depende do período: com mais tempo, o dado chega antes da borda.'],
  ['Um circuito viola o <b>tempo de hold</b>. Diminuir a frequência resolve?', 'não: hold não depende do período', ['sim, sempre', 'só se o skew for zero', 'só em FPGAs'], 'O hold compara dois caminhos que partem da <b>mesma</b> borda; o período nem aparece na conta.'],
  ['O clock chega <b>mais tarde</b> no flip-flop de destino (skew positivo). Isso…', 'ajuda o setup e atrapalha o hold', ['ajuda o hold e atrapalha o setup', 'atrapalha os dois', 'não muda nada'], 'O destino captura mais tarde: o dado tem mais tempo (setup), mas o próximo dado também pode chegar antes da captura terminar (hold).'],
  ['O que é o <b>caminho crítico</b>?', 'o caminho de maior atraso entre dois flip-flops', ['o caminho com mais portas NOT', 'o caminho do clock', 'o caminho de menor atraso'], 'É ele que define o período mínimo.']
];
Q.register('ld16-concept', r => fromPool(r, C16));

// ---------------------------------------------------------------- lição 17
const NAMES = 'ABCDEF';
function randMachine(r, k, kind) {
  const states = NAMES.slice(0, k).split(''), next = {}, out = {};
  for (const s of states) {
    next[s] = { 0: r.pick(states), 1: r.pick(states) };
    out[s] = kind === 'mealy' ? { 0: String(r.int(0, 1)), 1: String(r.int(0, 1)) } : String(r.int(0, 1));
  }
  return { kind, inputs: ['w'], outputs: ['z'], states, start: 'A', next, out };
}
function machTable(mm) {
  const mealy = mm.kind === 'mealy';
  let h = `<table class="tt"><thead><tr><th rowspan="2">estado</th><th colspan="2">próximo</th>${mealy ? '<th colspan="2">saída z</th>' : '<th rowspan="2">z</th>'}</tr><tr><th>w = 0</th><th>w = 1</th>${mealy ? '<th>w = 0</th><th>w = 1</th>' : ''}</tr></thead><tbody>`;
  for (const s of mm.states) h += `<tr><td>${s}</td><td>${mm.next[s][0]}</td><td>${mm.next[s][1]}</td>${mealy ? `<td>${mm.out[s][0]}</td><td>${mm.out[s][1]}</td>` : `<td>${mm.out[s]}</td>`}</tr>`;
  return h + '</tbody></table>';
}
Q.register('ld17-run', r => {
  const kind = r.pick(['moore', 'mealy']);
  let mm;
  do { mm = randMachine(r, 3, kind); } while (S.reachable(mm).length < 3);
  const w = Array.from({ length: 5 }, () => String(r.int(0, 1)));
  const res = S.run(mm, w), right = res.rows.map(x => x.out).join('');
  const { choices, answer } = pick4(r, right, flips(r, right, 8));
  return { html: `Máquina de <b>${kind === 'moore' ? 'Moore' : 'Mealy'}</b>, começando em A:${machTable(mm)}Com a entrada w = ${m(w.join(''))} (um bit por ciclo), qual é a sequência de z nesses 5 ciclos?`, choices: choices.map(m), answer,
    explain: `Estados percorridos: ${res.rows.map(x => x.state).join(' → ')} → ${res.final}. ${kind === 'moore' ? 'Em Moore, z de cada ciclo é a saída do estado atual.' : 'Em Mealy, z depende do estado atual <b>e</b> da entrada daquele ciclo.'}` };
});
Q.register('ld17-ff', r => {
  const k = r.int(3, 12), enc = r.pick(['bin', 'onehot']), right = String(S.ffCount(k, enc));
  const { choices, answer } = pick4(r, right, [S.ffCount(k, 'bin'), k, S.ffCount(k, 'bin') + 1, k - 1, 2 ** k > 64 ? k + 2 : 2 ** k]);
  return { html: `Uma máquina tem ${k} estados. Quantos flip-flops ela usa com codificação <b>${enc === 'bin' ? 'binária (a menor possível)' : 'one-hot'}</b>?`, choices, answer,
    explain: enc === 'bin' ? `O menor k com 2<sup>k</sup> ≥ ${k}: ${right}.` : `One-hot usa um flip-flop por estado (só um em 1 de cada vez): ${k}. Gasta mais flip-flops, mas a lógica de próximo estado fica simples.` };
});
const C17 = [
  ['Numa máquina de <b>Moore</b>, a saída depende…', 'só do estado atual', ['do estado atual e das entradas', 'só das entradas', 'do próximo estado'], 'Moore: saída escrita dentro do círculo do estado. Mealy: saída escrita na seta, junto com a entrada.'],
  ['Comparada à de Moore, uma máquina de <b>Mealy</b> equivalente costuma…', 'ter menos estados e responder no mesmo ciclo da entrada', ['ter mais estados', 'ser sempre mais lenta', 'não precisar de flip-flops'], 'A saída Mealy olha a entrada diretamente, então dispensa estados só para “mostrar” o resultado.'],
  ['Qual é a ordem dos passos para projetar uma máquina de estados?', 'diagrama → tabela de estados → atribuição de códigos → equações → circuito', ['equações → diagrama → tabela → circuito', 'tabela → circuito → diagrama', 'atribuição de códigos → diagrama → equações'], 'Primeiro entender o comportamento (diagrama), depois formalizar e só então escolher bits.'],
  ['Para que serve o <b>reset</b> numa máquina de estados?', 'garantir que ela comece num estado conhecido', ['acelerar a máquina', 'trocar Moore por Mealy', 'reduzir o número de estados'], 'Ao ligar, os flip-flops podem ter qualquer valor.']
];
Q.register('ld17-concept', r => fromPool(r, C17));

// ---------------------------------------------------------------- lição 18
Q.register('ld18-count', r => {
  let mm, res;
  do { mm = randMachine(r, 5, 'moore'); res = S.minimize(mm); } while (res.blocks.length === 5 || res.blocks.length === 1 || new Set(mm.states.map(s => mm.out[s])).size < 2);
  const right = String(res.blocks.length);
  const { choices, answer } = pick4(r, right, ['1', '2', '3', '4', '5']);
  return { html: `Minimize por particionamento esta máquina de Moore. Quantos estados sobram?${machTable(mm)}`, choices, answer,
    explain: res.steps.slice(1).map((P, i) => `P<sub>${i + 1}</sub> = ${P.map(b => '(' + b.join('') + ')').join(' ')}`).join('; ') + `. Sobram ${right} blocos.` };
});
const C18 = [
  ['Dois estados são <b>equivalentes</b> quando…', 'produzem a mesma saída para qualquer sequência de entradas', ['têm o mesmo próximo estado para w = 0', 'têm a mesma saída', 'têm o mesmo código binário'], 'Mesma saída hoje não basta: precisa valer para toda sequência futura.'],
  ['No particionamento, o que forma P<sub>1</sub>?', 'os estados agrupados pela saída', ['todos os estados num bloco só', 'os estados agrupados pelo próximo estado', 'cada estado num bloco'], 'Estados com saídas diferentes nunca são equivalentes; o resto se refina depois.'],
  ['Quando o particionamento termina?', 'quando um passo não separa mais nenhum bloco', ['depois de exatamente 3 passos', 'quando sobra um bloco', 'quando todos os blocos têm 2 estados'], 'Se P<sub>k+1</sub> = P<sub>k</sub>, os blocos restantes são as classes de equivalência.']
];
Q.register('ld18-concept', r => fromPool(r, C18));

// ---------------------------------------------------------------- lição 19
const EQ = [
  { eq: ['Y<sub>1</sub> = w', 'Y<sub>2</sub> = y<sub>1</sub>'], f: [e => e.w, e => e.y1] },
  { eq: ['Y<sub>1</sub> = w ⊕ y<sub>1</sub>', 'Y<sub>2</sub> = y<sub>2</sub> ⊕ y<sub>1</sub>w'], f: [e => e.w ^ e.y1, e => e.y2 ^ (e.y1 & e.w)] },
  { eq: ['Y<sub>1</sub> = w·y<sub>2</sub>\'', 'Y<sub>2</sub> = w·(y<sub>1</sub> + y<sub>2</sub>)'], f: [e => e.w & (1 - e.y2), e => e.w & (e.y1 | e.y2)] },
  { eq: ['Y<sub>1</sub> = y<sub>2</sub>\'', 'Y<sub>2</sub> = y<sub>1</sub> ⊕ w'], f: [e => 1 - e.y2, e => e.y1 ^ e.w] }
];
Q.register('ld19-analyze', r => {
  const E = r.pick(EQ), y2 = r.int(0, 1), y1 = r.int(0, 1), w = r.int(0, 1), env = { y1, y2, w };
  const right = `${E.f[1](env) & 1}${E.f[0](env) & 1}`;
  const { choices, answer } = Q.shuffleChoices(r, right, ['00', '01', '10', '11'].filter(x => x !== right));
  return { html: `Um circuito tem dois flip-flops D com estado y<sub>2</sub>y<sub>1</sub> e entrada w. As equações de próximo estado são ${m(E.eq.join(', '))}. Com y<sub>2</sub>y<sub>1</sub> = ${m('' + y2 + y1)} e w = ${w}, qual é o próximo estado Y<sub>2</sub>Y<sub>1</sub>?`,
    choices: choices.map(m), answer, explain: `Substitua y<sub>1</sub> = ${y1}, y<sub>2</sub> = ${y2}, w = ${w} em cada equação: Y<sub>2</sub> = ${right[0]}, Y<sub>1</sub> = ${right[1]}. Com flip-flops D, o próximo estado é a própria entrada D.` };
});
Q.register('ld19-bus', r => {
  const k = r.int(2, 4), d = Array.from({ length: k }, () => r.int(0, 1)), e = Array.from({ length: k }, () => (r() < 0.4 ? 1 : 0));
  const on = e.map((v, i) => v ? i : -1).filter(i => i >= 0), vals = new Set(on.map(i => d[i]));
  const right = on.length === 0 ? 'z (alta impedância)' : vals.size > 1 ? 'x (conflito)' : String(d[on[0]]);
  const { choices, answer } = Q.shuffleChoices(r, right, ['0', '1', 'z (alta impedância)', 'x (conflito)'].filter(x => x !== right));
  return { html: `Um barramento de 1 fio tem ${k} buffers tri-state (<code>bufif1</code>). Dados: ${m(d.join(', '))}; habilitações: ${m(e.join(', '))}. Qual é o valor do barramento?`, choices, answer,
    explain: on.length === 0 ? 'Nenhum buffer habilitado: ninguém dirige o fio, ele fica flutuando (z).' : vals.size > 1 ? 'Dois buffers habilitados com valores diferentes brigam pelo fio: conflito (x). No hardware real, isso pode até danificar o circuito.' : on.length > 1 ? 'Mais de um buffer habilitado, mas com o mesmo valor: não há briga, embora o projeto deva evitar isso.' : `Só o buffer ${on[0]} está habilitado: o barramento recebe o dado dele.` };
});
})();
