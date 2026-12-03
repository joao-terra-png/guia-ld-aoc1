/*
 * Service worker: deixa o site funcionando offline (só em http/https — no file:// ele nem é registrado).
 * Estratégia "stale-while-revalidate": responde do cache na hora e atualiza o cache em segundo plano,
 * então uma versão nova aparece a partir da visita seguinte.
 * A lista abaixo é gerada por `node tools/update-sw.cjs` (rode depois de criar/remover arquivos).
 */
const VERSION = 'a0b60ffec0';
const PRECACHE = [
  './',
  './aoc/01-isa.html',
  './aoc/02-memoria.html',
  './aoc/03-formatos.html',
  './aoc/04-programas.html',
  './aoc/05-ula.html',
  './aoc/06-monociclo.html',
  './aoc/07-multiciclo.html',
  './aoc/08-pipeline.html',
  './aoc/09-muldiv.html',
  './aoc/10-ponto-flutuante.html',
  './aoc/11-cache.html',
  './aoc/12-memoria-virtual.html',
  './aoc/index.html',
  './css/base.css',
  './css/sims.css',
  './guias/index.html',
  './guias/wsl.html',
  './icons/icon.svg',
  './index.html',
  './js/core/catalog.js',
  './js/core/quiz.js',
  './js/core/simkit.js',
  './js/core/site.js',
  './js/lib/aoc.js',
  './js/lib/boolmin.js',
  './js/lib/multicycle.js',
  './js/lib/numsys.js',
  './js/lib/rvasm.js',
  './js/lib/seq.js',
  './js/quiz/aoc-07.js',
  './js/quiz/aoc.js',
  './js/quiz/ld-06.js',
  './js/quiz/ld-comb.js',
  './js/quiz/ld-num.js',
  './js/quiz/ld-seq.js',
  './js/sims/adder-sim.js',
  './js/sims/alu-bits-sim.js',
  './js/sims/aoc-basic.js',
  './js/sims/arith-sim.js',
  './js/sims/block-sim.js',
  './js/sims/counter-sim.js',
  './js/sims/datapath-multi.js',
  './js/sims/fsm-s0s10.js',
  './js/sims/fsm-sim.js',
  './js/sims/gate-sim.js',
  './js/sims/kmap-sim.js',
  './js/sims/logic-sim.js',
  './js/sims/mem-sim.js',
  './js/sims/mono-sim.js',
  './js/sims/mux-sim.js',
  './js/sims/num-sim.js',
  './js/sims/path-conv.js',
  './js/sims/pipe-sim.js',
  './js/sims/rv-run.js',
  './js/sims/timing-sim.js',
  './js/sims/verilog-sim.js',
  './js/sims/wave-sim.js',
  './ld/01-bits.html',
  './ld/02-bases.html',
  './ld/03-portas.html',
  './ld/04-algebra.html',
  './ld/05-sintese.html',
  './ld/06-karnaugh.html',
  './ld/07-verilog.html',
  './ld/08-complemento2.html',
  './ld/09-somadores.html',
  './ld/10-mux.html',
  './ld/11-decodificadores.html',
  './ld/12-blocos.html',
  './ld/13-flipflops.html',
  './ld/14-contadores.html',
  './ld/15-verilog-seq.html',
  './ld/16-tempo.html',
  './ld/17-fsm.html',
  './ld/18-minimizacao.html',
  './ld/19-analise.html',
  './ld/20-projeto.html',
  './ld/index.html',
  './manifest.webmanifest'
];
const CACHE = 'ldaoc-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ldaoc-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  }));
});
