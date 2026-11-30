import { exportSave, importSave, buildSaveFileName, SaveError } from '../core/save.js';
import { writeAutosave } from './storage.js';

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

export function exportCurrentSave(ctx) {
  const json = exportSave({ settings: ctx.settings, fs: ctx.vfs });
  const name = buildSaveFileName();
  downloadTextFile(name, json);
  ctx.notify(`Sauvegarde téléchargée (${name})`, 'save');
  return json;
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Lecture impossible'));
    reader.readAsText(file);
  });
}

export async function importSaveFile(ctx, file) {
  const text = await readFileAsText(file);
  let restored;
  try {
    restored = importSave(text);
  } catch (err) {
    if (err instanceof SaveError) {
      throw new Error(`Sauvegarde rejetée (${err.code}) : ${err.message}`);
    }
    throw err;
  }
  const json = exportSave({ settings: restored.settings, fs: restored.fs });
  writeAutosave(json);
  return restored;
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
