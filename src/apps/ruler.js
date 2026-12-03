import { rulerTicks } from '../core/ruler.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-ruler fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <button class="fe-btn fx-horiz current">↔ Horizontale</button>
      <button class="fe-btn fx-vert">↕ Verticale</button>
      <span class="fx-spacer"></span>
      <span class="fx-muted">glissez la règle pour la déplacer · molette = zoom (10–100 px)</span>
      <button class="fe-btn fx-zoom-out">−</button>
      <b class="fx-zoom fx-mono">10</b>
      <button class="fe-btn fx-zoom-in">＋</button>
    </div>
    <div class="fx-ruler-stage">
      <div class="fx-ruler fx-ruler-h"></div>
    </div>
  `;
  body.appendChild(app);

  const stage = app.querySelector('.fx-ruler-stage');
  const ruler = app.querySelector('.fx-ruler');
  const zoomEl = app.querySelector('.fx-zoom');
  let horizontal = true;
  let px = 10;

  function render() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    ruler.className = `fx-ruler ${horizontal ? 'fx-ruler-h' : 'fx-ruler-v'}`;
    const ticks = horizontal ? rulerTicks(w, px, px * 10) : rulerTicks(h, px, px * 10);
    ruler.innerHTML = ticks.map((t) => t.major
      ? `<span class="fx-tick major" style="${horizontal ? `left:${t.x}px` : `top:${t.x}px`}">${t.label}</span>`
      : `<i class="fx-tick" style="${horizontal ? `left:${t.x}px` : `top:${t.x}px`}"></i>`).join('');
    zoomEl.textContent = px;
  }

  app.querySelector('.fx-horiz').addEventListener('click', (e) => { horizontal = true; e.target.classList.add('current'); app.querySelector('.fx-vert').classList.remove('current'); render(); });
  app.querySelector('.fx-vert').addEventListener('click', (e) => { horizontal = false; e.target.classList.add('current'); app.querySelector('.fx-horiz').classList.remove('current'); render(); });
  app.querySelector('.fx-zoom-in').addEventListener('click', () => { px = Math.min(100, px + (px < 50 ? 5 : 10)); render(); });
  app.querySelector('.fx-zoom-out').addEventListener('click', () => { px = Math.max(10, px - (px <= 50 ? 5 : 10)); render(); });
  stage.addEventListener('wheel', (e) => { e.preventDefault(); px = Math.min(100, Math.max(10, px + (e.deltaY > 0 ? -5 : 5))); render(); }, { passive: false });

  // glisser-déposer la règle
  let drag = null;
  ruler.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, l: ruler.offsetLeft, t: ruler.offsetTop }; ruler.setPointerCapture(e.pointerId); });
  ruler.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (horizontal) ruler.style.left = `${Math.max(0, Math.min(stage.clientWidth - 40, drag.l + dx))}px`;
    else ruler.style.top = `${Math.max(0, Math.min(stage.clientHeight - 40, drag.t + dy))}px`;
  });
  ruler.addEventListener('pointerup', () => { drag = null; });

  new ResizeObserver(render).observe(stage);
  render();
}
