(() => {
  const late = new WeakSet(), wait = i => { if (i.complete || late.has(i) || !/^(http|asset)/.test(i.src)) return; late.add(i); i.dataset.late = ''; };
  const come = i => {
    if (!late.has(i)) return; late.delete(i); delete i.dataset.late;
    if (document.hidden || document.documentElement.classList.contains('calm') || i.closest('.going') || i.parentElement?.querySelector(':scope>.going')) return;
    i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  };
  new MutationObserver(l => { for (const { addedNodes } of l) for (const n of addedNodes) { if (n.nodeType !== 1) continue; if (n.nodeName === 'IMG') n.classList.contains('cov') && wait(n); else if (n.firstElementChild) for (const i of n.querySelectorAll('img.cov')) wait(i); } }).observe(document.documentElement, { childList: true, subtree: true });
  for (const ev of ['load', 'error']) document.addEventListener(ev, e => { if (e.target.nodeName === 'IMG') come(e.target); }, true);
})();
