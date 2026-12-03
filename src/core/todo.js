export function sanitizeTodos(input) {
  const items = input && Array.isArray(input.items) ? input.items : [];
  const out = [];
  const seen = new Set();
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const text = String(it.text || '').trim().slice(0, 200);
    const id = String(it.id || '');
    if (!text || !id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, text, done: !!it.done, createdAt: Number.isFinite(it.createdAt) ? it.createdAt : 0 });
  }
  return { items: out.slice(0, 500) };
}

let counter = 0;
export function nextTodoId(now = Date.now()) {
  counter = (counter + 1) % 1296;
  return `t${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
}

export function addTodo(store, text, now = Date.now()) {
  const s = sanitizeTodos(store);
  const todo = { id: nextTodoId(now), text: String(text || '').trim().slice(0, 200), done: false, createdAt: now };
  if (!todo.text) throw new Error('Texte vide');
  s.items.unshift(todo);
  return { store: s, todo };
}

export function toggleTodo(store, id) {
  const s = sanitizeTodos(store);
  const t = s.items.find((i) => i.id === id);
  if (t) t.done = !t.done;
  return s;
}

export function removeTodo(store, id) {
  const s = sanitizeTodos(store);
  s.items = s.items.filter((i) => i.id !== id);
  return s;
}

export function clearDone(store) {
  const s = sanitizeTodos(store);
  s.items = s.items.filter((i) => !i.done);
  return s;
}

export function counts(store) {
  const s = sanitizeTodos(store);
  const done = s.items.filter((i) => i.done).length;
  return { total: s.items.length, done, active: s.items.length - done };
}
