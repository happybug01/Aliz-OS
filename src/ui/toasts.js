export function mountToasts(container) {
  const stack = document.createElement('div');
  stack.className = 'toast-stack';
  stack.setAttribute('role', 'status');
  stack.setAttribute('aria-live', 'polite');
  container.appendChild(stack);
  const history = [];
  let dnd = false;

  function notify(message, type = 'info', timeout = 4200) {
    const item = { message: String(message), type, at: new Date() };
    history.unshift(item);
    if (history.length > 50) history.length = 50;
    if (listeners.length) for (const fn of listeners) fn(history);
    if (dnd && type !== 'error') return null;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    const icon = type === 'success' ? '✔' : type === 'error' ? '✖' : type === 'save' ? '💾' : 'ℹ';
    el.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg"></span>`;
    el.querySelector('.toast-msg').textContent = message;
    stack.appendChild(el);
    requestAnimationFrame(() => el.classList.add('toast-in'));
    const dismiss = () => {
      el.classList.remove('toast-in');
      el.classList.add('toast-out');
      setTimeout(() => el.remove(), 260);
    };
    const timer = setTimeout(dismiss, timeout);
    el.addEventListener('click', () => {
      clearTimeout(timer);
      dismiss();
    });
    while (stack.children.length > 5) stack.firstChild.remove();
    return el;
  }

  const listeners = [];

  return {
    notify,
    history: () => [...history],
    onChange: (fn) => listeners.push(fn),
    setDnd: (v) => {
      dnd = !!v;
    },
    clearHistory: () => {
      history.length = 0;
      for (const fn of listeners) fn(history);
    }
  };
}
