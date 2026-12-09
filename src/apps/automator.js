// Aliz-OS v1.23.0 — ⚡ Automatisations : règles « quand → alors », UI d'édition + journal.
import { loadJson, saveJson } from '../core/datastore.js';
import {
  TRIGGER_TYPES, ACTION_TYPES, sanitizeRules, sanitizeRule, describeTrigger, describeAction,
  runActions, nextRuleId, sanitizeLog
} from '../core/automations.js';
import { APPS } from '../core/apps.js';
import { allApps } from '../core/publisher.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-automator fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-title">⚡ Automatisations</span>
      <span class="fx-spacer"></span>
      <button class="fe-btn au-new primary">＋ Nouvelle règle</button>
    </div>
    <div class="au-body">
      <div class="au-rules fx-list"></div>
      <aside class="au-side">
        <div class="au-form" hidden>
          <h3>Nouvelle règle</h3>
          <input class="fx-input au-name" placeholder="Nom de la règle" maxlength="80" />
          <label class="fx-muted">QUAND</label>
          <select class="au-trig-type"></select>
          <div class="au-trig-opts"></div>
          <label class="fx-muted">ALORS (actions)</label>
          <div class="au-actions"></div>
          <button class="fe-btn au-add-action">＋ action</button>
          <div class="fx-toolbar">
            <button class="st-btn primary au-save">💾 Enregistrer</button>
            <button class="st-btn au-cancel">Annuler</button>
          </div>
        </div>
        <div class="au-log-wrap">
          <h3>Journal <button class="fe-btn au-clearlog">🧹</button></h3>
          <div class="au-log fx-list"></div>
        </div>
      </aside>
    </div>
  `;
  body.appendChild(app);

  let rules = sanitizeRules(loadJson(winCtx.vfs, 'automations', []));
  let log = sanitizeLog(loadJson(winCtx.vfs, 'automations-log', []));

  const catalog = allApps(winCtx.vfs, APPS);

  function persist() {
    saveJson(winCtx.vfs, 'automations', rules);
    winCtx.changed();
  }
  function persistLog() {
    saveJson(winCtx.vfs, 'automations-log', log);
    winCtx.changed();
  }

  const rulesEl = app.querySelector('.au-rules');
  const logEl = app.querySelector('.au-log');

  function renderLog() {
    logEl.innerHTML = '';
    if (!log.length) {
      const d = document.createElement('div');
      d.className = 'fx-empty';
      d.textContent = 'Aucune exécution pour l’instant.';
      logEl.appendChild(d);
      return;
    }
    for (const e of log.slice(0, 30)) {
      const row = document.createElement('div');
      row.className = 'fx-item au-log-row';
      const okCount = (e.results || []).filter((r) => r.ok).length;
      row.innerHTML = `<span>${okCount === (e.results || []).length ? '✅' : '⚠️'}</span><span class="fx-grow"></span><span class="fx-muted"></span>`;
      row.querySelector('.fx-grow').textContent = `${e.ruleName} — ${e.eventType}`;
      row.querySelector('.fx-muted').textContent = new Date(e.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      row.title = (e.results || []).map((r) => describeAction(r.action) + (r.ok ? '' : ` (${r.detail || 'erreur'})`)).join('\n');
      logEl.appendChild(row);
    }
  }

  async function testRule(rule) {
    const results = await runActions(rule, winCtx.automationCtx || {});
    log.unshift({ at: new Date().toISOString(), ruleId: rule.id, ruleName: rule.name, eventType: 'manual', results: results.map((r) => ({ action: r.action, ok: r.ok, detail: r.detail })) });
    if (log.length > 100) log.length = 100;
    persistLog();
    renderLog();
    const okN = results.filter((r) => r.ok).length;
    winCtx.notify(`⚡ « ${rule.name} » testée : ${okN}/${results.length} action(s) OK`, okN === results.length ? 'success' : 'info', 6000);
  }

  function renderRules() {
    rulesEl.innerHTML = '';
    if (!rules.length) {
      const d = document.createElement('div');
      d.className = 'fx-empty';
      d.textContent = 'Aucune règle — cliquez « ＋ Nouvelle règle » (ex. : au démarrage → notification de bienvenue).';
      rulesEl.appendChild(d);
      return;
    }
    for (const r of rules) {
      const row = document.createElement('div');
      row.className = 'fx-item au-rule' + (r.enabled ? '' : ' disabled');
      row.innerHTML = `
        <button class="fe-btn au-toggle" title="Activer/désactiver">${r.enabled ? '⚡' : '⏸'}</button>
        <span class="fx-grow"><b class="au-row-name"></b><span class="fx-muted au-desc"></span></span>
        <button class="fe-btn au-test" title="Tester maintenant">▶ Tester</button>
        <button class="fe-btn au-del" title="Supprimer">✕</button>
      `;
      row.querySelector('.au-row-name').textContent = r.name;
      row.querySelector('.au-desc').textContent = `${describeTrigger(r.trigger)}  →  ${r.actions.map(describeAction).join(' · ')}`;
      row.querySelector('.au-toggle').addEventListener('click', () => { r.enabled = !r.enabled; persist(); renderRules(); });
      row.querySelector('.au-test').addEventListener('click', () => testRule(r));
      row.querySelector('.au-del').addEventListener('click', () => {
        if (!window.confirm(`Supprimer la règle « ${r.name} » ?`)) return;
        rules = rules.filter((x) => x.id !== r.id);
        persist();
        renderRules();
      });
      rulesEl.appendChild(row);
    }
  }

  // ---- formulaire ----
  const form = app.querySelector('.au-form');
  const trigType = form.querySelector('.au-trig-type');
  const trigOpts = form.querySelector('.au-trig-opts');
  const actionsEl = form.querySelector('.au-actions');

  for (const t of TRIGGER_TYPES) {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = `${t.icon} ${t.label}`;
    trigType.appendChild(o);
  }

  function renderTrigOpts() {
    trigOpts.innerHTML = '';
    const t = trigType.value;
    if (t === 'app-opened') {
      const sel = document.createElement('select');
      sel.className = 'au-app fx-input';
      for (const a of catalog) {
        const o = document.createElement('option');
        o.value = a.id;
        o.textContent = `${a.icon} ${a.name}`;
        sel.appendChild(o);
      }
      trigOpts.appendChild(sel);
    } else if (['file-created', 'file-modified', 'file-deleted'].includes(t)) {
      const inp = document.createElement('input');
      inp.className = 'fx-input au-path';
      inp.placeholder = '/Documents/ (vide = tous les fichiers)';
      trigOpts.appendChild(inp);
    } else if (t === 'daily') {
      const inp = document.createElement('input');
      inp.type = 'time';
      inp.className = 'au-time';
      inp.value = '08:00';
      trigOpts.appendChild(inp);
    }
  }
  trigType.addEventListener('change', renderTrigOpts);

  function addActionRow(a = null) {
    const row = document.createElement('div');
    row.className = 'au-action-row fx-toolbar';
    const sel = document.createElement('select');
    sel.className = 'au-act-type';
    for (const t of ACTION_TYPES) {
      const o = document.createElement('option');
      o.value = t.id;
      o.textContent = `${t.icon} ${t.label}`;
      sel.appendChild(o);
    }
    if (a) sel.value = a.type;
    const params = document.createElement('span');
    params.className = 'au-act-params fx-toolbar';
    const del = document.createElement('button');
    del.className = 'fe-btn au-act-del';
    del.textContent = '✕';
    del.addEventListener('click', () => row.remove());
    row.appendChild(sel);
    row.appendChild(params);
    row.appendChild(del);
    actionsEl.appendChild(row);
    const renderParams = () => {
      params.innerHTML = '';
      const v = sel.value;
      const mk = (cls, ph, val = '') => {
        const i = document.createElement('input');
        i.className = `fx-input ${cls}`;
        i.placeholder = ph;
        i.value = val;
        params.appendChild(i);
        return i;
      };
      if (v === 'notify') row._text = mk('au-p-text', 'Texte de la notification', a?.text || '');
      else if (v === 'open-app') {
        const s = document.createElement('select');
        s.className = 'au-p-app fx-input';
        for (const ap of catalog) {
          const o = document.createElement('option');
          o.value = ap.id;
          o.textContent = `${ap.icon} ${ap.name}`;
          s.appendChild(o);
        }
        if (a?.appId) s.value = a.appId;
        params.appendChild(s);
        row._app = s;
      } else if (v === 'run-cmd') row._cmd = mk('au-p-cmd', 'commande (ex. ls /)', a?.cmd || '');
      else if (v === 'move-file' || v === 'copy-file') {
        row._from = mk('au-p-from', 'depuis /…', a?.from || '');
        row._to = mk('au-p-to', 'vers /…', a?.to || '');
      }
    };
    sel.addEventListener('change', renderParams);
    renderParams();
  }

  form.querySelector('.au-add-action').addEventListener('click', () => addActionRow());
  app.querySelector('.au-new').addEventListener('click', () => {
    form.hidden = false;
    form.querySelector('.au-name').value = '';
    actionsEl.innerHTML = '';
    addActionRow({ type: 'notify', text: '' });
    renderTrigOpts();
  });
  form.querySelector('.au-cancel').addEventListener('click', () => { form.hidden = true; });
  form.querySelector('.au-save').addEventListener('click', () => {
    const trigger = { type: trigType.value };
    const appSel = trigOpts.querySelector('.au-app');
    if (appSel) trigger.appId = appSel.value;
    const pathInp = trigOpts.querySelector('.au-path');
    if (pathInp && pathInp.value.trim()) trigger.path = pathInp.value.trim().startsWith('/') ? pathInp.value.trim() : '/' + pathInp.value.trim();
    const timeInp = trigOpts.querySelector('.au-time');
    if (timeInp) trigger.time = timeInp.value;
    const actions = [...actionsEl.querySelectorAll('.au-action-row')].map((row) => {
      const type = row.querySelector('.au-act-type').value;
      const a = { type };
      if (row._text) a.text = row._text.value;
      if (row._app) a.appId = row._app.value;
      if (row._cmd) a.cmd = row._cmd.value;
      if (row._from) a.from = row._from.value;
      if (row._to) a.to = row._to.value;
      return a;
    });
    const rule = sanitizeRule({ id: nextRuleId(), name: form.querySelector('.au-name').value, enabled: true, trigger, actions });
    if (!rule) { winCtx.notify('Règle invalide : vérifiez le déclencheur et au moins une action valide.', 'error'); return; }
    rules.push(rule);
    persist();
    renderRules();
    form.hidden = true;
    winCtx.notify(`⚡ Règle « ${rule.name} » créée`, 'success');
  });
  app.querySelector('.au-clearlog').addEventListener('click', () => { log = []; persistLog(); renderLog(); });

  renderTrigOpts();
  renderRules();
  renderLog();
  winCtx.setTitle(`Automatisations (${rules.filter((r) => r.enabled).length}/${rules.length})`);
  return () => {};
}
