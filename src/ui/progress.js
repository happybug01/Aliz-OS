export function mountProgress(container) {
  const overlay = document.createElement('div');
  overlay.className = 'progress-overlay';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="progress-card">
      <div class="progress-title"></div>
      <div class="progress-bar"><div class="progress-fill"></div></div>
      <div class="progress-label"><span class="progress-pct"></span><span class="progress-detail"></span></div>
    </div>
  `;
  container.appendChild(overlay);
  const titleEl = overlay.querySelector('.progress-title');
  const fill = overlay.querySelector('.progress-fill');
  const pctEl = overlay.querySelector('.progress-pct');
  const detailEl = overlay.querySelector('.progress-detail');
  let current = null;

  function show(title) {
    titleEl.textContent = title;
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add('open'));
    current = {
      set(pct, detail = '') {
        fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
        pctEl.textContent = `${Math.round(pct)} %`;
        detailEl.textContent = detail;
      },
      done() {
        current.set(100);
        setTimeout(() => {
          overlay.classList.remove('open');
          setTimeout(() => {
            overlay.hidden = true;
          }, 250);
        }, 350);
      },
      fail(msg) {
        titleEl.textContent = `✖ ${msg}`;
        fill.style.background = 'var(--danger)';
        setTimeout(() => {
          overlay.classList.remove('open');
          setTimeout(() => {
            overlay.hidden = true;
            fill.style.background = '';
          }, 250);
        }, 900);
      }
    };
    current.set(2);
    return current;
  }

  return { show, isOpen: () => !overlay.hidden };
}

export const tick = (ms) => new Promise((r) => setTimeout(r, ms));
