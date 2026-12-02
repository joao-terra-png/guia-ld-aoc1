/*
 * Catálogo de lições: alimenta o menu lateral, os índices, a busca e os links
 * "pré-requisito" / "próximo passo". Para adicionar uma lição: crie a página em ld/ ou aoc/
 * e acrescente um item aqui (com ready: true). Veja o README.
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};

const disciplines = {
  ld: { id: 'ld', short: 'LD', title: 'Lógica Digital', code: '1001351',
    blurb: 'De bits e portas lógicas até máquinas de estados: álgebra booleana, Karnaugh, aritmética binária, flip-flops, contadores, análise de tempo e FSM.' },
  aoc: { id: 'aoc', short: 'AOC1', title: 'Arquitetura e Organização de Computadores 1', code: '',
    blurb: 'Da ISA RISC-V à hierarquia de memória: codificação de instruções, ULA, monociclo, multiciclo, pipeline, ponto flutuante, cache e memória virtual.' },
  guias: { id: 'guias', short: 'Guia', title: 'Guias e ferramentas', code: '',
    blurb: 'Como preparar o computador para os labs (WSL, iverilog, RISC-V), entregar as simulações e onde achar o material das disciplinas.' }
};

// prereq/next: ids de lições; links: conexões entre disciplinas, com o motivo
const lessons = [
  // ------------------------------------------------------------------ LD
  { id: 'ld-01', disc: 'ld', n: 1, file: 'ld/01-bits.html', title: 'Hardware digital e bits', en: 'digital hardware', ready: true,
    summary: 'Por que digital, 0 e 1, ASCII, fluxo de projeto e ferramentas CAD.', keywords: 'introdução asic fpga cad ascii analógico' },
  { id: 'ld-02', disc: 'ld', n: 2, file: 'ld/02-bases.html', title: 'Bases numéricas', en: 'number systems', ready: true,
    summary: 'Binário, octal, hexa e decimal; pesos dos bits; conversões.', keywords: 'binário hexadecimal octal conversão divisões sucessivas radix',
    links: [{ to: 'aoc-02', why: 'endereços e bytes são escritos em hexa' }] },
  { id: 'ld-03', disc: 'ld', n: 3, file: 'ld/03-portas.html', title: 'Portas lógicas', en: 'logic gates', ready: true,
    summary: 'AND, OR, NOT, NAND, NOR, XOR, XNOR; portas universais; montar circuitos.', keywords: 'and or not nand nor xor xnor universal circuito',
    links: [{ to: 'aoc-05', why: 'a ULA de 1 bit é feita de portas AND e OR, um somador e um mux' }] },
  { id: 'ld-04', disc: 'ld', n: 4, file: 'ld/04-algebra.html', title: 'Álgebra booleana', en: 'Boolean algebra', ready: true,
    summary: 'Identidades, DeMorgan, dualidade, provas por tabela e por álgebra.', keywords: 'identidades demorgan absorção consenso dualidade simplificação',
    links: [{ to: 'aoc-06', why: 'as equações da unidade de controle são simplificadas com álgebra booleana' }] },
  { id: 'ld-05', disc: 'ld', n: 5, file: 'ld/05-sintese.html', title: 'Tabela-verdade, mintermos e maxtermos', en: 'minterms and maxterms', ready: true,
    summary: 'SOP e POS canônicas, Σm e ΠM, do papel ao circuito.', keywords: 'sop pos canônica soma de produtos produto de somas síntese tabela verdade',
    links: [{ to: 'aoc-06', why: 'cada sinal do decodificador de controle é uma soma de mintermos do opcode' }] },
  { id: 'ld-06', disc: 'ld', n: 6, file: 'ld/06-karnaugh.html', title: 'Mapas de Karnaugh', en: 'Karnaugh maps', ready: true,
    summary: 'Agrupar 1s vizinhos para minimizar; implicantes primos e essenciais; don\'t cares; SOP e POS.',
    keywords: 'karnaugh kmap minimização implicante primo essencial don\'t care gray sop pos quine mccluskey agrupamento',
    links: [{ to: 'aoc-07', why: 'as equações da unidade de controle saem de tabelas como estas' }] },
  { id: 'ld-07', disc: 'ld', n: 7, file: 'ld/07-verilog.html', title: 'Verilog combinacional', en: 'Verilog HDL', ready: true,
    summary: 'module, assign, always @(*), case; latches inesperados e prioridade indesejada.', keywords: 'verilog hdl assign always case latch module' },
  { id: 'ld-08', disc: 'ld', n: 8, file: 'ld/08-complemento2.html', title: 'Números com sinal e complemento de 2', en: "two's complement", ready: true,
    summary: 'Sinal-magnitude, C1, C2, extensão de sinal e overflow.', keywords: 'complemento de 2 c2 c1 sinal magnitude overflow extensão de sinal negativo',
    links: [{ to: 'aoc-05', why: 'a ULA subtrai somando o complemento de 2' }] },
  { id: 'ld-09', disc: 'ld', n: 9, file: 'ld/09-somadores.html', title: 'Somadores', en: 'adders', ready: true,
    summary: 'Meio somador, somador completo, ripple-carry e carry-lookahead.', keywords: 'meio somador half adder full adder somador completo ripple carry lookahead generate propagate',
    links: [{ to: 'aoc-05', why: 'a ULA de 32 bits é um ripple-carry' }] },
  { id: 'ld-10', disc: 'ld', n: 10, file: 'ld/10-mux.html', title: 'Multiplexadores e Shannon', en: 'multiplexers', ready: true,
    summary: 'Mux 2-1, 4-1, árvores de mux e síntese com expansão de Shannon.', keywords: 'mux multiplexador shannon seletor',
    links: [{ to: 'aoc-06', why: 'os 3 muxes do monociclo escolhem o caminho de cada instrução' }] },
  { id: 'ld-11', disc: 'ld', n: 11, file: 'ld/11-decodificadores.html', title: 'Decodificadores e codificadores', en: 'decoders and encoders', ready: true,
    summary: 'Decodificador com enable, árvores, codificador de prioridade.', keywords: 'decodificador decoder codificador encoder prioridade enable' },
  { id: 'ld-12', disc: 'ld', n: 12, file: 'ld/12-blocos.html', title: '7 segmentos, comparadores, deslocadores e ULA', en: 'building blocks', ready: true,
    summary: 'Hexa → 7 segmentos, comparador por subtração, barrel shifter, ULA 74381.', keywords: '7 segmentos display comparador barrel shifter deslocador alu ula 74381' },
  { id: 'ld-13', disc: 'ld', n: 13, file: 'ld/13-flipflops.html', title: 'Latches e flip-flops', en: 'latches and flip-flops', ready: true,
    summary: 'SR, D, mestre-escravo, borda, T, clear/preset, diagramas de tempo.', keywords: 'latch flip-flop sr d t jk mestre escravo borda clock clear preset',
    links: [{ to: 'aoc-06', why: 'PC e banco de registradores são flip-flops com clock' }] },
  { id: 'ld-14', disc: 'ld', n: 14, file: 'ld/14-contadores.html', title: 'Registradores e contadores', en: 'registers and counters', ready: true,
    summary: 'Registrador de deslocamento, contadores assíncrono, síncrono, módulo-N, BCD, anel e Johnson.', keywords: 'registrador shift register contador ripple síncrono módulo bcd anel johnson' },
  { id: 'ld-15', disc: 'ld', n: 15, file: 'ld/15-verilog-seq.html', title: 'Verilog sequencial', en: 'sequential Verilog', ready: true,
    summary: 'posedge, bloqueante × não bloqueante, reset síncrono × assíncrono.', keywords: 'verilog posedge bloqueante não bloqueante reset',
    links: [{ to: 'aoc-07', why: 'o riscvmulti.sv do lab é Verilog sequencial com always @(posedge clk)' }] },
  { id: 'ld-16', disc: 'ld', n: 16, file: 'ld/16-tempo.html', title: 'Análise de tempo', en: 'timing analysis', ready: true,
    summary: 'Setup, hold, clock-to-Q, caminho crítico, Fmax e clock skew.', keywords: 'setup hold fmax caminho crítico skew tcq período',
    links: [{ to: 'aoc-08', why: 'o clock do pipeline é o estágio mais lento' }] },
  { id: 'ld-17', disc: 'ld', n: 17, file: 'ld/17-fsm.html', title: 'Máquinas de estados (Moore e Mealy)', en: 'finite state machines', ready: true,
    summary: 'Diagrama, tabela, atribuição de estados, equações e Verilog.', keywords: 'fsm máquina de estados moore mealy diagrama tabela one-hot atribuição',
    links: [{ to: 'aoc-07', why: 'a unidade de controle do multiciclo é uma FSM de Moore' }] },
  { id: 'ld-18', disc: 'ld', n: 18, file: 'ld/18-minimizacao.html', title: 'Minimização de estados', en: 'state minimization', ready: true,
    summary: 'Estados equivalentes e o método do particionamento.', keywords: 'minimização estados equivalentes particionamento',
    links: [{ to: 'aoc-07', why: 'a unidade de controle do multiciclo também é uma máquina de estados' }] },
  { id: 'ld-19', disc: 'ld', n: 19, file: 'ld/19-analise.html', title: 'Análise de sequenciais e barramentos', en: 'sequential analysis', ready: true,
    summary: 'Do circuito à tabela de estados; buffers tri-state.', keywords: 'análise circuito sequencial barramento tri-state bus',
    links: [{ to: 'aoc-01', why: 'processador e memória conversam por barramentos' }] },
  { id: 'ld-20', disc: 'ld', n: 20, file: 'ld/20-projeto.html', title: 'Projeto completo: semáforo com botão de pedestre', en: 'design example', ready: true,
    summary: 'Controle (FSM) e caminho de dados (temporizador): do enunciado ao Verilog.', keywords: 'projeto fsm semáforo pedestre temporizador controle caminho de dados',
    links: [{ to: 'aoc-07', why: 'controle + caminho de dados é a mesma divisão do processador' }] },
  // ------------------------------------------------------------------ AOC
  { id: 'aoc-01', disc: 'aoc', n: 1, file: 'aoc/01-isa.html', title: 'ISA e modelos de computador', en: 'instruction set architecture', ready: true,
    summary: 'Von Neumann × Harvard, pilha/acumulador/load-store, modos de endereçamento.', keywords: 'isa von neumann harvard acumulador pilha load store endereçamento',
    links: [{ to: 'ld-01', why: 'instruções e dados são só bits guardados na memória' }] },
  { id: 'aoc-02', disc: 'aoc', n: 2, file: 'aoc/02-memoria.html', title: 'Endianness e alinhamento', en: 'endianness and alignment', ready: true,
    summary: 'Little × big-endian, alinhamento, padding, lw/sw/lb/sb.', keywords: 'endianness little endian big endian alinhamento padding byte' },
  { id: 'aoc-03', disc: 'aoc', n: 3, file: 'aoc/03-formatos.html', title: 'RISC-V: registradores e formatos', en: 'instruction formats', ready: true,
    summary: 'x0–x31, nomes ABI, formatos R, I, S, B, U, J e codificação.', keywords: 'risc-v registradores abi formato r i s b u j codificação opcode funct3 funct7 imediato',
    links: [{ to: 'ld-02', why: 'os campos da instrução são lidos em binário e em hexa' }, { to: 'ld-11', why: 'o opcode escolhe o que fazer, como num decodificador' }] },
  { id: 'aoc-04', disc: 'aoc', n: 4, file: 'aoc/04-programas.html', title: 'RISC-V: programas, funções e pilha', en: 'RISC-V assembly', ready: true,
    summary: 'if, laços, jal/ret, convenção de chamada, pilha e ecall.', keywords: 'assembly if laço for while função jal ret pilha stack sp ecall',
    links: [{ to: 'ld-08', why: 'imediatos negativos, slt e blt usam complemento de 2' }] },
  { id: 'aoc-05', disc: 'aoc', n: 5, file: 'aoc/05-ula.html', title: 'Números e a ULA', en: 'ALU', ready: true,
    summary: 'ULA de 1 e 32 bits, Binvert, SLT, sinal Zero.', keywords: 'ula alu binvert bnegate slt set less zero overflow' },
  { id: 'aoc-06', disc: 'aoc', n: 6, file: 'aoc/06-monociclo.html', title: 'Processador monociclo', en: 'single-cycle processor', ready: true,
    summary: 'Caminho de dados, os 3 muxes, unidade de controle e desempenho.', keywords: 'monociclo single cycle datapath caminho de dados controle alusrc resultsrc pcsrc' },
  { id: 'aoc-07', disc: 'aoc', n: 7, file: 'aoc/07-multiciclo.html', title: 'Processador multiciclo', en: 'multicycle processor', ready: true,
    summary: 'O processador do laboratório estado por estado: FETCH_INSTR … STORE, 4/5/6 ciclos.',
    keywords: 'multiciclo multicycle estados fetch_instr wait_instr fetch_regs execute load wait_data store writebacken cpi riscvmulti s0 s10',
    links: [{ to: 'ld-17', why: 'o controle é uma máquina de estados' }, { to: 'ld-06', why: 'equações de controle saem de mapas/tabelas' }] },
  { id: 'aoc-08', disc: 'aoc', n: 8, file: 'aoc/08-pipeline.html', title: 'Pipeline', en: 'pipelining', ready: true,
    summary: '5 estágios, conflitos, encaminhamento e paradas.', keywords: 'pipeline estágios hazard conflito forwarding encaminhamento stall bolha' },
  { id: 'aoc-09', disc: 'aoc', n: 9, file: 'aoc/09-muldiv.html', title: 'Multiplicação e divisão', en: 'multiplication and division', ready: true,
    summary: 'Shift-and-add e divisão com restauração, passo a passo.', keywords: 'multiplicação divisão restauração shift add mul div rem',
    links: [{ to: 'ld-09', why: 'cada passo da multiplicação é uma soma' }, { to: 'ld-14', why: 'produto e divisor andam em registradores de deslocamento' }] },
  { id: 'aoc-10', disc: 'aoc', n: 10, file: 'aoc/10-ponto-flutuante.html', title: 'Ponto flutuante', en: 'floating point', ready: true,
    summary: 'IEEE 754, casos especiais e soma passo a passo.', keywords: 'ponto flutuante ieee 754 float mantissa expoente bias nan infinito desnormalizado',
    links: [{ to: 'ld-02', why: 'a fração é convertida para binário como nas bases numéricas' }, { to: 'ld-08', why: 'o expoente usa bias, não complemento de 2' }] },
  { id: 'aoc-11', disc: 'aoc', n: 11, file: 'aoc/11-cache.html', title: 'Memória cache', en: 'cache memory', ready: true,
    summary: 'Mapeamentos, tag/índice/offset, LRU e taxa de acerto.', keywords: 'cache tag índice offset hit miss lru associativo mapeamento direto',
    links: [{ to: 'ld-11', why: 'o índice escolhe a linha da cache como um decodificador' }, { to: 'ld-12', why: 'a tag é conferida com um comparador' }] },
  { id: 'aoc-12', disc: 'aoc', n: 12, file: 'aoc/12-memoria-virtual.html', title: 'Memória virtual', en: 'virtual memory', ready: true,
    summary: 'Páginas, tabela de páginas, TLB e falta de página.', keywords: 'memória virtual página tabela de páginas tlb page fault mmu',
    links: [{ to: 'aoc-11', why: 'a TLB é uma pequena cache da tabela de páginas' }] },

  // ---------------------------------------------------------------- guias (não são lições de prova)
  { id: 'guia-wsl', disc: 'guias', n: 1, file: 'guias/wsl.html', title: 'WSL passo a passo', en: 'Windows Subsystem for Linux', ready: true,
    summary: 'Linux dentro do Windows para rodar iverilog, montar RISC-V e entregar as simulações sem se perder nas pastas.',
    keywords: 'wsl linux ubuntu terminal bash iverilog gtkwave riscv toolchain gcc qemu vscode git clone commit push classroom simulação setup.sh run.sh codespaces instalar',
    links: [{ to: 'ld-07', why: 'o iverilog simula o Verilog das aulas' }, { to: 'aoc-07', why: 'o exercício do multiciclo roda com iverilog no WSL' }] },
  { id: 'guia-ref', disc: 'guias', n: 2, file: 'guias/index.html', title: 'Repositórios, ferramentas e créditos', en: 'references', ready: true,
    summary: 'Links para os repositórios das disciplinas, o simulador da placa DE0-CV e os créditos deste site.',
    keywords: 'repositório github menotti ld aoc fpga lightriscv classroom50 de0-cv simulador placa créditos referências links slides videoaulas' }
];
// pré-requisito/próximo dentro da mesma disciplina = vizinhos na ordem
for (const disc of Object.keys(disciplines)) {
  const list = lessons.filter(l => l.disc === disc);
  list.forEach((l, i) => { l.prev = list[i - 1] ? list[i - 1].id : null; l.next = list[i + 1] ? list[i + 1].id : null; });
}
const byId = Object.fromEntries(lessons.map(l => [l.id, l]));
// conexões são mostradas nos dois sentidos
for (const l of lessons) for (const k of (l.links || [])) {
  const o = byId[k.to];
  o.backlinks = o.backlinks || [];
  if (!(o.links || []).some(x => x.to === l.id)) o.backlinks.push({ to: l.id, why: k.why });
}

LD.catalog = { disciplines, lessons, byId };
if (typeof module !== 'undefined' && module.exports) module.exports = LD.catalog;
})(typeof window !== 'undefined' ? window : globalThis);
