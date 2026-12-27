const KEYS = (() => {
  const mac = HERE === 'This Mac', app = !!window.__TAURI__, NAMES = { arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', space: 'Space', ' ': 'Space', comma: ',', period: '.', slash: '/', semicolon: ';', quote: '’', minus: '-', equal: '=', backslash: '\\', backquote: '`', bracketleft: '[', bracketright: ']', mediaplaypause: 'Play key' }, MODS = mac ? { ctrl: '⌃', alt: '⌥', shift: '⇧', super: '⌘' } : { super: 'Win', ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift' };
  const ROWS = [
    ['toggle', 'Play or pause', 'space', ''], ['next', 'Next song', 'shift+arrowright', ''], ['prev', 'Previous song', 'shift+arrowleft', ''], ['ahead', 'Forward 5 seconds', 'arrowright', ''], ['behind', 'Back 5 seconds', 'arrowleft', ''], ['heart', 'Like this song', 'h', ''], ['louder', 'Louder', '', ''], ['softer', 'Quieter', '', ''], ['mute', 'Mute', 'm', ''], ['shuffle', 'Shuffle', 's', ''], ['repeat', 'Repeat', 'r', ''],
    ['launcher', 'Quick search', mac ? 'super+k' : 'ctrl+k', mac ? 'alt+Space' : 'alt+shift+Space'], ['focus-search', 'Search', '/', null], ['sing', 'Lyrics', 'l', null], ['stage', 'Full view', 'f', null], ['panel', 'Queue', 'q', null], ['rest', 'Rest view', 'z', null], ['mode', 'Day, night or automatic', 'n', null], ['moment', 'Save this moment', 'b', ''], ['loop', 'Loop a part of the song', 'o', null], ['sounds', 'Sea sounds', 'w', ''],
    ...(app ? [['mini', 'Mini player', '', ''], ['words', 'Desktop lyrics', '', ''], ['raise', 'Show Alun', null, '']] : []),
  ];
  const FIXED = new Set(['toggle', 'launcher']), ALWAYS = [[mac ? '⌘ ,' : 'Ctrl ,', 'Settings'], ['F11', 'Full screen'], [mac ? '⌘ click' : 'Ctrl click', 'Select songs'], [mac ? '⌘ A' : 'Ctrl A', 'Select the whole list'], ['Delete', 'Remove selected songs'], ['Esc', 'Close or go back']];
  const TAKEN = new Set(['escape', 'tab', 'enter', 'backspace', 'delete', 'space', 'arrowup', 'arrowdown', 'f11', ...'kfacvxzqwhm,'.split('').flatMap(k => [`super+${k}`, `ctrl+${k}`])]);
  let mine = store.get('keys', {}), failed = new Set(), hearing = null;
  const at = (id, where) => { const r = ROWS.find(x => x[0] === id); return !r ? '' : mine[id]?.[where] ?? (where === 'app' ? r[2] : r[3]) ?? ''; };
  const face = combo => { const l = combo.split('+'), key = combo.endsWith('++') ? '+' : l.at(-1), low = key.toLowerCase().replace(/^key|^digit/, ''); return [...Object.keys(MODS).filter(m => l.slice(0, -1).includes(m)).map(m => MODS[m]), NAMES[low] || (low.length > 1 ? low[0].toUpperCase() + low.slice(1) : low.toUpperCase())].join(mac ? ' ' : ' + '); };
  const spoken = (e, wide) => {
    const code = /^(Key|Digit)(.)$/.exec(e.code)?.[2].toLowerCase(), raw = e.key === ' ' ? 'space' : e.key.toLowerCase(), key = wide ? e.code : e.altKey || !e.key || e.key === 'Dead' ? code || e.code.toLowerCase() : raw, sign = !wide && key.length === 1 && !/[a-z]/.test(key);
    return [e.metaKey && 'super', e.ctrlKey && 'ctrl', e.altKey && 'alt', e.shiftKey && !sign && 'shift', key].filter(Boolean).join('+');
  };
  const DO = { ahead: () => nudge(5), behind: () => nudge(-5), heart: () => idle() || ACT.like(S.now), louder: () => vary(5), softer: () => vary(-5), raise: () => invoke('show') };
  const vary = by => { S.vol = clamp(S.vol + by, 0, 100); if (S.vol) S.loud = S.vol; render(); out('vol', S.vol); };
  Object.assign(ACT, { heart: DO.heart, louder: DO.louder, softer: DO.softer });
  const run = (id, e) => (DO[id] || ACT[id])?.(e);
  const hit = e => { if (e.isComposing || /^(Shift|Control|Alt|Meta)$/.test(e.key)) return null; const said = spoken(e); return ROWS.find(([id, , , ]) => !FIXED.has(id) && at(id, 'app') === said)?.[0] ?? null; };
  const cap = (id, where) => { const v = at(id, where), on = hearing?.id === id && hearing.where === where; return `<button class="kcap${v ? '' : ' none'}${on ? ' hear' : ''}${failed.has(id) && where === 'all' ? ' bad' : ''}" data-key="${id}:${where}" aria-label="${v ? `Change ${face(v)}` : 'Add a shortcut'}"${failed.has(id) && where === 'all' ? ' title="Another app uses this one"' : ''}>${on ? 'Press keys' : v ? esc(face(v)) : 'Add'}</button>`; };
  const paint = () => {
    const box = $('#keys'), top = box.querySelector('.krows')?.scrollTop || 0;
    box.innerHTML = `<header><h2 id="ktitle">Shortcuts</h2><p id="knote" role="status">Click one to change it.</p></header><div class="krows${app ? ' anywhere' : ''}"><div class="khead" aria-hidden="true"><span></span><span>In Alun</span>${app ? '<span>From any app</span>' : ''}</div><ul>${ROWS.map(([id, name, a, all]) => `<li><span>${name}</span>${a === null ? '<i></i>' : FIXED.has(id) ? `<kbd>${face(a)}</kbd>` : cap(id, 'app')}${app ? all === null ? '<i></i>' : cap(id, 'all') : ''}</li>`).join('')}</ul><ul class="kfix">${ALWAYS.map(([k, n]) => `<li><span>${n}</span><kbd>${k}</kbd>${app ? '<i></i>' : ''}</li>`).join('')}</ul></div><div class="dacts"><button class="quiet" data-key="reset">Reset all</button><button class="main-play" data-act="shut">Done</button></div>`;
    box.querySelector('.krows').scrollTop = top;
  };
  const note = t => { const n = $('#knote'); if (n) n.textContent = t; };
  async function bind(quietly) {
    if (!app) return; const l = ROWS.map(([id, , , all]) => all === null ? null : [id, at(id, 'all')]).filter(x => x?.[1]); const bad = await window.__TAURI__.core.invoke('bind', { keys: l }).catch(() => []); failed = new Set(bad);
    if (!quietly && bad.length) note(`Another app already uses ${bad.map(id => face(at(id, 'all'))).join(' and ')}.`); return bad;
  }
  const stop = async () => { if (!hearing) return; const all = hearing.where === 'all'; hearing = null; if (all) await bind(true); };
  async function listen(id, where) { await stop(); hearing = { id, where }; paint(); note('Press the keys you want. Delete removes it, Esc cancels.'); $('#keys').querySelector('.hear')?.focus(); if (where === 'all') window.__TAURI__.core.invoke('bind', { keys: [] }).catch(() => {}); }
  async function give(id, where, combo) {
    let lost = null; if (combo) for (const [other, name] of ROWS) if ((other !== id) && at(other, where) === combo) { if (where === 'app' && FIXED.has(other)) return note('That one can’t be changed. Pick another.'); mine[other] = { ...mine[other], [where]: '' }; lost = name; }
    mine[id] = { ...mine[id], [where]: combo }; store.set('keys', mine); hearing = null; const bad = await bind(true) || []; paint(); $('#keys').querySelector(`[data-key="${id}:${where}"]`)?.focus();
    note(bad.includes(id) ? `Another app already uses ${face(combo)}. Try a different one.` : !combo ? 'Removed.' : lost ? `Set. “${lost}” doesn’t have one now.` : 'Set.');
  }
  addEventListener('keydown', e => {
    if (!hearing) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat || /^(Shift|Control|Alt|Meta|CapsLock|Fn)$/.test(e.key)) return; const { id, where } = hearing;
    if (e.key === 'Escape') return void stop().then(() => { paint(); note('Click one to change it.'); $('#keys').querySelector(`[data-key="${id}:${where}"]`)?.focus(); }); if (/^(Backspace|Delete)$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) return void give(id, where, '');
    const combo = spoken(e, where === 'all'); if (where === 'all') { if (!e.metaKey && !e.ctrlKey && !e.altKey && !/^F\d+$/.test(e.code)) return note(mac ? 'Outside Alun it needs ⌘, ⌥ or ⌃ too.' : 'Outside Alun it needs Ctrl or Alt too.'); } else if (TAKEN.has(combo)) return note(`${face(combo)} already does something else. Pick another.`);
    give(id, where, combo);
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-key]'); if (!b) { if (hearing && e.target.closest?.('#keys')) stop().then(paint); return; } if (b.dataset.key === 'reset') { mine = {}; store.set('keys', mine); hearing = null; return void bind(true).then(() => { paint(); note('Back to how they were.'); }); }
    const [id, where] = b.dataset.key.split(':'); listen(id, where);
  });
  $('#keys').addEventListener('close', stop);
  ACT.keys = () => { if ($('#connect').open) $('#connect').close(); hearing = null; paint(); if (!$('#keys').open) $('#keys').showModal(); };
  if (app) setTimeout(async () => { const bad = await bind(true); if (bad?.includes('launcher') && !mine.launcher && !store.get('told-key')) { store.set('told-key', true); toast('Another app already uses the quick search shortcut', 'Change it', ACT.keys); } }, 600);
  return { hit, run, at, face, shown: (id, where = 'app') => { const v = at(id, where); return v && face(v); } };
})();
