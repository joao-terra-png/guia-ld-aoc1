# Guia interativo — Lógica Digital e AOC1

### 🌐 Acesse o site: **<https://joao-terra-png.github.io/guia-ld-aoc1/>**

[![Código: MIT](https://img.shields.io/badge/c%C3%B3digo-MIT-blue.svg)](LICENSE) [![Conteúdo: CC BY 4.0](https://img.shields.io/badge/conte%C3%BAdo-CC%20BY%204.0-lightgrey.svg)](LICENSE-CONTEUDO.md)

Funciona no computador e no celular e, depois da primeira visita, também sem internet.

> 🤖 **Este projeto foi feito com inteligência artificial.** O código, os textos, os simuladores, as questões e os testes foram escritos pelo **Claude** (IA da Anthropic), em conversa com um estudante. Detalhes na seção [Feito com IA](#feito-com-ia).

Site de estudo para **Lógica Digital (LD)** e **Arquitetura e Organização de Computadores 1 (AOC1)**, feito para quem está no 1º ou 2º semestre. Cada lição tem:

1. a ideia central ("para que serve?");
2. uma explicação curta com desenhos;
3. um simulador interativo;
4. um exemplo resolvido passo a passo;
5. um "Teste-se" com questões geradas na hora e correção imediata;
6. um quadro "Cuidado" com os erros clássicos de prova.

Também há **guias práticos**, como o [WSL passo a passo](guias/wsl.html) (Linux no Windows para rodar iverilog e RISC-V e entregar as simulações), e uma página com os [repositórios das disciplinas, ferramentas e créditos](guias/index.html).

É só HTML, CSS e JavaScript puros: não tem framework, build nem servidor. O site funciona offline, no celular e pelo teclado, e o tema claro/escuro segue o sistema. O progresso (lições vistas, acertos) fica salvo no próprio navegador (`localStorage`).

## Feito com IA

Este site foi construído com inteligência artificial, e isso não é segredo:

- **Quem escreveu:** praticamente todo o conteúdo do repositório — HTML, CSS, JavaScript, os textos das lições, os simuladores, os geradores de questões, os testes e este README — foi escrito pelo **Claude**, modelo de IA da **Anthropic**, ao longo de conversas.
- **O papel do estudante:** definir o que o site deveria ter, fornecer os resumos das disciplinas como fonte, tomar as decisões (por exemplo, não publicar respostas de atividades avaliadas e creditar todo o material usado) e acompanhar e revisar o resultado.
- **Como foi conferido:** as respostas dos simuladores e das questões são checadas por testes automáticos (veja [Rodar os testes](#rodar-os-testes)), comparando com implementações de referência, com o montador GNU e com aritmética comum. Mesmo assim, **erros podem escapar**: confira com o material da disciplina e, se achar algum, avise.
- **Fonte do conteúdo:** os textos são originais, escritos a partir dos resumos das disciplinas. Slides, listas e imagens do professor **não** fazem parte deste repositório (o `.gitignore` bloqueia `*.pdf` e `*.sv`).
- **Não é material oficial** da UFSCar nem das disciplinas. Em caso de diferença, vale o que foi passado em aula.

Se você é estudante: usar IA para **estudar** é diferente de usar IA para **entregar** atividade. Veja [Uso responsável](#uso-responsável).

## Estado atual

| Etapa | O que tem | Situação |
|---|---|---|
| 1 | Esqueleto, navegação, busca, progresso; lições **LD 6 – Mapas de Karnaugh** e **AOC 7 – Multiciclo** | ✅ pronta |
| — | Guias: **WSL passo a passo** e **repositórios, ferramentas e créditos** | ✅ pronta |
| 2 | **Lógica Digital completa**: as 20 lições, de bits e bases até máquinas de estados e um projeto completo (semáforo com botão de pedestre), com 20 simuladores novos | ✅ pronta |
| 3 | **AOC1 completa**: as 12 lições, de ISA e memória até RISC-V, ULA, monociclo, multiciclo, pipeline, multiplicação e divisão, ponto flutuante, cache e memória virtual, com 13 simuladores novos (inclusive um que roda programas RISC-V passo a passo) | ✅ pronta |
| 4 | **Polimento**: modo prova no monociclo (você preenche os sinais de controle e o site corrige), conexões LD ⇄ AOC em todas as lições, layout conferido no celular (375 px) e no tema claro, atalho "Pular para o conteúdo", botão "Continuar" na página inicial e um teste de integridade do site | ✅ pronta |

## Abrir no seu computador

**Jeito mais simples:** dê dois cliques em `index.html`. Tudo funciona, menos o modo offline, porque o navegador não registra service worker em `file://`.

**Com servidor local (igual ao GitHub Pages, inclusive offline):** abra um terminal nesta pasta e rode

```powershell
node tools/serve.cjs
```

Depois acesse <http://localhost:8000>. (O `python -m http.server` também abre as páginas, mas no Windows ele manda os `.js` com o tipo errado e o modo offline não liga.)

## Rodar os testes

Precisa só do [Node.js](https://nodejs.org) (sem `npm install`):

```powershell
node tests/run.cjs
```

O que é conferido:

- **Minimização (Quine-McCluskey):** comparada com força bruta em centenas de funções de 2 a 5 variáveis, mais os exemplos dos resumos.
- **Modelo do multiciclo:** comparado ciclo a ciclo com o emulador validado do [Simulador DE0-CV](https://github.com/joao-terra-png/simulador-de0-cv) (registradores, memória e total de ciclos) em programas escritos à mão e em 150 programas aleatórios.
- **Montador RISC-V:** codificações conhecidas. Se o `riscv64-unknown-elf-as` estiver instalado (por exemplo no WSL, veja o [guia](guias/wsl.html)), também é comparado com ele.
- **Conversor de caminhos do guia de WSL:** Windows ⇄ Linux nos dois sentidos.
- **Números e somadores** (`numsys.js`): conversões de base, complemento de 2, overflow e flags, somador e carry-lookahead.
- **Sequenciais** (`seq.js`): latches e flip-flops instante a instante, contadores (inclusive os valores transitórios do ripple), setup/hold/F<sub>max</sub> e minimização de máquinas de estados.
- **AOC** (`aoc.js`): endianness e alinhamento de structs; decodificador de instruções conferido com o montador em milhares de instruções; ULA bit a bit contra a conta direta; decodificador e tempos do monociclo; diagrama do pipeline (paradas, encaminhamento, descartes) contra a fórmula de ciclos em centenas de sequências aleatórias; multiplicação (3 algoritmos) e divisão em todos os casos de 4 bits; ponto flutuante de 32 bits contra o `DataView` do próprio JavaScript; cache (direta, associativa, LRU/FIFO, write-back/write-through) e memória virtual com TLB.
- **Cache contra uma implementação de referência:** o simulador de cache é comparado com uma segunda implementação, escrita de outro jeito, em mais de mil sequências aleatórias (direta e associativa, LRU e FIFO, write-back e write-through), contando hits, misses, write-backs e escritas na memória.
- **Integridade do site** (`site.test.cjs`): nenhum link interno ou âncora quebrada; todo gerador citado num `<quiz-box>` existe; toda página carrega o script de cada simulador que usa; nenhum componente definido duas vezes; toda lição do catálogo existe, está pronta e tem pelo menos uma conexão; toda página e simulador estão no cache offline.
- **Geradores de questões:** a alternativa marcada como certa está certa, e as outras estão erradas. Os 62 geradores de LD e os 36 de AOC rodam 250 vezes cada; nas questões digitadas, a própria resposta precisa ser aceita.

Para rodar um arquivo só: `node tests/run.cjs boolmin`.

## Publicar a sua própria cópia no GitHub Pages (de graça)

O site oficial já está no ar (link no topo). Se quiser a sua própria versão, por exemplo para adaptar a outra turma, baixe o código (ou faça um *fork*) e siga os passos abaixo. Não precisa de terminal.

### Opção A — GitHub Desktop (recomendado, facilita as atualizações)

1. Instale o [GitHub Desktop](https://desktop.github.com) e entre com a sua conta.
2. **File → Add local repository…** e escolha a pasta do projeto.
3. Clique em **Publish repository**.
   - Escolha um nome, por exemplo `guia-ld-aoc`.
   - **Desmarque** "Keep this code private": no plano gratuito, o GitHub Pages só funciona com repositório público.
4. No site do GitHub, abra o repositório e vá em **Settings → Pages**.
5. Em **Build and deployment → Source**, escolha **Deploy from a branch**.
6. Em **Branch**, escolha **main** e a pasta **/ (root)**, e clique em **Save**.
7. Espere 1–2 minutos. O endereço aparece no topo da página, algo como `https://SEU-USUARIO.github.io/guia-ld-aoc/`.

**Para atualizar depois:**

1. Rode `node tools/update-sw.cjs`. Isso atualiza a lista do modo offline.
2. No GitHub Desktop, escreva um resumo, clique em **Commit to main** e depois em **Push origin**.

### Opção B — só pelo navegador

1. No github.com, clique em **New repository**, dê um nome e deixe-o **Public**. Não marque nenhuma das opções de README nem de `.gitignore`.
2. Na página do repositório vazio, clique em **uploading an existing file**.
3. Arraste **o conteúdo** desta pasta (`index.html`, `css`, `js`, `ld`, `aoc`, `guias`, `icons`, `manifest.webmanifest`, `sw.js`, `README.md`…). Não arraste a pasta inteira nem nenhum PDF.
4. Clique em **Commit changes**.
5. Siga os passos 4–7 da opção A (Settings → Pages → main / root).

## Como adicionar uma lição

1. **Copie a página modelo.** Duplique uma lição pronta (por exemplo `ld/06-karnaugh.html`) com o nome que já está no catálogo (veja `js/core/catalog.js`, campo `file`).
2. **Ajuste a página:**
   - `<body data-disc="ld" data-lesson="ld-09">`: a disciplina e o `id` do catálogo;
   - o título, a meta description e os `<script>` dos simuladores que a página usa;
   - o conteúdo, seguindo as seções (ideia → explicação → simulador → exemplo → Teste-se → Cuidado). Use `<h2 id="...">` em cada seção: o índice "Nesta lição" do menu lateral é montado a partir deles.
3. **Marque como pronta** no `js/core/catalog.js`, com `ready: true` na entrada da lição. Ali também ficam `keywords` (para a busca) e `links` (conexões com a outra disciplina).
4. **Questões:** crie `js/quiz/<id>.js` registrando geradores com `LDAOC.quiz.register('nome', rng => ({ html, choices, answer, explain }))` e use `<quiz-box gens="nome1,nome2">` na página. Se possível, escreva um teste em `tests/` que confira as respostas.
5. **Atualize o modo offline:** rode `node tools/update-sw.cjs`.
6. **Rode os testes** (`node tests/run.cjs`): o `site.test.cjs` avisa se faltou um script, se um link quebrou ou se a lição ficou sem conexões.

Termos técnicos aparecem sempre em português e inglês:

```html
<dfn class="term">somador completo <span class="en">full adder</span></dfn>
```

Para um exemplo com passos revelados um a um, use `<ol class="steps">`.

## Estrutura

```
index.html            página inicial (as duas disciplinas, guias, progresso)
ld/ aoc/              uma página por lição + index.html de cada disciplina
guias/                wsl.html (WSL passo a passo) e index.html (repositórios, ferramentas, créditos)
css/base.css          tema, layout, quadros, quiz
css/sims.css          estilos dos simuladores
js/core/              catalog.js (lista de lições, busca), site.js (menu, tema, progresso), quiz.js
js/core/simkit.js     peças comuns dos simuladores (bits clicáveis, formas de onda em SVG)
js/lib/               lógica sem interface: boolmin.js (Karnaugh/Quine-McCluskey), numsys.js (bases,
                      complemento de 2, somadores), seq.js (flip-flops, contadores, tempo, FSMs),
                      rvasm.js (montador), multicycle.js (modelo do riscvmulti.sv), aoc.js (memória,
                      decodificador, ULA, monociclo, pipeline, mul/div, ponto flutuante, cache, VM)
js/sims/              Web Components. LD: <num-sim>, <gate-sim>, <logic-sim>, <truth-sim>, <kmap-sim>,
                      <adder-sim>, <mux-sim>, <decoder-sim>, <seg7-sim>, <alu-sim>, <latch-sim>, <nb-sim>,
                      <wave-sim>, <counter-sim>, <timing-sim>, <fsm-sim>, <partition-sim>.
                      AOC: <addr-sim>, <endian-sim>, <struct-sim>, <rv-enc-sim>, <rv-run>,
                      <alu-bits-sim>, <mono-sim>, <datapath-multi>, <fsm-s0s10>, <pipe-sim>, <muldiv-sim>,
                      <float-sim>, <fpadd-sim>, <cache-sim>, <vm-sim>. Guias: <path-conv>
js/quiz/              geradores de questões de cada lição
tests/                testes em Node, sem dependências
tools/                extract-rvasm.cjs (copia o montador do Simulador DE0-CV), update-sw.cjs, serve.cjs
sw.js, manifest.webmanifest   modo offline (PWA)
```

## Material das disciplinas e ferramentas

- **Simulador DE0-CV:** <https://joao-terra-png.github.io/simulador-de0-cv/>, com código em [joao-terra-png/simulador-de0-cv](https://github.com/joao-terra-png/simulador-de0-cv). Testa os labs de FPGA no navegador (LEDs, displays, VGA, RISC-V, formas de onda) sem esperar a síntese.
- **Repositórios das disciplinas** (Prof. Ricardo Menotti, DC-UFSCar, responsável pela parte prática: labs e simulações):

| Repositório | O que tem | Licença |
|---|---|---|
| [menotti/ld](https://github.com/menotti/ld) | Lógica Digital: plano, slides, videoaulas, HDLBits, labs e simulações | MIT |
| [menotti/aoc](https://github.com/menotti/aoc) | AOC1: labs na placa, simulações e instruções de ambiente (WSL/Linux) | Unlicense |
| [menotti/fpga](https://github.com/menotti/fpga) | Minicurso de FPGA: slides, gravações e labs | Unlicense |
| [menotti/lightriscv](https://github.com/menotti/lightriscv) | LightRISCV: RISC-V monociclo/multiciclo em SystemVerilog | sem licença declarada |
| [menotti/classroom50](https://github.com/menotti/classroom50) | Classroom 50: entrega e correção automática pelo GitHub | GPL-3.0 |
| [DC-UFSCar](https://github.com/DC-UFSCar) | Modelos das atividades de simulação (`setup.sh`, `run.sh`, testes) | — |

## Uso responsável

Este site é para **estudar**, não para entregar atividade pronta:

- Ele **não publica as respostas** das atividades avaliadas das disciplinas (simulações da DC-UFSCar, labs). Onde uma lição toca num assunto de atividade, ela traz perguntas que guiam o raciocínio no lugar das linhas de código. Quem for contribuir: mantenha essa regra.
- Os simuladores pedem que você tente antes de ver a solução.
- **Não pegue código pronto** (de colegas, de outros semestres ou de IA). Se alguma ajuda foi usada, entregue só o que você sabe explicar linha por linha: o professor pode pedir que você explique o seu código, altere algo na hora ou refaça na prova, onde não há simulador.

## Créditos

- **Uso de IA:** o site foi escrito com ajuda do **Claude** (Anthropic): textos, simuladores, questões e testes saíram de conversas com a IA, a partir dos resumos das disciplinas. Os commits feitos assim levam a linha `Co-Authored-By: Claude`. Vale aqui o mesmo conselho da seção [Uso responsável](#uso-responsável): IA ajuda a estudar, mas quem responde pelo que entrega é você.
- **Conteúdo** (textos, desenhos, exemplos, exercícios e simuladores): original, escrito a partir dos resumos das disciplinas e conferido com os simuladores. Nenhum slide, lista, imagem ou código de lab dos repositórios acima foi copiado para cá: eles são citados e linkados.
- **Parte prática das disciplinas** (labs, simulações, nomes dos sinais do `riscvmulti.sv`, fluxo das atividades com `setup.sh`/`run.sh`): **Prof. Ricardo Menotti** (DC-UFSCar), nos repositórios públicos listados acima.
- **Montador RISC-V** (`js/lib/rvasm.js`): extraído do [Simulador DE0-CV](https://github.com/joao-terra-png/simulador-de0-cv) (MIT), onde foi validado contra o GNU `as`.
- **Processador multiciclo:** o modelo segue o comportamento do `riscvmulti.sv` do Lab 10, que por sua vez é adaptado do [FemtoRV/From Blinker to RISC-V](https://github.com/BrunoLevy/learn-fpga/tree/master/FemtoRV/TUTORIALS/FROM_BLINKER_TO_RISCV), de **Bruno Levy**. A FSM S0–S10 vem do livro *Digital Design and Computer Architecture, RISC-V Edition*, de **S. Harris e D. Harris**, como apresentada nos slides de AOC1.
- **Guia de WSL:** baseado nas instruções públicas de [menotti/aoc/labs](https://github.com/menotti/aoc/tree/main/labs) e dos modelos da [DC-UFSCar](https://github.com/DC-UFSCar). Veja também o [tutorial de simulação do vLab/DC](https://www.vlab.dc.ufscar.br/tutoriais/Sim/#wsl).
- **Lógica Digital:** a sequência dos tópicos, a notação e a numeração das identidades booleanas seguem os slides dos **Profs. Ricardo Menotti e Luciano de Oliveira Neris**, baseados no livro *Fundamentals of Digital Logic with Verilog Design*, de **S. Brown e Z. Vranesic** (3ª ed.). Os exemplos resolvidos, os circuitos e as máquinas de estados das lições são originais, escolhidos para não coincidir com os labs e as simulações avaliadas.
- **AOC1 (teoria):** a sequência dos tópicos segue os slides do **Prof. Luciano de Oliveira Neris**, baseados em *Digital Design and Computer Architecture, RISC-V Edition*, de **S. Harris e D. Harris** (monociclo, multiciclo, pipeline, tabelas de controle), e em *Computer Organization and Design: The Hardware/Software Interface*, de **D. Patterson e J. Hennessy** (ULA, multiplicação e divisão, ponto flutuante, cache e memória virtual). Os programas, sequências de endereços, atrasos e números dos exemplos são originais e não reproduzem os do livro nem os das atividades avaliadas. A parte prática de AOC1 (labs na placa e simulações) é do **Prof. Ricardo Menotti**.
- **Livro de apoio de LD:** R. Menotti e R. S. Ferreira, *Introdução à Lógica Digital com Verilog*, 2023.

## Licença

- **Código** (JavaScript, CSS, testes, ferramentas e a estrutura das páginas): [MIT](LICENSE).
- **Conteúdo didático** (textos das lições e guias, exemplos, questões e desenhos): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Pode copiar, adaptar e redistribuir, desde que dê o crédito e indique se fez alterações.

Os detalhes, e o que **não** está coberto (material dos professores, livros citados, marcas), estão em [LICENSE-CONTEUDO.md](LICENSE-CONTEUDO.md).

Este é um material de estudo feito por um estudante, com ajuda de IA; não é material oficial da UFSCar nem das disciplinas. Em caso de diferença, vale o que foi passado em aula.
