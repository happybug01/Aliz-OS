import { OS_VERSION } from '../core/seed.js';
import { shortcutList } from '../core/shortcuts.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-about';
  const shortcuts = shortcutList()
    .map((s) => `<li><kbd>${s.combo.replace(/\+/g, '</kbd>+<kbd>')}</kbd> ${s.desc}</li>`)
    .join('');
  app.innerHTML = `
    <div class="about-hero">
      <div class="about-logo">✦</div>
      <div class="about-name">Aliz-OS</div>
      <div class="about-version">version ${OS_VERSION} — système d'exploitation complet, dans le navigateur</div>
    </div>
    <p class="about-desc"><strong>Ce n'est pas une maquette d'interface.</strong> Aliz-OS est un véritable système d'exploitation exécuté par votre navigateur : noyau de gestion de fenêtres, système de fichiers virtuel persistant, registre d'applications, processus applicatifs, verrouillage, bureaux virtuels — et une <strong>sauvegarde d'état complète</strong> exportable dans un seul fichier.</p>
    <div class="about-save">
      <strong>Sauvegarde portable :</strong> menu Démarrer → 💾 Sauvegarder télécharge un fichier
      <code>.alizeos.json</code> (versionné + signé par empreinte). Sur n'importe quelle autre machine,
      Paramètres → Sauvegarde → Restaurer, et tout votre système revient exactement comme laissé.
    </div>
    <div class="about-shortcuts">
      <h3>Raccourcis clavier (mode PC)</h3>
      <ul>${shortcuts}</ul>
    </div>
    <div class="about-actions">
      <button class="st-btn primary about-save">💾 Télécharger la sauvegarde</button>
      <button class="st-btn about-tour">🎬 Revoir la visite guidée</button>
    </div>
    <p class="about-credits">Modules ES natifs, zéro dépendance — tests : <code>npm test</code>.</p>
  `;
  body.appendChild(app);
  app.querySelector('.about-save').addEventListener('click', () => winCtx.exportSaveNow());
  app.querySelector('.about-tour').addEventListener('click', () => { winCtx.replayTour?.(); });
  return () => {};
}
