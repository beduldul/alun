(() => {
  const Box = HTMLDialogElement.prototype, { close } = Box, up = [], lid = document.createElement('div'); lid.className = 'lid';
  let backward = false; const native = CSS.supports('overlay', 'auto'), staying = new WeakMap();
  const back = el => { clearTimeout(staying.get(el)); if (staying.delete(el)) el.style.removeProperty('display'); };
  const linger = el => { if (native || still()) return; back(el); const { display } = getComputedStyle(el); if (display === 'none') return; el.style.setProperty('display', display, 'important'); staying.set(el, setTimeout(back, 200, el)); };
  if (document.body) document.body.append(lid);
  const reach = box => [...box.querySelectorAll('a[href],button,input,textarea,select,[tabindex]')].filter(el => !el.disabled && el.tabIndex >= 0 && el.offsetWidth);
  const settle = () => { const top = up.at(-1); lid.classList.toggle('on', !!top); if (top) { lid.classList.toggle('clear', top.matches('.mine')); lid.style.zIndex = 899 + up.length * 2; } };
  const leave = box => { const i = up.findIndex(x => x === box); if (i < 0) return false; up.splice(i, 1); settle(); return true; };
  Box.showModal = function () {
    if (this.open) return; back(this); if (!lid.isConnected) document.body.append(lid);
    document.querySelectorAll(':popover-open:not([popover=manual])').forEach(el => el.hidePopover());
    this.from = document.activeElement; up.push(this); this.style.zIndex = 900 + up.length * 2; this.tabIndex = -1; this.setAttribute('aria-modal', 'true'); settle(); this.show(); if (!this.contains(document.activeElement)) this.focus({ preventScroll: true });
  };
  Box.close = function (...a) { if (this.open) linger(this); const was = leave(this); close.apply(this, a); if (was && (!document.activeElement || document.activeElement === document.body)) this.from?.focus?.({ preventScroll: true }); this.from = null; };
  document.addEventListener('close', e => leave(e.target), true);
  document.addEventListener('beforetoggle', e => { if (!e.target.matches?.('.pop,#finds')) return; e.newState === 'closed' ? linger(e.target) : back(e.target); }, true);
  lid.addEventListener('click', () => up.at(-1)?.click());
  document.addEventListener('focusin', e => { const top = up.at(-1); if (!top || top.contains(e.target) || e.target.closest('[popover]')) return; const all = reach(top); ((backward ? all.at(-1) : all[0]) || top).focus({ preventScroll: true }); });
  addEventListener('keydown', e => {
    const top = up.at(-1); if (!top || e.isComposing) return;
    if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector(':popover-open:not([popover=manual])')) { e.preventDefault(); if (top.dispatchEvent(new Event('cancel', { cancelable: true }))) top.close(); }
    if (e.key !== 'Tab' || document.activeElement?.closest('[popover]')) return;
    backward = e.shiftKey; const all = reach(top), at = all.indexOf(document.activeElement); if (at < 0 || at === (backward ? 0 : all.length - 1)) { e.preventDefault(); ((backward ? all.at(-1) : all[0]) || top).focus({ preventScroll: true }); }
  });
})();
