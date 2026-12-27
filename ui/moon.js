const MOON = (() => {
  const RAD = Math.PI / 180, turn = d => ((d % 360) + 360) % 360, SEAS = [[-.3, -.5, .27, .8], [.24, -.46, .16, .9], [.42, -.16, .2, 1], [.77, -.31, .09, 1], [.66, .08, .14, .8], [.5, .28, .09, .8], [-.22, .34, .2, .7], [-.58, .4, .11, .9], [-.64, -.08, .27, .75], [-.05, -.78, .13, .35], [-.3, .02, .15, .5]], NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  function at(date = new Date()) {
    const d = date / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, m = (134.963 + 13.064993 * d) * RAD, e = (297.85 + 12.190749 * d) * RAD, f = (93.272 + 13.22935 * d) * RAD;
    const sun = 280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g), moon = 218.316 + 13.176396 * d + 6.289 * Math.sin(m) + 1.274 * Math.sin(2 * e - m) + .658 * Math.sin(2 * e) + .214 * Math.sin(2 * m) - .186 * Math.sin(g) - .114 * Math.sin(2 * f);
    const away = turn(moon - sun); return { away, lit: (1 - Math.cos(away * RAD)) / 2, name: NAMES[Math.round(away / 45) % 8] };
  }
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
  const lean = away => /Australia|Auckland|Johannesburg|Sao_Paulo|Buenos_Aires|Santiago|Montevideo|Maputo|Harare/.test(zone) ? 180 : /Jakarta|Pontianak|Makassar|Jayapura|Singapore|Kuala_Lumpur|Kuching|Brunei|Manila|Nairobi|Lagos|Bogota|Lima|Guayaquil|Caracas|Colombo/.test(zone) ? away < 180 ? 62 : -62 : away < 180 ? 24 : -24;
  function face(size, away = at().away) {
    const cv = Object.assign(document.createElement('canvas'), { width: size, height: size }), x = cv.getContext('2d'), im = x.createImageData(size, size), a = away * RAD, sx = Math.sin(a), sz = -Math.cos(a), t = lean(away) * RAD, ct = Math.cos(t), st = Math.sin(t), px = 2 / size;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const X = (i + .5) * px - 1, Y = (j + .5) * px - 1, r = Math.hypot(X, Y); if (r > 1) continue; const u = X * ct + Y * st, v = Y * ct - X * st, z = Math.sqrt(1 - r * r), day = u * sx + z * sz, k = Math.max(0, Math.min(1, (day + .04) / .38)); let dark = 0;
      const uu = u + .045 * Math.sin(v * 9 + 1) + .02 * Math.sin(v * 23 + u * 11), vv = v + .045 * Math.sin(u * 8 + 2) + .02 * Math.sin(u * 21 - v * 13); let clean = 1; for (const [cx, cy, w, h] of SEAS) { const q = Math.hypot(uu - cx, vv - cy) / w; if (q < 1.6) { const e = Math.max(0, Math.min(1, (1.5 - q) / 1.05)); clean *= 1 - h * .8 * e * e * (3 - 2 * e); } } dark = 1 - clean;
      const glow = Math.hypot(u + .1, v - .68), ray = Math.exp(-glow * glow * 90) * .2, light = k * k * (3 - 2 * k) * (.74 + .26 * z) * (1 - dark * .3 + ray), o = (j * size + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255 * Math.min(1, .15 + light * .85) * Math.min(1, (1 - r) / px / 1.4);
    }
    x.putImageData(im, 0, 0); return cv;
  }
  let shown = null;
  function hang() { const { away } = at(); if (shown != null && Math.abs(away - shown) < 1.5) return; shown = away; document.documentElement.style.setProperty('--moon', `url("${face(224, away).toDataURL()}")`); }
  hang(); setInterval(hang, 18e5); document.addEventListener('visibilitychange', () => document.hidden || hang());
  return { at, face };
})();
