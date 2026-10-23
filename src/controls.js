(function () {
  'use strict';
  // A held action may have several pointers. Releasing one must not stop the other.
  window.YuControls = { bind({ root, getModel, enabled }) {
    const pointers = new Map();
    function release(pointerId) {
      const entry = pointers.get(pointerId);
      if (!entry) return;
      pointers.delete(pointerId);
      if (![...pointers.values()].some(v => v.action === entry.action)) getModel()?.release(entry.action);
      if (![...pointers.values()].some(v => v.button === entry.button)) entry.button.classList.remove('held');
    }
    function clear() { for (const id of [...pointers.keys()]) release(id); }
    for (const button of root.querySelectorAll('[data-action]')) {
      button.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !enabled()) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, { action: button.dataset.action, button });
        button.classList.add('held');
        getModel().press(button.dataset.action);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, event => release(event.pointerId));
      }
      // Native button activation from keyboard or assistive technology.
      button.addEventListener('click', event => {
        if (event.detail !== 0 || !enabled()) return;
        const current = getModel(), action = button.dataset.action;
        current.press(action);
        window.setTimeout(() => current.release(action), 100);
      });
    }
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
    return { clear };
  } };
})();
