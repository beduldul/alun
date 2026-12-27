const READING = (() => {
  const LEAD = 'g kk n d tt r m b pp s ss  j jj ch k t p h'.split(' '), MID = 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ');
  const END = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'], LINK = ['', 'g', 'kk', 'ks', 'n', 'nj', 'n', 'd', 'r', 'lg', 'lm', 'lb', 'ls', 'lt', 'lp', 'r', 'm', 'b', 'ps', 's', 'ss', 'ng', 'j', 'ch', 'k', 't', 'p', ''];
  const NASAL = { k: 'ng', t: 'n', p: 'm' }, PUFF = { g: 'k', d: 't', j: 'ch' };
  const korean = word => {
    const cut = [...word].map(c => { const n = c.codePointAt(0) - 0xac00; return n >= 0 && n < 11172 ? [LEAD[n / 588 | 0], MID[(n % 588) / 28 | 0], n % 28, n / 588 | 0] : c; });
    let out = '';
    cut.forEach((x, i) => {
      if (typeof x === 'string') return void (out += x);
      const next = Array.isArray(cut[i + 1]) ? cut[i + 1] : null, [lead, mid, end] = x; out += (x.lead ?? lead) + mid; if (!next) return void (out += END[end]);
      const [on, vowel, , at] = next, breathy = [6, 15, 27].includes(end); let tail = END[end];
      if (at === 11) tail = (end === 7 || end === 25) && vowel === 'i' ? (end === 7 ? 'j' : 'ch') : LINK[end];
      else if (at === 18 && 'ktp'.includes(tail || '-')) { next.lead = ''; tail = [22, 5].includes(end) || [7, 25].includes(end) && vowel === 'i' ? 'ch' : tail; }
      else if (at === 18 && end === 5) { next.lead = 'ch'; tail = 'n'; }
      else if (breathy && PUFF[on]) { next.lead = PUFF[on]; tail = end === 6 ? 'n' : end === 15 ? 'l' : ''; }
      else if (breathy && on === 's') { next.lead = 'ss'; tail = end === 6 ? 'n' : end === 15 ? 'l' : ''; }
      else if ((on === 'n' || on === 'm') && NASAL[tail]) tail = NASAL[tail];
      else if (on === 'r' && tail) { if (tail === 'n' || tail === 'l') { tail = 'l'; next.lead = 'l'; } else { tail = NASAL[tail] || tail; next.lead = 'n'; } }
      else if (on === 'n' && tail === 'l') next.lead = 'l';
      out += tail;
    });
    return out;
  };
  const KANA = {}; 'あ a い i う u え e お o か ka き ki く ku け ke こ ko が ga ぎ gi ぐ gu げ ge ご go さ sa し shi す su せ se そ so ざ za じ ji ず zu ぜ ze ぞ zo た ta ち chi つ tsu て te と to だ da ぢ ji づ zu で de ど do な na に ni ぬ nu ね ne の no は ha ひ hi ふ fu へ he ほ ho ば ba び bi ぶ bu べ be ぼ bo ぱ pa ぴ pi ぷ pu ぺ pe ぽ po ま ma み mi む mu め me も mo や ya ゆ yu よ yo ら ra り ri る ru れ re ろ ro わ wa ゐ i ゑ e を o ん n ゔ vu ぁ a ぃ i ぅ u ぇ e ぉ o ゃ ya ゅ yu ょ yo ゎ wa ゕ ka ゖ ke'.split(' ').forEach((k, i, a) => { if (!(i % 2)) KANA[k] = a[i + 1]; });
  const PAIR = { ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du', でゅ: 'dyu', うぃ: 'wi', うぇ: 'we', うぉ: 'wo', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', しぇ: 'she', ちぇ: 'che', じぇ: 'je', つぁ: 'tsa', つぇ: 'tse', つぉ: 'tso', いぇ: 'ye' };
  const HAN = /[\u3400-\u9fff\uf900-\ufaff々〆]/, KANAS = /[\u3041-\u30fa]/, HANGUL = /[\uac00-\ud7a3]/;
  const flat = s => s.normalize('NFKC').replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  const kana = s => {
    const t = flat(s); let out = '';
    for (let i = 0; i < t.length; i++) {
      const c = t[i], two = PAIR[c + t[i + 1]]; let say;
      if (two) { say = two; i++; } else if ('ゃゅょ'.includes(t[i + 1] || '-') && /i$/.test(KANA[c] || '') && c !== 'い') { const a = KANA[c].slice(0, -1); say = a + (/(sh|ch|j)$/.test(a) ? KANA[t[i + 1]].slice(1) : KANA[t[i + 1]]); i++; }
      else if (c === 'っ') { out += '~'; continue; } else if (c === 'ー' || c === '〜' || c === '～') { out += /[aiueo]$/.test(out) && c === 'ー' ? out.at(-1) : ''; continue; } else say = KANA[c] ?? c;
      if (/n$/.test(out) && t[i - 1] === 'ん' && /^[aiueoy]/.test(say)) out += '’'; out += say;
    }
    return out;
  };
  const double = s => s.replace(/~+(?=(ch|[bcdfghjkmpqrstvwyz]))/g, (_, c) => c === 'ch' ? 't' : c[0]).replace(/~/g, '');
  const ODD = { は: 'wa', へ: 'e', を: 'o', では: 'dewa', には: 'niwa', とは: 'towa', または: 'matawa', こんにちは: 'konnichiwa', こんばんは: 'konbanwa', 私: 'watashi', 私達: 'watashitachi', 私たち: 'watashitachi', 明日: 'ashita', 貴方: 'anata', 何処: 'doko', 此処: 'koko' };
  const TAIL = new Set('て た で だ ば れる られる せる させる ず たい たく たかっ なかっ ない なく ます ました ません まし たら たり だり ちゃ ちゃう ちゃっ じゃう てる てた てく てい う よう そう さ'.split(' ')), MARK = { '、': ',', '。': '.', '「': '“', '」': '”', '『': '“', '』': '”', '（': '(', '）': ')', '！': '!', '？': '?', '・': ' ', '…': '…', '　': ' ' };
  const japanese = parts => {
    let out = '', last = '', verb = false;
    for (const [seen, said] of parts) {
      if (!seen.trim()) { out = double(out) + ' '; last = ''; continue; }
      const han = HAN.test(seen); let say;
      if (ODD[seen]) say = ODD[seen]; else if (han) { if (!said || HAN.test(said)) return ''; say = KANAS.test(said) ? kana(said) : said.toLowerCase().replace(/~tsu/g, '~').normalize('NFC').replace(/[āīūēō]/g, c => ({ ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ee', ō: 'ou' })[c]); if (/[っッ]$/.test(seen) && !/~$/.test(say)) say = say.replace(/tsu$/, '~'); } else say = kana(seen).replace(/[、。「」『』（）！？・…　]/g, c => MARK[c]);
      const plain = /^[^\p{L}\p{N}]+$/u.test(say), glue = !out || / $/.test(out) || /[“(]$/.test(out) || (plain && !/^[“(]/.test(say)) || /~$/.test(out) || TAIL.has(seen) && last && (verb || !HAN.test(last)) && !(seen === 'だ' || seen === 'で' ? !/[んい]$/.test(last) || last === 'ん' : false) && !ODD[last] && !'のにがもとでねよ'.includes(last);
      out += (glue ? '' : ' ') + say; if (!plain) { verb = han ? /[\u3041-\u3096]$/.test(seen) : verb && TAIL.has(seen); last = seen; } else { last = ''; verb = false; }
    }
    return double(out).replace(/\s+/g, ' ').trim();
  };
  const neat = s => s && s[0].toUpperCase() + s.slice(1);
  async function of(texts) {
    const all = [...new Set(texts.filter(Boolean))], whole = all.join(''), out = new Map(); if (!HANGUL.test(whole) && !KANAS.test(whole)) return null;
    const ja = KANAS.test(whole), jp = ja ? all.filter(t => !HANGUL.test(t) && (KANAS.test(t) || HAN.test(t))) : [];
    for (const t of all) if (HANGUL.test(t)) out.set(t, neat(t.split(/(\s+)/).map(korean).join('')));
    if (jp.length) { const cut = await window.__TAURI__?.core.invoke('reading', { lines: jp }).catch(() => null); jp.forEach((t, i) => { const say = japanese(cut?.[i]?.length ? cut[i] : [[t, '']]); if (say) out.set(t, neat(say)); }); }
    return out.size ? out : null;
  }
  return { of, korean, japanese, kana };
})();
