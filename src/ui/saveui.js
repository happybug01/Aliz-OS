import { exportSave, importSave, buildSaveFileName, SaveError } from '../core/save.js';
import { writeAutosave } from './storage.js';
import { tick } from './progress.js';

export function downloadTextFile(filename, text, mime = 'application/json') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// v1.22.0 : téléchargement de données binaires (zip, png, …)
export function downloadBytes(filename, bytes, mime = 'application/octet-stream') {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportCurrentSave(ctx, progress) {
  const p = progress || (ctx.progress && ctx.progress.show('💾 Préparation de la sauvegarde…'));
  try {
    p && p.set(15, 'Lecture de l\'état du système…');
    await tick(320);
    const state = { settings: ctx.settings, fs: ctx.vfs };
    p && p.set(45, 'Sérialisation des fichiers…');
    await tick(420);
    const json = exportSave(state);
    const name = buildSaveFileName();
    p && p.set(72, 'Calcul de l\'empreinte (checksum)…');
    await tick(300);
    p && p.set(92, `Téléchargement de ${name}…`);
    await tick(380);
    downloadTextFile(name, json);
    p && p.set(100, 'Terminé ✔');
    p && p.done();
    ctx.notify(`Sauvegarde téléchargée : ${name}`, 'save');
    return json;
  } catch (err) {
    p && p.fail(err.message);
    throw err;
  }
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Lecture impossible'));
    reader.readAsText(file);
  });
}

export async function importSaveFile(ctx, file, progress) {
  const p = progress || (ctx.progress && ctx.progress.show(`⬆️ Restauration de ${file.name}…`));
  try {
    p && p.set(18, 'Lecture du fichier…');
    const text = await readFileAsText(file);
    await tick(280);
    p && p.set(48, 'Vérification de l\'empreinte et de la version…');
    await tick(360);
    let restored;
    try {
      restored = importSave(text);
    } catch (err) {
      if (err instanceof SaveError) {
        throw new Error(`Sauvegarde rejetée (${err.code}) : ${err.message}`);
      }
      throw err;
    }
    p && p.set(78, 'Écriture dans la sauvegarde automatique…');
    const json = exportSave({ settings: restored.settings, fs: restored.fs });
    writeAutosave(json);
    await tick(300);
    p && p.set(100, 'Rechargement du système…');
    p && p.done();
    return restored;
  } catch (err) {
    p && p.fail(err.message);
    throw err;
  }
}

export function pickSaveFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.alizeos,.alizeos.json,application/json';
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (file) resolve(file);
      else reject(new Error('Aucun fichier sélectionné'));
    };
    input.click();
  });
}
