import { OS_VERSION } from '../core/seed.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-about';
  app.innerHTML = `
    <div class="about-hero">
      <div class="about-logo">✦</div>
      <div class="about-name">AlizéOS</div>
      <div class="about-version">version ${OS_VERSION}</div>
    </div>
    <p class="about-desc">Un système d'exploitation complet dans votre navigateur : bureau, fenêtres, applications et système de fichiers virtuel.</p>
    <div class="about-save">
      <strong>Sauvegarde portable :</strong> menu Démarrer → 💾 Sauvegarder télécharge un fichier
      <code>.alizeos.json</code>. Sur n'importe quelle autre machine, restaurez-le dans
      Paramètres → Sauvegarde et retrouvez tout votre bureau.
    </div>
    <div class="about-shortcuts">
      <h3>Raccourcis</h3>
      <ul>
        <li><kbd>Ctrl</kbd>+<kbd>S</kbd> enregistrer dans le Bloc-notes</li>
        <li><kbd>Échap</kbd> fermer le menu Démarrer</li>
        <li>Double-clic barre de titre : agrandir / restaurer</li>
      </ul>
    </div>
    <div class="about-actions">
      <button class="st-btn primary about-save">💾 Télécharger la sauvegarde</button>
    </div>
    <p class="about-credits">Conçu avec des modules ES natifs, zéro dépendance — tests : <code>npm test</code>.</p>
  `;
  body.appendChild(app);
  app.querySelector('.about-save').addEventListener('click', () => winCtx.exportSaveNow());
  return () => {};
}
