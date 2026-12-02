// Executa todos os tests/*.test.cjs.  Uso: node tests/run.cjs [filtro]
const fs = require('fs'), path = require('path');
const t = require('./t.cjs');
const filter = process.argv[2] || '';
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.cjs') && f.includes(filter)).sort();
for (const f of files) { t.section(f); require(path.join(__dirname, f)); }
t.done();
