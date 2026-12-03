import { analyzeText } from '../core/textstats.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-textstats fx-app';
  app.innerHTML = `
    <textarea class="fx-input fx-ta fx-ts-input" rows="8" placeholder="Collez ou tapez un texte…"></textarea>
    <div class="fx-toolbar fx-ts-stats"></div>
    <div class="fx-list fx-ts-top"></div>
  `;
  body.appendChild(app);

  const input = app.querySelector('.fx-ts-input');
  const statsEl = app.querySelector('.fx-ts-stats');
  const topEl = app.querySelector('.fx-ts-top');

  function render() {
    const s = analyzeText(input.value);
    statsEl.innerHTML = '';
    const items = [
      ['Caractères', s.chars],
      ['Sans espaces', s.charsNoSpaces],
      ['Mots', s.words],
      ['Phrases', s.sentences],
      ['Lignes', s.lines],
      ['Paragraphes', s.paragraphs],
      ['Lecture', s.readingTimeLabel]
    ];
    for (const [k, v] of items) {
      const b = document.createElement('span');
      b.className = 'st-chip';
      b.innerHTML = `${k} <b></b>`;
      b.querySelector('b').textContent = v;
      statsEl.appendChild(b);
    }
    topEl.innerHTML = s.topWords.length
      ? '<div class="fx-muted">Mots les plus fréquents :</div>' + s.topWords.map((w) => `<div class="fx-item"><span class="fx-grow fx-mono">${w.word}</span><b>×${w.count}</b></div>`).join('')
      : '';
  }

  input.addEventListener('input', render);
  render();
}
