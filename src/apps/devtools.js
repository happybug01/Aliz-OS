import { b64Encode, b64Decode, urlEncode, urlDecode, jsonFormat, tsToDate, dateToTs, uuid, sha256Hex, diffLines } from '../core/devtools.js';
import { copyText } from '../core/clipboard.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-devtools fx-app';
  app.innerHTML = `
    <div class="fx-tabs">
      <button class="fe-btn fx-tab current" data-t="b64">Base64</button>
      <button class="fe-btn fx-tab" data-t="hash">Hash</button>
      <button class="fe-btn fx-tab" data-t="json">JSON</button>
      <button class="fe-btn fx-tab" data-t="url">URL</button>
      <button class="fe-btn fx-tab" data-t="date">Date</button>
      <button class="fe-btn fx-tab" data-t="uuid">UUID</button>
      <button class="fe-btn fx-tab" data-t="diff">Diff</button>
    </div>
    <div class="fx-panels">
      <section class="fx-panel" data-p="b64">
        <textarea class="fx-input fx-ta" rows="5" placeholder="Texte à encoder"></textarea>
        <div class="fx-toolbar"><button class="fe-btn fx-b64-enc">Encoder ↓</button><button class="fe-btn fx-b64-dec">Décoder ↑</button><button class="fe-btn fx-copy" data-copy="b64">📋 Copier</button></div>
        <textarea class="fx-input fx-ta fx-out" rows="5" placeholder="Résultat" readonly></textarea>
      </section>
      <section class="fx-panel" data-p="hash" hidden>
        <textarea class="fx-input fx-ta" rows="5" placeholder="Texte à hacher"></textarea>
        <div class="fx-toolbar"><button class="fe-btn fx-sha">SHA-256</button><button class="fe-btn fx-copy" data-copy="hash">📋 Copier</button><span class="fx-muted">longueur : <b class="fx-len"></b></span></div>
        <textarea class="fx-input fx-ta fx-out" rows="3" readonly></textarea>
      </section>
      <section class="fx-panel" data-p="json" hidden>
        <textarea class="fx-input fx-ta" rows="6" placeholder='{"a":1}'></textarea>
        <div class="fx-toolbar"><button class="fe-btn fx-j pretty">Jolifier</button><button class="fe-btn fx-j min">Minifier</button><button class="fe-btn fx-j validate">Valider</button><button class="fe-btn fx-copy" data-copy="json">📋 Copier</button></div>
        <textarea class="fx-input fx-ta fx-out" rows="6" readonly></textarea>
      </section>
      <section class="fx-panel" data-p="url" hidden>
        <textarea class="fx-input fx-ta" rows="4" placeholder="https://exemple.com?q=é"></textarea>
        <div class="fx-toolbar"><button class="fe-btn fx-url-enc">Encoder</button><button class="fe-btn fx-url-dec">Décoder</button><button class="fe-btn fx-copy" data-copy="url">📋 Copier</button></div>
        <textarea class="fx-input fx-ta fx-out" rows="4" readonly></textarea>
      </section>
      <section class="fx-panel" data-p="date" hidden>
        <div class="fx-toolbar"><input class="fx-input fx-grow fx-ts-in" placeholder="timestamp ms ou date ISO"><button class="fe-btn fx-date-conv">Convertir</button></div>
        <textarea class="fx-input fx-ta fx-out" rows="3" readonly></textarea>
        <div class="fx-muted">maintenant : <b class="fx-now"></b></div>
      </section>
      <section class="fx-panel" data-p="uuid" hidden>
        <div class="fx-toolbar"><button class="fe-btn fx-uuid-gen">Générer</button><button class="fe-btn fx-copy" data-copy="uuid">📋 Copier</button><span class="fx-spacer"></span><span class="fx-muted">5 derniers :</span></div>
        <div class="fx-uuid-list"></div>
        <input class="fx-input fx-out" readonly>
      </section>
      <section class="fx-panel" data-p="diff" hidden>
        <div class="fx-diff-cols">
          <textarea class="fx-input fx-ta fx-diff-a" rows="7" placeholder="Texte A"></textarea>
          <textarea class="fx-input fx-ta fx-diff-b" rows="7" placeholder="Texte B"></textarea>
        </div>
        <div class="fx-toolbar"><button class="fe-btn fx-diff-go">Comparer</button></div>
        <pre class="fx-diff-out"></pre>
      </section>
    </div>
  `;
  body.appendChild(app);

  const out = (panel) => app.querySelector(`.fx-panel[data-p="${panel}"] .fx-out`);
  const input = (panel) => app.querySelector(`.fx-panel[data-p="${panel}"] textarea:not(.fx-out)`);

  app.querySelectorAll('.fx-tab').forEach((t) => t.addEventListener('click', () => {
    app.querySelectorAll('.fx-tab').forEach((x) => x.classList.toggle('current', x === t));
    app.querySelectorAll('.fx-panel').forEach((p) => { p.hidden = p.dataset.p !== t.dataset.t; });
  }));

  app.querySelector('.fx-b64-enc').addEventListener('click', () => { try { out('b64').value = b64Encode(input('b64').value); } catch (e) { out('b64').value = `Erreur : ${e.message}`; } });
  app.querySelector('.fx-b64-dec').addEventListener('click', () => { try { out('b64').value = b64Decode(input('b64').value); } catch { out('b64').value = 'Erreur : Base64 invalide'; } });
  app.querySelector('.fx-sha').addEventListener('click', async () => {
    const v = input('hash').value;
    app.querySelector('.fx-len').textContent = String(v.length);
    out('hash').value = 'calcul…';
    try { out('hash').value = await sha256Hex(v); } catch (e) { out('hash').value = `Erreur : ${e.message}`; }
  });
  app.querySelector('.fx-j.pretty').addEventListener('click', () => { try { out('json').value = jsonFormat(input('json').value); } catch (e) { out('json').value = `JSON invalide : ${e.message}`; } });
  app.querySelector('.fx-j.min').addEventListener('click', () => { try { out('json').value = JSON.stringify(JSON.parse(input('json').value)); } catch (e) { out('json').value = `JSON invalide : ${e.message}`; } });
  app.querySelector('.fx-j.validate').addEventListener('click', () => { try { JSON.parse(input('json').value); out('json').value = '✅ JSON valide'; } catch (e) { out('json').value = `❌ ${e.message}`; } });
  app.querySelector('.fx-url-enc').addEventListener('click', () => { try { out('url').value = urlEncode(input('url').value); } catch (e) { out('url').value = `Erreur : ${e.message}`; } });
  app.querySelector('.fx-url-dec').addEventListener('click', () => { try { out('url').value = urlDecode(input('url').value); } catch (e) { out('url').value = `Erreur : ${e.message}`; } });
  app.querySelector('.fx-date-conv').addEventListener('click', () => {
    const v = app.querySelector('.fx-ts-in').value.trim();
    try {
      const n = Number(v);
      out('date').value = /^-?\d+$/.test(v)
        ? `timestamp ${n} → ${tsToDate(n)}`
        : `date → ${dateToTs(v)} ms`;
    } catch (e) { out('date').value = `Erreur : ${e.message}`; }
  });
  app.querySelector('.fx-now').textContent = `${Date.now()} ms = ${tsToDate(Date.now())}`;
  const recent = [];
  app.querySelector('.fx-uuid-gen').addEventListener('click', () => {
    const u = uuid();
    recent.unshift(u);
    if (recent.length > 5) recent.pop();
    app.querySelector('.fx-uuid-list').innerHTML = recent.map((x) => `<div class="fx-item">${esc(x)}</div>`).join('');
    app.querySelector('.fx-panel[data-p="uuid"] .fx-out').value = u;
  });
  app.querySelector('.fx-diff-go').addEventListener('click', () => {
    const d = diffLines(app.querySelector('.fx-diff-a').value, app.querySelector('.fx-diff-b').value);
    app.querySelector('.fx-diff-out').innerHTML = d.map((l) => l.type === 'same' ? esc(l.text) : l.type === 'del' ? `<span class="diff-del">- ${esc(l.text)}</span>` : `<span class="diff-add">+ ${esc(l.text)}</span>`).join('\n');
  });
  app.querySelectorAll('.fx-copy').forEach((b) => b.addEventListener('click', () => {
    const v = out(b.dataset.copy).value;
    copyText(winCtx.clipboard, v);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(v).catch(() => {});
    winCtx.notify('Copié dans le presse-papiers', 'success');
  }));
}
