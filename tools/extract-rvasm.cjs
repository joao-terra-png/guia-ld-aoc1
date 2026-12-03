// Gera js/lib/rvasm.js a partir do "Simulador VGA RISC-V.html" (montador + máquina
// validados contra o riscv64-unknown-elf-as). O trecho entre os marcadores é cópia
// literal; tests/rvasm.test.cjs confere isso quando o HTML de origem existe.
// Uso: node tools/extract-rvasm.cjs [caminho/do/Simulador VGA RISC-V.html]
const fs = require('fs'), path = require('path');
const DEFAULT = path.join(__dirname, '..', '..', 'FPGA', 'Simulador VGA RISC-V.html');
function extract(html) {
  const lines = html.replace(/\r\n?/g, '\n').split('\n');
  const a = lines.findIndex(l => l.startsWith('// ===================== montador'));
  const b = lines.findIndex(l => l.startsWith('window.__rv='));
  if (a < 0 || b < 0) throw new Error('marcadores não encontrados no HTML');
  return lines.slice(a, b).join('\n');
}
if (require.main === module) {
  const src = process.argv[2] || DEFAULT;
  const block = extract(fs.readFileSync(src, 'utf8'));
  const out = `/*
 * Montador RV32I + máquina do "Simulador VGA RISC-V" (validados byte a byte contra
 * o riscv64-unknown-elf-as). Arquivo GERADO por tools/extract-rvasm.cjs: não edite o
 * trecho entre os marcadores; ele é cópia literal do simulador original.
 * Layout fixo do Lab 10: .text em 0x000, .data em 0x200, memória de 1 KB.
 *
 * Origem: Simulador DE0-CV, https://github.com/joao-terra-png/simulador-de0-cv
 * Este trecho veio de lá e segue a licença daquele projeto:
 *
 * MIT License
 *
 * Copyright (c) 2026 joao-terra-png e colaboradores
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(function (root) {
'use strict';
//@@INICIO@@
${block}
//@@FIM@@
const api = { assemble, hexFile, Machine, REG, ABI, TEXT0, DATA0, MEM };
root.LDAOC = root.LDAOC || {};
root.LDAOC.rvasm = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
`;
  fs.writeFileSync(path.join(__dirname, '..', 'js', 'lib', 'rvasm.js'), out);
  console.log('js/lib/rvasm.js gerado (' + block.split('\n').length + ' linhas copiadas)');
}
module.exports = { extract, DEFAULT };
