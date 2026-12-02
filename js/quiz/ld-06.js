/* Geradores de questões da lição 6 (Mapas de Karnaugh). Todas as respostas são calculadas por boolmin.js. */
(function () {
'use strict';
const LD = window.LDAOC, B = LD.bool, Q = LD.quiz;
const hv = B.htmlVars;
const fx = s => `<span class="mono">${hv(s)}</span>`;

// função aleatória de n variáveis, não constante, com mínima "interessante"
function randFn(r, n, { dc = false, minTerms = 2 } = {}) {
  const N = 1 << n;
  for (let t = 0; t < 200; t++) {
    const ones = [], dcs = [];
    for (let m = 0; m < N; m++) { const x = r(); if (dc && x < 0.12) dcs.push(m); else if (x < 0.5) ones.push(m); }
    if (ones.length < 2 || ones.length + dcs.length >= N - 1) continue;
    const s = B.minimizeSOP(n, ones, dcs);
    if (s.terms >= minTerms && s.lits > s.terms) return { ones, dcs, s };
  }
  return { ones: [0, 3, 5, 6].filter(m => m < N), dcs: [], s: B.minimizeSOP(n, [0, 3, 5, 6].filter(m => m < N), []) };
}
const fnStr = (ones, dcs, names) => `f(${names.join(',')}) = Σm(${ones.join(', ')})` + (dcs.length ? ` + d(${dcs.join(', ')})` : '');

// confere uma expressão digitada: equivalente + 2 níveis + custo mínimo
function checker(n, ones, dcs, kind) {
  const names = B.defaultNames(n);
  const min = kind === 'pos' ? B.minimizePOS(n, ones, dcs) : B.minimizeSOP(n, ones, dcs);
  return str => {
    let ast;
    try { ast = B.parseExpr(str); } catch (e) { return { ok: false, msg: 'Não consegui ler a expressão: ' + e.message + '.' }; }
    const extra = [...B.exprVars(ast)].filter(v => !names.includes(v));
    if (extra.length) return { ok: false, msg: `Use só as variáveis ${names.join(', ')} (apareceu ${extra.join(', ')}).` };
    const tt = B.truthTable(ast, names);
    const wrong = [];
    for (let m = 0; m < (1 << n); m++) if (!dcs.includes(m) && tt[m] !== (ones.includes(m) ? 1 : 0)) wrong.push(m);
    if (wrong.length) return { ok: false, msg: `Sua expressão difere de f na(s) linha(s) ${wrong.slice(0, 6).join(', ')}${wrong.length > 6 ? '…' : ''}.` };
    const c = B.twoLevelCost(ast, kind);
    if (!c) return { ok: false, msg: `A função está certa, mas escreva em ${kind === 'pos' ? 'produto de somas, ex.: (x1 + x2\')(x3)' : 'soma de produtos, ex.: x1\'x3 + x2x3'}.` };
    if (c.terms === min.terms && c.lits === min.lits) return { ok: true, msg: `Equivalente e mínima (${c.terms} termo(s), ${c.lits} literal(is)).` };
    return { ok: false, msg: `Equivalente, mas não mínima: ${c.terms} termo(s)/${c.lits} literal(is); dá para fazer com ${min.terms}/${min.lits}.` };
  };
}

// 1) que mintermo fica nesta célula?
Q.register('kmap-cell', r => {
  const n = r.pick([3, 4, 4]);
  const L = B.kmapLayout(n), names = B.defaultNames(n);
  const row = r.int(0, L.rows - 1), col = r.int(0, L.cols - 1);
  const right = L.cell(0, row, col);
  const rb = L.rowCode(row), cb = L.colCode(col);
  const binPos = (row << L.colBits) | col;                // erro: ler a posição como se fosse binária
  const swapped = parseInt(cb + rb, 2);                    // erro: colunas antes das linhas
  const rev = parseInt((rb + cb).split('').reverse().join(''), 2); // erro: x1 como bit menos significativo
  const wrongs = [binPos, swapped, rev, (right + 1) % (1 << n), (right + 2) % (1 << n)].filter(x => x !== right).slice(0, 3);
  const rowVars = names.slice(0, L.rowBits).join(''), colVars = names.slice(L.rowBits).join('');
  const { choices, answer } = Q.shuffleChoices(r, `m${right}`, wrongs.map(w => `m${w}`));
  return {
    html: `Num mapa de ${n} variáveis com linhas ${fx(rowVars)} e colunas ${fx(colVars)} (rótulos em código Gray), qual mintermo fica na <b>linha ${rb}</b>, <b>coluna ${cb}</b>?`,
    choices: choices.map(c => fx(c)), answer,
    explain: `Junte os bits na ordem ${fx(names.join(''))}: ${rb}${cb}<sub>2</sub> = ${right}. Os rótulos já são os valores das variáveis — não conte a posição da coluna.`
  };
});

// 2) leitura de um grupo
Q.register('kmap-read', r => {
  const n = r.pick([3, 4, 4]);
  const names = B.defaultNames(n);
  let cube;
  do { cube = Array.from({ length: n }, () => r.pick(['0', '1', '-', '-'])).join(''); } while (B.literals(cube) === 0 || B.literals(cube) === n);
  const cells = B.cubeMinterms(cube);
  const right = B.productStr(cube, names);
  const flip = cube.split('').map(c => c === '0' ? '1' : c === '1' ? '0' : c).join('');
  const i = cube.indexOf('-');
  const keep = cube.slice(0, i) + r.pick(['0', '1']) + cube.slice(i + 1);
  const j = [...cube].findIndex(c => c !== '-');
  const drop = cube.slice(0, j) + '-' + cube.slice(j + 1);
  const wrongs = [flip, keep, drop].map(c => B.productStr(c, names));
  const { choices, answer } = Q.shuffleChoices(r, right, wrongs);
  return {
    html: `Num mapa de ${n} variáveis, um grupo válido cobre as células ${cells.map(m => 'm' + m).join(', ')}. Que termo-produto esse grupo representa?`,
    choices: choices.map(fx), answer,
    explain: `Em binário (${names.join('')}): ${cells.map(m => B.toBits(m, n)).join(', ')}. Variáveis constantes ficam (1 → normal, 0 → complementada); as que mudam somem: ${fx(right)}.`
  };
});

// 3) escolha a expressão mínima
Q.register('kmap-choose', r => {
  const n = 3, names = B.defaultNames(n);
  const { ones, dcs, s } = randFn(r, n, { minTerms: 2 });
  const right = B.sopStr(s.best, names);
  const wrongs = [];
  // equivalente mas não mínima: soma de mintermos ou primos sobrando
  const extra = s.primes.filter(p => !s.best.includes(p));
  if (extra.length) wrongs.push(B.sopStr(s.best.concat(extra.slice(0, 1)), names));
  wrongs.push(B.sopStr(ones.map(m => B.toBits(m, n)), names));
  // não equivalente: um literal trocado / um termo a menos
  const t0 = s.best[0], k = [...t0].findIndex(c => c !== '-');
  wrongs.push(B.sopStr([t0.slice(0, k) + (t0[k] === '0' ? '1' : '0') + t0.slice(k + 1)].concat(s.best.slice(1)), names));
  if (s.best.length > 1) wrongs.push(B.sopStr(s.best.slice(1), names));
  const chk = checker(n, ones, dcs, 'sop');
  const { choices, answer } = Q.shuffleChoices(r, right, wrongs.filter(w => !chk(w).ok).slice(0, 4));
  return {
    html: `Qual é a soma de produtos <b>mínima</b> de ${fx(fnStr(ones, dcs, names))}? (desenhe o mapa num papel)`,
    choices: choices.map(fx), answer,
    explain: `Implicantes primos: ${s.primes.map(p => fx(B.productStr(p, names))).join(', ')}; essenciais: ${s.essentials.map(p => fx(B.productStr(p, names))).join(', ') || 'nenhum'}. Mínima: ${fx(right)} (${s.terms} termos, ${s.lits} literais).`
  };
});

// 4) digite a SOP mínima (com irrelevantes às vezes)
Q.register('kmap-type', r => {
  const n = r.pick([3, 4]);
  const names = B.defaultNames(n);
  const { ones, dcs, s } = randFn(r, n, { dc: n === 4 && r() < 0.6, minTerms: 2 });
  return {
    html: `Digite a soma de produtos mínima de ${fx(fnStr(ones, dcs, names))}.`,
    input: { placeholder: "ex.: x1'x3 + x2x3", check: checker(n, ones, dcs, 'sop') },
    explain: `Uma resposta mínima: ${fx('f = ' + B.sopStr(s.best, names))}` + (s.covers.length > 1 ? ` (há ${s.covers.length} soluções com o mesmo custo).` : '.')
  };
});

// 5) POS mínima
Q.register('kmap-pos', r => {
  const n = 3, names = B.defaultNames(n);
  let ones, p;
  for (let t = 0; t < 100; t++) {
    ones = []; for (let m = 0; m < 8; m++) if (r() < 0.6) ones.push(m);
    if (ones.length < 3 || ones.length > 6) continue;
    p = B.minimizePOS(n, ones, []);
    if (p.terms >= 2) break;
  }
  return {
    html: `Escreva ${fx(`f(${names.join(',')}) = ΠM(${p.zeros.join(', ')})`)} como <b>produto de somas mínimo</b>.`,
    input: { placeholder: "ex.: (x1 + x2')(x1' + x3)", check: checker(n, ones, [], 'pos') },
    explain: `Agrupe os 0s (células ${p.zeros.join(', ')}) e leia cada grupo com a regra invertida: ${fx('f = ' + B.posStr(p.best, names))}.`
  };
});

LD.quizLd06 = { randFn, checker };
})();
