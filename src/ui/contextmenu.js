export function showContextMenu(x, y, entries) {
  closeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'contextmenu';
  menu.setAttribute('role', 'menu');
  for (const entry of entries) {
    if (entry === '-') {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      menu.appendChild(sep);
      continue;
    }
    const b = document.createElement('button');
    b.className = 'ctx-item';
    b.setAttribute('role', 'menuitem');
    b.innerHTML = `<span class="ctx-icon">${entry.icon || ''}</span><span class="ctx-label"></span>`;
    b.querySelector('.ctx-label').textContent = entry.label;
    b.addEventListener('click', () => {
      closeContextMenu();
      entry.action();
    });
    menu.appendChild(b);
  }
  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 8)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 8)}px`;
  requestAnimationFrame(() => menu.classList.add('open'));
  const onDoc = (ev) => {
    if (!menu.contains(ev.target)) closeContextMenu();
  };
  setTimeout(() => {
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
  }, 0);
  function onEsc(ev) {
    if (ev.key === 'Escape') closeContextMenu();
  }
  menu._cleanup = () => {
    document.removeEventListener('mousedown', onDoc);
    document.removeEventListener('keydown', onEsc);
  };
  return menu;
}

export function closeContextMenu() {
  for (const m of document.querySelectorAll('.contextmenu')) {
    if (m._cleanup) m._cleanup();
    m.remove();
  }
}
