const TUNER = (() => {
  const { PI, abs, sqrt, exp, log, log10, cos, sin, cosh, min, max, sign } = Math, STEP = 32, MOST = 10, CEILING = .944;
  const hold = (v, a, b, or) => Number.isFinite(v) ? min(b, max(a, v)) : or;
  const safe = b => ({ shape: ['low', 'bell', 'high'].includes(b.shape) ? b.shape : 'bell', hz: hold(b.hz, 20, 20000, 1000), db: hold(b.db, -12, 12, 0), q: hold(b.q, .3, 6, .7) });
  function power(b, hz) {
    const a = 10 ** (b.db / 40), w = hz / b.hz, s = w * w, r = sqrt(a), part = (two, one, zero) => (zero - two * s) ** 2 + (one * w) ** 2;
    if (b.shape === 'low') return a * a * part(1, r / b.q, a) / part(a, r / b.q, 1);
    if (b.shape === 'high') return a * a * part(a, r / b.q, 1) / part(1, r / b.q, a);
    return part(1, a / b.q, 1) / part(1, 1 / (a * b.q), 1);
  }
  const FLAT = [1, 0, 0, 0, 0];
  function matched(b, rate) {
    if (b.shape === 'bell' && b.db < 0) { const [b0, b1, b2, a1, a2] = matched({ ...b, db: -b.db }, rate); return [1 / b0, a1 / b0, a2 / b0, b1 / b0, b2 / b0]; }
    const a = 10 ** (b.db / 40), w = min(2 * PI * b.hz / rate, .94 * PI);
    const [pole, q] = b.shape === 'low' ? [w / sqrt(a), b.q] : b.shape === 'high' ? [min(w * sqrt(a), .98 * PI), b.q] : [w, a * b.q];
    const damp = .5 / q, fall = exp(-damp * pole), turn = damp <= 1 ? cos(sqrt(1 - damp * damp) * pole) : cosh(sqrt(damp * damp - 1) * pole), a1 = -2 * fall * turn, a2 = fall * fall;
    const slope = sin(w / 2) ** 2, phi = [1 - slope, slope, 4 * (1 - slope) * slope], den = [(1 + a1 + a2) ** 2, (1 - a1 + a2) ** 2, -4 * a2], near = { ...b, hz: w * rate / (2 * PI) };
    const ends = [den[0] * power(near, 1e-3), den[1] * power(near, rate / 2)], here = power(near, near.hz) * (den[0] * phi[0] + den[1] * phi[1] + den[2] * phi[2]);
    const bend = (here - ends[0] * phi[0] - ends[1] * phi[1]) / phi[2], low = sqrt(ends[0]), high = sqrt(ends[1]), sum = .5 * (low + high), b0 = .5 * (sum + sqrt(max(0, sum * sum + bend)));
    return [b0, .5 * (low - high), -bend / (4 * b0), a1, a2];
  }
  function pass(low, high, rate) { const mid = sqrt(low * high), w = 2 * PI * mid / rate, alpha = sin(w) * (high - low) / (2 * mid), a0 = 1 + alpha; return [alpha / a0, 0, -alpha / a0, -2 * cos(w) / a0, (1 - alpha) / a0]; }
  function even(bands) {
    let before = 0, after = 0;
    for (let i = 0; i <= 30; i++) {
      const hz = 20 * 1000 ** (i / 30), music = (100 / hz) ** .95 / ((1 + (50 / hz) ** 4) * (1 + (hz / 3000) ** .8)), ear = 1 / (1 + (130 / hz) ** 2.4) * (1 + 1.5 / (1 + (1500 / hz) ** 4)), wide = min(1, hz / 435);
      before += wide * (music * ear) ** .3; after += wide * (music * ear * bands.reduce((p, b) => p * power(b, hz), 1)) ** .3;
    }
    return min(1.42, max(.2, (before / after) ** (1 / .6)));
  }
  const PLAIN = { bands: [], space: 0, room: 0, adapt: false, quiet: 0, level: 1, open: true };
  function plan(s, system = 1) {
    if (!s.on) return PLAIN;
    const bands = (s.bands || []).slice(0, MOST).map(safe), heard = min(1, max(0, (s.volume ?? 100) / 100 * system));
    return { bands, space: hold(s.space, 0, 1, 0), room: ROOMS[s.room] ? s.room : 0, adapt: !!s.adapt, quiet: s.full && Number.isFinite(heard) ? min(1, max(0, 1 - heard / .6)) : 0, level: even(bands), open: false };
  }

  const ROOMS = [null, { size: .72, decay: .42, dull: .46, early: .4, late: .3, cross: .3, wide: .42, even: .915 }, { size: 1.15, decay: 1.15, dull: .34, early: .42, late: .36, cross: .3, wide: .5, even: .885 }, { size: 1.6, decay: 2.1, dull: .28, early: .34, late: .38, cross: .3, wide: .58, even: .885 }];
  const NEAR = [[7.9, .62], [11.3, .5], [17.1, .42], [23.7, .34], [29.9, .28], [37.3, .22], [8.9, .62], [12.7, .5], [15.9, .42], [25.3, .34], [31.7, .28], [35.1, .22]], LOOPS = [23.1, 27.7, 31.9, 36.1, 41.3, 47.9, 53.9, 59.3], BLUR = [4.1, 6.7, 4.7, 6.1], LAST = 1.6;
  class Room {
    constructor(rate) {
      const part = hz => 1 - exp(-2 * PI * hz / rate), long = ms => Math.floor(ms * LAST * rate / 1000) + 2;
      this.rate = rate; this.kind = 0; this.to = 0; this.wet = 0; this.shade = part(700); this.floor = part(190); this.top = part(7000); this.lag = max(1, Math.round(.00027 * rate));
      this.side = new Float64Array(this.lag); this.sideAt = 0; this.near = [0, 1].map(() => new Float64Array(long(37.3))); this.nearAt = 0; this.loops = LOOPS.map(ms => new Float64Array(long(ms))); this.at = new Int32Array(8); this.blur = BLUR.map(ms => new Float64Array(Math.round(ms * rate / 1000))); this.blurAt = new Int32Array(4); this.late = new Int32Array(12); this.gain = Float64Array.from(NEAR, t => t[1]); this.long = new Int32Array(8); this.fall = new Float64Array(8);
      this.damp = new Float64Array(8); this.v = new Float64Array(8); this.s = new Float64Array(5);
    }
    shape(kind) {
      this.kind = kind; for (const l of [this.side, ...this.near, ...this.loops, ...this.blur, this.damp, this.s, this.at, this.blurAt]) l.fill(0); this.nearAt = this.sideAt = 0; const r = ROOMS[kind]; if (!r) return;
      NEAR.forEach(([ms], i) => { this.late[i] = Math.round(ms * r.size * this.rate / 1000); }); LOOPS.forEach((ms, i) => { this.long[i] = Math.round(ms * r.size * this.rate / 1000); this.fall[i] = 10 ** (-3 * ms * r.size / 1000 / r.decay); });
    }
    haze(z, i) { const line = this.blur[i], at = this.blurAt[i], was = line[at], put = z + .6 * was; line[at] = put; this.blurAt[i] = at + 1 === line.length ? 0 : at + 1; return was - .6 * put; }
    run(l, r, n, ease) {
      if (this.to !== this.kind && this.wet === 0) { this.shape(this.to); this.s[1] = l[0]; this.s[2] = r[0]; } const room = ROOMS[this.kind]; if (!room) return;
      const aim = this.to === this.kind ? 1 : 0, next = abs(aim - this.wet) < 1e-4 ? aim : this.wet + (aim - this.wet) * ease, step = (next - this.wet) / n, { side, loops, at, long, fall, damp, v, s, late, gain, shade, floor, top, lag, near: [nearL, nearR] } = this, size = nearL.length, dull = 1 - room.dull; let { wet } = this;
      for (let i = 0; i < n; i++) {
        wet += step; const x = l[i], y = r[i]; s[0] += (side[this.sideAt] - s[0]) * shade; side[this.sideAt] = .5 * (x - y); this.sideAt = (this.sideAt + 1) % lag;
        s[1] += (x - s[1]) * floor; s[2] += (y - s[2]) * floor; const a = x - s[1], b = y - s[2]; const now = this.nearAt; nearL[now] = a; nearR[now] = b;
        let p = 0, q = 0; for (let k = 0; k < 6; k++) { const d = (now - late[k] + size) % size, e = (now - late[k + 6] + size) % size, odd = k & 1; p += gain[k] * (odd ? nearR[d] : nearL[d]); q += gain[k + 6] * (odd ? nearL[e] : nearR[e]); } this.nearAt = (now + 1) % size; s[3] += (p - s[3]) * top; s[4] += (q - s[4]) * top;
        const c = this.haze(this.haze(a, 0), 1), d = this.haze(this.haze(b, 2), 3);
        for (let k = 0; k < 8; k++) { const line = loops[k], was = line[(at[k] - long[k] + line.length) % line.length]; damp[k] += (was - damp[k]) * dull; v[k] = damp[k] * fall[k]; }
        const L = v[0] - v[1] + v[2] - v[3] + v[4] - v[5] + v[6] - v[7], R = v[0] + v[1] - v[2] - v[3] + v[4] + v[5] - v[6] - v[7];
        for (let h = 1; h < 8; h *= 2) for (let k = 0; k < 8; k++) if (!(k & h)) { const e = v[k], f = v[k + h]; v[k] = e + f; v[k + h] = e - f; }
        for (let k = 0; k < 8; k++) { loops[k][at[k]] = v[k] * .35355339059327373 + (k & 1 ? d : c) * (k & 2 ? -.5 : .5); at[k] = (at[k] + 1) % loops[k].length; }
        const dry = 1 + (room.even - 1) * wet, over = wet * (room.cross * s[0] - room.wide * .5 * (a - b)); l[i] = s[1] + a * dry - over + wet * (room.early * s[3] + room.late * .35 * L); r[i] = s[2] + b * dry + over + wet * (room.early * s[4] + room.late * .35 * R);
      }
      this.wet = next; for (let k = 0; k < 8; k++) { if (abs(damp[k]) < 1e-18) damp[k] = 0; if (k < 5 && abs(s[k]) < 1e-18) s[k] = 0; }
    }
  }

  class Lane {
    constructor(b) { this.now = { ...b, db: 0 }; this.to = b; this.c = FLAT; this.m = new Float64Array(4); this.awake = false; }
    aim(to) { if (!this.awake && this.now.db === 0) this.now = { ...to, db: 0 }; this.to = to; }
    hush() { this.aim({ ...this.to, db: 0 }); }
    run(l, r, n, rate, ease) {
      const { now, to, m } = this;
      if (now.shape === to.shape && now.hz === to.hz && now.db === to.db && now.q === to.q) {
        if (now.db === 0) { this.awake = false; m.fill(0); return; }
        const [b0, b1, b2, a1, a2] = this.c; let [p, q, s, t] = m;
        for (let i = 0; i < n; i++) { const x = l[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; l[i] = y; const u = r[i], v = b0 * u + s; s = b1 * u - a1 * v + t; t = b2 * u - a2 * v; r[i] = v; }
        m[0] = p; m[1] = q; m[2] = s; m[3] = t; if (abs(p) + abs(q) < 1e-18) m[0] = m[1] = 0; if (abs(s) + abs(t) < 1e-18) m[2] = m[3] = 0; return;
      }
      if (now.shape !== to.shape) { const fade = now.db * (1 - ease); this.now = abs(fade) < .02 ? { ...to, db: 0 } : { ...now, db: fade }; }
      else {
        const near = (a, b, close) => abs(a - b) < close ? b : a + (b - a) * ease;
        this.now = { shape: to.shape, hz: exp(near(log(now.hz), log(to.hz), 1e-4)), db: near(now.db, to.db, 1e-3), q: near(now.q, to.q, 1e-3) };
        if (abs(this.now.hz / to.hz - 1) < 2e-4) this.now.hz = to.hz;
      }
      const next = matched(this.now, rate), from = this.awake ? this.c : FLAT; this.awake = true;
      let [b0, b1, b2, a1, a2] = from, [p, q, s, t] = m; const [d0, d1, d2, e1, e2] = next.map((v, i) => (v - from[i]) / n);
      for (let i = 0; i < n; i++) { b0 += d0; b1 += d1; b2 += d2; a1 += e1; a2 += e2; const x = l[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; l[i] = y; const u = r[i], v = b0 * u + s; s = b1 * u - a1 * v + t; t = b2 * u - a2 * v; r[i] = v; }
      m[0] = p; m[1] = q; m[2] = s; m[3] = t; this.c = next;
    }
  }

  const REACH = [[40, 110], [200, 500], [500, 2000], [2000, 5000], [8000, 16000]], USUAL = [8.7, 3.2, 0, -7.3, -18], ASKED = [0, 1, 3, 4];
  const HELP = [{ shape: 'low', hz: 110, db: 0, q: .6 }, { shape: 'bell', hz: 320, db: 0, q: .6 }, { shape: 'bell', hz: 3200, db: 0, q: .6 }, { shape: 'high', hz: 8500, db: 0, q: .6 }];
  class Listener {
    constructor(rate) { this.c = REACH.map(([a, b]) => pass(a, min(b, rate * .45), rate)); this.m = REACH.map(() => [0, 0]); this.power = [0, 0, 0, 0, 0]; this.quick = [0, 0]; this.heard = 0; this.lean = [0, 0, 0, 0]; this.soft = 0; }
    hear(l, r, n, rate) {
      const sums = this.c.map(([b0, b1, b2, a1, a2], k) => { let [p, q] = this.m[k], sum = 0; for (let i = 0; i < n; i++) { const x = .5 * (l[i] + r[i]), y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; sum += y * y; } this.m[k] = abs(p) + abs(q) < 1e-18 ? [0, 0] : [p, q]; return sum; });
      [2, 3].forEach((at, i) => { const x = sums[at] / n; this.quick[i] += (x - this.quick[i]) * (1 - exp(-n / (rate * (x > this.quick[i] ? .012 : .11)))); });
      if (sums[2] / n < 1e-8) return;
      const ease = min(1, n / (rate * min(5, .5 + this.heard))); this.heard += n / rate; sums.forEach((s, i) => { this.power[i] += (s / n - this.power[i]) * ease; });
      if (this.heard < 1) return; const most = .4 * n / rate, over = 10 * log10(max(1e-14, this.quick[1]) / max(1e-14, this.power[3])) - 4, sharp = 10 * log10(max(1e-14, this.quick[1]) / max(1e-14, this.quick[0])) - USUAL[3] - 4; this.soft = min(4.5, max(0, min(over, sharp) * .6));
      ASKED.forEach((at, i) => { const off = USUAL[at] - 10 * log10(max(1e-14, this.power[at]) / max(1e-14, this.power[2])), want = min(2.5, max(-2.5, sign(off) * max(0, abs(off) - 3) * .45)); this.lean[i] += min(most, max(-most, want - this.lean[i])); });
    }
  }

  const TAPS = 16, PHASES = 8, LATE = TAPS / 2;
  const bessel = x => { let sum = 1, term = 1; for (let k = 1; k < 24; k++) { term *= (x / (2 * k)) ** 2; sum += term; } return sum; };
  const FILTERS = Array.from({ length: PHASES }, (_, p) => { const t = Float64Array.from({ length: TAPS }, (_, i) => { const x = i - (LATE - 1) - p / PHASES, edge = min(1, max(-1, x / LATE)); return (abs(x) < 1e-9 ? 1 : sin(PI * x) / (PI * x)) * bessel(6 * sqrt(1 - edge * edge)) / bessel(6); }), sum = t.reduce((a, b) => a + b); return t.map(v => v / sum); });
  class Limiter {
    constructor(rate) {
      this.look = Math.ceil(rate * .0015); const ease = s => 1 - exp(-1 / (s * rate)); this.ease = [ease(.07), ease(.7), ease(.12)];
      this.recent = [new Float64Array(TAPS * 2), new Float64Array(TAPS * 2)]; this.at = 0; this.loud = 0; this.size = this.look + LATE; this.line = [new Float64Array(this.size), new Float64Array(this.size)];
      this.keep = this.look + 4; this.when = new Float64Array(this.keep); this.what = new Float64Array(this.keep); this.first = 0; this.count = 0; this.box = new Float64Array(this.look).fill(1); this.sum = this.look; this.time = 0; this.fast = this.slow = 1; this.open = false;
    }
    peak(l, r) {
      const at = this.at = (this.at + TAPS - 1) % TAPS, [a, b] = this.recent; a[at] = a[at + TAPS] = l; b[at] = b[at + TAPS] = r;
      const top = max(abs(l), abs(r)); this.loud = top > CEILING * .5 ? TAPS : max(0, this.loud - 1); if (!this.loud) return top;
      let most = 0; for (const f of FILTERS) { let x = 0, y = 0; for (let i = 0; i < TAPS; i++) { x += a[at + i] * f[i]; y += b[at + i] * f[i]; } most = max(most, abs(x), abs(y)); } return most;
    }
    run(l, r, n) {
      const { look, keep, when, what, box, size, ease, line: [a, b] } = this;
      for (let i = 0; i < n; i++) {
        const peak = this.peak(l[i], r[i]), want = peak > CEILING && !this.open ? CEILING / peak : 1;
        this.fast = want < this.fast ? want : this.fast + (want - this.fast) * ease[0]; this.slow += (this.fast - this.slow) * ease[this.fast < this.slow ? 2 : 1]; const hold = min(this.fast, max(this.slow, this.fast * .7));
        while (this.count && what[(this.first + this.count - 1) % keep] >= hold) this.count--;
        const end = (this.first + this.count++) % keep; when[end] = this.time; what[end] = hold;
        while (when[this.first] + look + 2 <= this.time) { this.first = (this.first + 1) % keep; this.count--; }
        const low = what[this.first], slot = this.time % look; this.sum += low - box[slot]; box[slot] = low; if (!slot) this.sum = box.reduce((x, y) => x + y, 0);
        const gain = min(1, this.sum / look), place = this.time % size, x = a[place], y = b[place]; a[place] = l[i]; b[place] = r[i]; this.time++; l[i] = x * gain; r[i] = y * gain;
      }
    }
  }

  class Engine {
    constructor(rate, first = PLAIN) {
      const still = { shape: 'bell', hz: 1000, db: 0, q: .7 }, k = exp(-2 * PI * 220 / rate);
      this.rate = rate; this.ease = 1 - exp(-STEP / (rate * .03)); this.bands = Array.from({ length: MOST }, () => new Lane(still)); this.help = HELP.map(b => new Lane(b)); this.warm = [new Lane({ shape: 'low', hz: 105, db: 0, q: .6 }), new Lane({ shape: 'high', hz: 9000, db: 0, q: .6 })]; this.lanes = [...this.help, ...this.bands, ...this.warm];
      this.listener = new Listener(rate); this.room = new Room(rate); this.calm = new Lane({ shape: 'bell', hz: 3400, db: 0, q: .75 }); this.space = 0; this.side = [.5 * (1 + k), -.5 * (1 + k), -k]; this.sideAt = 0; this.level = 1; this.limiter = new Limiter(rate); this.l = new Float64Array(STEP); this.r = new Float64Array(STEP); this.aim(first);
    }
    aim(p) { this.plan = p; this.room.to = p.room; this.limiter.open = p.open; this.bands.forEach((lane, i) => p.bands[i] ? lane.aim(p.bands[i]) : lane.hush()); this.warm[0].aim({ shape: 'low', hz: 105, db: 5 * p.quiet, q: .6 }); this.warm[1].aim({ shape: 'high', hz: 9000, db: 1.8 * p.quiet, q: .6 }); }
    run(inL, inR, outL, outR) {
      const { l, r, rate, ease } = this, clean = x => Number.isFinite(x) ? min(8, max(-8, x)) : 0;
      for (let at = 0; at < inL.length; at += STEP) {
        const n = min(STEP, inL.length - at); for (let i = 0; i < n; i++) { l[i] = clean(inL[at + i]); r[i] = clean(inR[at + i]); }
        if (this.plan.adapt) this.listener.hear(l, r, n, rate);
        this.help.forEach((lane, i) => { const db = this.plan.adapt ? Math.round(this.listener.lean[i] * 50) / 50 : 0; if (lane.to.db !== db) lane.aim({ ...HELP[i], db }); });
        const cut = this.plan.adapt ? -Math.round(this.listener.soft * 20) / 20 : 0; if (this.calm.to.db !== cut) this.calm.aim({ shape: 'bell', hz: 3400, db: cut, q: .75 }); this.calm.run(l, r, n, rate, ease);
        for (const lane of this.lanes) lane.run(l, r, n, rate, ease); this.room.run(l, r, n, ease);
        const near = (a, b) => abs(a - b) < 1e-6 ? b : a + (b - a) * ease, space = near(this.space, this.plan.space * .7), level = near(this.level, this.plan.level), ds = (space - this.space) / n, dl = (level - this.level) / n, [b0, b1, a1] = this.side;
        for (let i = 0; i < n; i++) { this.space += ds; this.level += dl; const x = .5 * (l[i] - r[i]), y = b0 * x + this.sideAt; this.sideAt = b1 * x - a1 * y; const wide = y * this.space; l[i] = (l[i] + wide) * this.level; r[i] = (r[i] - wide) * this.level; }
        this.space = space; this.level = level; if (abs(this.sideAt) < 1e-18) this.sideAt = 0; this.limiter.run(l, r, n);
        for (let i = 0; i < n; i++) { outL[at + i] = l[i]; outR[at + i] = r[i]; }
      }
    }
  }
  return { power, matched, plan, even, safe, Engine, MOST };
})();
