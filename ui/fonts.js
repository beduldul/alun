const APPLE = /Mac/.test(navigator.userAgent) ? { 'San Francisco': 'system-ui', 'SF Rounded': 'ui-rounded', 'New York': 'ui-serif' } : {};
const FONTS = {
  mona: ['Mona Sans', 'Mona Sans', 840, '-.05em', .92, 122],
  ...(APPLE['New York'] && { sanfrancisco: ['San Francisco', 'San Francisco', 740, '-.045em', .98], rounded: ['SF Rounded', 'SF Rounded', 780, '-.035em', .98], newyork: ['New York', 'San Francisco', 680, '-.035em', .98] }),
  inter: ['Inter', 'Inter', 740, '-.05em', .97], geist: ['Geist', 'Geist', 740, '-.055em', .97], figtree: ['Figtree', 'Figtree', 800, '-.045em', .96], manrope: ['Manrope', 'Manrope', 780, '-.055em', .99], instrumentsans: ['Instrument Sans', 'Instrument Sans', 700, '-.05em', .97],
  jakarta: ['Plus Jakarta Sans', 'Plus Jakarta Sans', 780, '-.05em', 1], nunito: ['Nunito', 'Nunito', 860, '-.04em', .98], cormorant: ['Cormorant', 'Instrument Sans', 660, '-.035em', .9],
  bricolage: ['Bricolage Grotesque', 'Bricolage Grotesque', 800, '-.045em', .92], funnel: ['Funnel Display', 'Funnel Display', 800, '-.045em', .94], gabarito: ['Gabarito', 'Gabarito', 860, '-.035em', .94], outfit: ['Outfit', 'Outfit', 760, '-.045em', .96],
  unbounded: ['Unbounded', 'Outfit', 760, '-.055em', 1], syne: ['Syne', 'Syne', 800, '-.04em', .98], shoulders: ['Big Shoulders', 'Funnel Display', 860, '-.012em', 1.02], fraunces: ['Fraunces', 'Fraunces', 640, '-.045em', .96], instrument: ['Instrument Serif', 'Newsreader', 400, '-.03em', .92],
  bodoni: ['Bodoni Moda', 'Newsreader', 700, '-.045em', .98], newsreader: ['Newsreader', 'Newsreader', 640, '-.045em', .94], fredoka: ['Fredoka', 'Fredoka', 640, '-.03em', .96], shantell: ['Shantell Sans', 'Shantell Sans', 760, '-.035em', .98], pixelify: ['Pixelify Sans', 'Pixelify Sans', 660, '-.02em', .92],
};
const fontOf = id => FONTS[id] ? id : 'mona', family = name => APPLE[name] || `"${name}"`, stack = name => `${family(name)},"Mona Sans",sans-serif`;
let FONT = fontOf((() => { try { return JSON.parse(localStorage.getItem('alun-font')); } catch { return ''; } })());
function wear(id) {
  FONT = fontOf(id); const [head, text, weight, track, line, wide = 100] = FONTS[FONT], css = document.documentElement.style, all = { font: stack(text), head: stack(head), say: stack(head), hw: weight, hs: wide + '%', ht: track, hl: line };
  for (const k in all) FONT === 'mona' ? css.removeProperty('--' + k) : css.setProperty('--' + k, all[k]); document.documentElement.dataset.font = FONT;
}
const fontReady = id => { const [head, text, weight] = FONTS[id]; return Promise.all([document.fonts.load(`${weight} 40px "${head}"`), document.fonts.load(`500 14px "${text}"`), document.fonts.load(`700 14px "${text}"`)]).catch(() => {}); };
const cardFace = wide => FONT === 'mona' ? wide ? 'Mona Wide' : 'Mona Sans' : FONTS[FONT][wide ? 0 : 1];
wear(FONT);
