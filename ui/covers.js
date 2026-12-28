(() => {
  const late = new WeakSet(), wait = i => { if (i.complete || late.has(i) || !/^(http|asset)/.test(i.src)) return; late.add(i); i.dataset.late = ''; };
  const come = i => {
    if (!late.has(i)) return; late.delete(i); delete i.dataset.late;
    if (document.hidden || document.documentElement.classList.contains('calm') || i.closest('.going') || i.parentElement?.querySelector(':scope>.going')) return;
    i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  };
  new MutationObserver(l => { for (const { addedNodes } of l) for (const n of addedNodes) { if (n.nodeType !== 1) continue; if (n.nodeName === 'IMG') n.classList.contains('cov') && wait(n); else if (n.firstElementChild) for (const i of n.querySelectorAll('img.cov')) wait(i); } }).observe(document.documentElement, { childList: true, subtree: true });
  let againT = 0, tries = 0; const again = () => { againT = 0; tries++; document.querySelectorAll('img[data-lost]').forEach(i => { const { src } = i; i.removeAttribute('src'); i.src = src; }); }, soonAgain = ms => { againT ||= setTimeout(again, ms); };
  document.addEventListener('load', e => { const i = e.target; if (i.nodeName !== 'IMG') return; if (i.dataset.lost != null) { delete i.dataset.lost; late.add(i); } come(i); }, true);
  document.addEventListener('error', e => { const i = e.target; if (i.nodeName !== 'IMG') return; if (/^http/.test(i.src)) { i.dataset.lost = ''; soonAgain(15000 * 2 ** Math.min(4, tries)); } come(i); }, true);
  addEventListener('online', () => { clearTimeout(againT); againT = tries = 0; if (document.querySelector('img[data-lost]')) soonAgain(1200); });
})();
