export function mountToasts(container) {
  const stack = document.createElement('div');
  stack.className = 'toast-stack';
  stack.setAttribute('role', 'status');
  stack.setAttribute('aria-live', 'polite');
  container.appendChild(stack);

  function notify(message, type = 'info', timeout = 4200) {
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

  return { notify };
}
