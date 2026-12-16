// Small UI binding helpers: toast, tabs, press-and-hold, slider sync.

export function createToast(toastEl) {
  let timer = null;
  return (message, duration = 2300) => {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => toastEl.classList.remove('show'), duration);
  };
}

export function bindTabs(navRoot, onTab) {
  const tabs = [...navRoot.querySelectorAll('.tab')];
  const select = (name) => {
    tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === name));
    onTab(name);
  };
  tabs.forEach((tab) => tab.addEventListener('click', () => select(tab.dataset.tab)));
  return select;
}

export function bindPressHold(button, onStart, onEnd) {
  if (!button) return;
  let active = false;
  const start = (event) => {
    if (event.type === 'pointerdown' && event.button !== undefined && event.button !== 0) return;
    if (active) return;
    active = true;
    button.classList.add('compare-active');
    onStart();
  };
  const end = () => {
    if (!active) return;
    active = false;
    button.classList.remove('compare-active');
    onEnd();
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    start(event);
  });
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
  button.addEventListener('pointerleave', end);
  button.addEventListener('blur', end);
  // Keyboard users: hold Space/Enter to compare.
  button.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      start(event);
    }
  });
  button.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') end();
  });
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function syncEditorUI(elements, editor) {
  for (const key of Object.keys(editor.adjustments)) {
    const input = elements[key];
    const output = elements[`${key}Val`];
    if (input) input.value = String(editor.adjustments[key]);
    if (output) output.textContent = String(editor.adjustments[key]);
  }
  if (elements.undoEdit) elements.undoEdit.disabled = !editor.canUndo;
  if (elements.presetRow) {
    elements.presetRow.querySelectorAll('[data-preset]').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.preset === editor.preset);
    });
  }
}

export function bindEditorSliders(elements, editor) {
  const keys = Object.keys(editor.adjustments);
  for (const key of keys) {
    const input = elements[key];
    const output = elements[`${key}Val`];
    if (!input) continue;
    let snapshot = null;
    const takeSnapshot = () => {
      if (!snapshot) snapshot = { ...editor.adjustments };
    };
    input.addEventListener('pointerdown', takeSnapshot);
    input.addEventListener('keydown', takeSnapshot);
    input.addEventListener('focus', takeSnapshot);
    input.addEventListener('input', () => {
      takeSnapshot();
      if (output) output.textContent = input.value;
      editor.replaceAdjustment(key, Number(input.value));
    });
    input.addEventListener('change', () => {
      editor.pushHistory(snapshot);
      snapshot = null;
    });
  }
}
