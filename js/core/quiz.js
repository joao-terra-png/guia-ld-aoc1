/*
 * "Teste-se": <quiz-box gens="nome1,nome2" lesson="ld-06"></quiz-box>
 * Cada gerador registrado com LDAOC.quiz.register(nome, rng => pergunta) devolve:
 *   { html, choices: [html...], answer: índice, explain }         (múltipla escolha)
 *   { html, input: {placeholder, check: texto => {ok, msg}}, explain } (resposta digitada)
 * Os acertos vão para o progresso da lição (localStorage).
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};
const gens = {};
function register(name, fn) { gens[name] = fn; }
function rng(seed) {
  let s = (seed >>> 0) || ((Math.random() * 2 ** 32) >>> 0) || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return r;
}
// embaralha alternativas mantendo o índice da certa
function shuffleChoices(r, right, wrongs) {
  const uniq = [right];
  for (const w of wrongs) if (!uniq.includes(w)) uniq.push(w);
  const order = r.shuffle(uniq.map((_, i) => i));
  return { choices: order.map(i => uniq[i]), answer: order.indexOf(0) };
}

class QuizBox extends HTMLElement {
  connectedCallback() {
    if (this._init) return;
    this._init = true;
    this.names = (this.getAttribute('gens') || '').split(',').map(s => s.trim()).filter(Boolean);
    this.lesson = this.getAttribute('lesson') || document.body.dataset.lesson || '';
    this.r = rng();
    this.k = Math.floor(this.r() * Math.max(1, this.names.length));
    this.sessionRight = 0; this.sessionTotal = 0;
    this.innerHTML = `<div class="quiz-head"><span class="quiz-score" aria-live="polite"></span><span class="quiz-kind"></span></div>
      <div class="quiz-q"></div><div class="quiz-a"></div><div class="quiz-fb" hidden aria-live="polite"></div>
      <div class="quiz-ctl"><button class="btn primary quiz-check" type="button">Conferir</button><button class="btn quiz-next" type="button">Nova questão ▸</button></div>`;
    this.q = this.querySelector('.quiz-q'); this.a = this.querySelector('.quiz-a'); this.fb = this.querySelector('.quiz-fb');
    this.querySelector('.quiz-check').addEventListener('click', () => this.check());
    this.querySelector('.quiz-next').addEventListener('click', () => this.next());
    this.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); this.answered ? this.next() : this.check(); } });
    if (document.readyState === 'complete') this.next(); else window.addEventListener('load', () => this.next(), { once: true });
  }
  score() {
    const p = LD.progress ? LD.progress.lesson(this.lesson) : {};
    this.querySelector('.quiz-score').textContent = `Nesta sessão: ${this.sessionRight}/${this.sessionTotal}` + (p.total ? ` · no total: ${p.right || 0}/${p.total}` : '');
  }
  next() {
    if (!this.names.length) return;
    const name = this.names[this.k++ % this.names.length];
    const g = gens[name];
    if (!g) { this.q.textContent = 'Gerador de questões não encontrado: ' + name; return; }
    this.cur = g(this.r);
    this.answered = false;
    this.fb.hidden = true;
    this.querySelector('.quiz-check').disabled = false;
    this.q.innerHTML = this.cur.html;
    if (this.cur.choices) {
      const nm = 'q' + Math.random().toString(36).slice(2);
      this.a.innerHTML = '<div class="quiz-choices" role="radiogroup">' + this.cur.choices.map((c, i) =>
        `<label><input type="radio" name="${nm}" value="${i}"><span>${c}</span></label>`).join('') + '</div>';
    } else if (this.cur.input) {
      this.a.innerHTML = `<div class="quiz-input"><label class="sr-only" for="${this.id || 'qi'}-in">Resposta</label><input type="text" placeholder="${this.cur.input.placeholder || 'sua resposta'}" spellcheck="false" autocomplete="off"></div>`;
    } else this.a.innerHTML = '';
    this.score();
  }
  check() {
    if (this.answered || !this.cur) return;
    let ok = false, msg = '';
    if (this.cur.choices) {
      const sel = this.a.querySelector('input:checked');
      if (!sel) { this.feedback(null, 'Escolha uma alternativa.'); return; }
      ok = +sel.value === this.cur.answer;
      this.a.querySelectorAll('label').forEach((lb, i) => {
        if (i === this.cur.answer) lb.classList.add('right');
        else if (lb.contains(sel)) lb.classList.add('wrong');
        lb.querySelector('input').disabled = true;
      });
    } else if (this.cur.input) {
      const v = this.a.querySelector('input').value.trim();
      if (!v) { this.feedback(null, 'Digite uma resposta.'); return; }
      const res = this.cur.input.check(v);
      ok = res.ok; msg = res.msg || '';
    }
    this.answered = true;
    this.querySelector('.quiz-check').disabled = true;
    this.sessionTotal++; if (ok) this.sessionRight++;
    if (LD.progress && this.lesson) LD.progress.quiz(this.lesson, ok);
    this.feedback(ok, (ok ? '<b>Certo!</b> ' : '<b>Ainda não.</b> ') + msg + (this.cur.explain ? '<div style="margin-top:.4em">' + this.cur.explain + '</div>' : ''));
    this.score();
  }
  feedback(ok, h) {
    this.fb.hidden = false;
    this.fb.className = 'quiz-fb' + (ok === true ? ' ok' : ok === false ? ' no' : '');
    this.fb.innerHTML = h;
  }
}
if (root.customElements && !customElements.get('quiz-box')) customElements.define('quiz-box', QuizBox);
LD.quiz = { register, rng, shuffleChoices, gens };
})(window);
