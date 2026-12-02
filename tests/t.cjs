// Mini-biblioteca de testes (sem dependências).
let pass = 0, fail = 0;
const fails = [];
function section(name) { console.log('\n▶ ' + name); }
function ok(cond, msg) {
  if (cond) { pass++; return true; }
  fail++; fails.push(msg); console.log('  ✗ ' + msg); return false;
}
function eq(a, b, msg) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  return ok(sa === sb, `${msg}\n      obtido:   ${sa}\n      esperado: ${sb}`);
}
function info(msg) { console.log('  • ' + msg); }
function done() {
  console.log(`\n${pass} verificações ok, ${fail} falharam.`);
  if (fail) process.exitCode = 1;
}
// gerador pseudoaleatório reproduzível
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
module.exports = { section, ok, eq, info, done, rng };
