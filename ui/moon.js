const MOON = (() => {
  const RAD = Math.PI / 180, turn = d => ((d % 360) + 360) % 360, NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  function at(date = new Date()) {
    const d = date / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, m = (134.963 + 13.064993 * d) * RAD, e = (297.85 + 12.190749 * d) * RAD, f = (93.272 + 13.22935 * d) * RAD;
    const sun = 280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g), moon = 218.316 + 13.176396 * d + 6.289 * Math.sin(m) + 1.274 * Math.sin(2 * e - m) + .658 * Math.sin(2 * e) + .214 * Math.sin(2 * m) - .186 * Math.sin(g) - .114 * Math.sin(2 * f);
    const away = turn(moon - sun); return { away, lit: (1 - Math.cos(away * RAD)) / 2, name: NAMES[Math.round(away / 45) % 8] };
  }
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
  const lean = away => /Australia|Auckland|Johannesburg|Sao_Paulo|Buenos_Aires|Santiago|Montevideo|Maputo|Harare/.test(zone) ? 180 : /Jakarta|Pontianak|Makassar|Jayapura|Singapore|Kuala_Lumpur|Kuching|Brunei|Manila|Nairobi|Lagos|Bogota|Lima|Guayaquil|Caracas|Colombo/.test(zone) ? away < 180 ? 62 : -62 : away < 180 ? 24 : -24;
  let shown = null;
  async function hang() {
    const { away } = at(), draw = window.__TAURI__?.core.invoke; if (!draw || shown != null && Math.abs(away - shown) < 1.5) return; const was = shown; shown = away;
    try { const face = await draw('moon', { size: 224, away, lean: lean(away) }); await load(face); document.documentElement.style.setProperty('--moon', `url("${face}")`); } catch { shown = was; }
  }
  const up = hang(); setInterval(hang, 18e5); document.addEventListener('visibilitychange', () => document.hidden || hang());
  return { at, up };
})();
