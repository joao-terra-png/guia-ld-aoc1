// Conversor de caminhos Windows ⇄ WSL do guia de WSL.
const t = require('./t.cjs');
const { convert } = require('../js/sims/path-conv.js');
t.section('caminhos');
const cases = [
  ['C:\\Users\\ana\\Downloads\\lab01', '/mnt/c/Users/ana/Downloads/lab01'],
  ['D:/Claude', '/mnt/d/Claude'],
  ['C:\\', '/mnt/c'],
  ['"C:\\a b"', '/mnt/c/a b'],
  ['/mnt/c/Users/ana', 'C:\\Users\\ana'],
  ['/mnt/d', 'D:\\'],
  ['/home/ana/labs', '\\\\wsl.localhost\\Ubuntu\\home\\ana\\labs'],
  ['~/labs/x', '\\\\wsl.localhost\\Ubuntu\\home\\SEU-USUARIO\\labs\\x'],
  ['\\\\wsl.localhost\\Ubuntu\\home\\ana', '/home/ana'],
  ['\\\\wsl$\\Ubuntu-22.04\\home', '/home'],
];
for (const [i, o] of cases) t.eq(convert(i, 'Ubuntu').out, o, i);
t.ok(convert('labs', 'Ubuntu').error, 'caminho relativo é recusado com explicação');
t.done();
