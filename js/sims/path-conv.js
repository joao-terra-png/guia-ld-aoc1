/*
 * <path-conv distro="Ubuntu"> — converte caminhos entre Windows e WSL (onde está meu arquivo?).
 *   C:\Users\ana\Downloads\lab   ⇄  /mnt/c/Users/ana/Downloads/lab
 *   /home/ana/labs               ⇄  \\wsl.localhost\Ubuntu\home\ana\labs
 */
(function () {
'use strict';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function convert(raw, distro) {
  const s = raw.trim().replace(/^"(.*)"$/, '$1');
  if (!s) return null;
  let m;
  // Windows com letra de unidade → /mnt/x/...
  if ((m = s.match(/^([A-Za-z]):[\\/]*(.*)$/))) {
    const rest = m[2].replace(/\\/g, '/').replace(/\/+$/, '');
    return { from: 'Windows', to: 'Linux (WSL)', out: `/mnt/${m[1].toLowerCase()}${rest ? '/' + rest : ''}`,
      note: 'Funciona, mas pastas em /mnt/c são <b>bem mais lentas</b> no WSL e podem dar problema de permissão e de fim de linha. Para os labs, prefira clonar dentro do Linux (~/labs).' };
  }
  // \\wsl$\Distro\... ou \\wsl.localhost\Distro\... → /...
  if ((m = s.match(/^[\\/]{2}wsl(?:\$|\.localhost)[\\/]+([^\\/]+)(.*)$/i))) {
    const rest = m[2].replace(/\\/g, '/');
    return { from: 'Windows (pasta do Linux)', to: 'Linux (WSL)', out: rest || '/', note: `Esse caminho é da distribuição <b>${esc(m[1])}</b>.` };
  }
  // /mnt/x/... → X:\...
  if ((m = s.match(/^\/mnt\/([a-z])(\/.*)?$/i))) {
    const rest = (m[2] || '').replace(/\//g, '\\');
    return { from: 'Linux (WSL)', to: 'Windows', out: `${m[1].toUpperCase()}:${rest || '\\'}`, note: 'É uma pasta do Windows vista de dentro do Linux.' };
  }
  // ~ ou caminho absoluto do Linux → \\wsl.localhost\Distro\...
  if (s.startsWith('/') || s.startsWith('~')) {
    let p = s;
    if (p.startsWith('~')) p = '/home/SEU-USUARIO' + p.slice(1);
    return { from: 'Linux (WSL)', to: 'Windows (Explorador de Arquivos)', out: `\\\\wsl.localhost\\${distro}${p.replace(/\//g, '\\')}`,
      note: (s.startsWith('~') ? 'O <span class="mono">~</span> é a sua pasta pessoal no Linux: troque SEU-USUARIO pelo nome que você criou na instalação. ' : '') +
        'Atalho: dentro da pasta, no terminal do Ubuntu, digite <span class="mono">explorer.exe .</span> (com o ponto) para abri-la no Windows.' };
  }
  return { error: 'Não reconheci. Exemplos: C:\\Users\\ana\\Downloads, /home/ana/labs, ~/labs, /mnt/c/Users.' };
}
class PathConv extends (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.distro = this.getAttribute('distro') || 'Ubuntu';
    this.innerHTML = `<div class="sim">
      <h3 class="sim-title">Onde está meu arquivo? <small>conversor de caminhos Windows ⇄ WSL</small></h3>
      <label for="pc-in" class="small muted">Cole um caminho do Windows ou do Linux:</label>
      <div class="quiz-input"><input id="pc-in" type="text" spellcheck="false" autocomplete="off" value="C:\\Users\\ana\\Downloads\\lab01"></div>
      <div class="sim-msg" aria-live="polite"></div>
      <p class="hint">Exemplos: <button type="button" class="btn small" data-x="~/labs/riscv-multi">~/labs/riscv-multi</button>
        <button type="button" class="btn small" data-x="/mnt/c/Users/ana/Desktop">/mnt/c/Users/ana/Desktop</button>
        <button type="button" class="btn small" data-x="\\\\wsl.localhost\\Ubuntu\\home\\ana\\labs">\\\\wsl.localhost\\Ubuntu\\home\\ana\\labs</button></p>
    </div>`;
    const inp = this.querySelector('input'), msg = this.querySelector('.sim-msg');
    const run = () => {
      const r = convert(inp.value, this.distro);
      if (!r) { msg.className = 'sim-msg'; msg.textContent = ''; return; }
      if (r.error) { msg.className = 'sim-msg warn'; msg.textContent = r.error; return; }
      msg.className = 'sim-msg ok';
      msg.innerHTML = `<div class="small muted">${r.from} → ${r.to}</div><div class="mono" style="font-size:1.05rem;word-break:break-all">${esc(r.out)}</div><div class="small" style="margin-top:.3rem">${r.note}</div>`;
    };
    inp.addEventListener('input', run);
    this.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.x; run(); }));
    run();
  }
}
if (typeof window !== 'undefined' && window.customElements && !customElements.get('path-conv')) customElements.define('path-conv', PathConv);
if (typeof module !== 'undefined' && module.exports) module.exports = { convert };
})();
