(core => {
  if (top === self || !['open.spotify.com', 'sdk.scdn.co'].includes(location.hostname) || !window.AudioWorkletNode) return;
  const play = HTMLMediaElement.prototype.play, players = new Set(), wired = new WeakSet();
  let sound = null, kit = null, making = null, heard = false, quiet = 0, watching = false, rest;
  const tell = what => top.postMessage({ alunTone: what }, '*');
  const open = el => /^(blob|mediastream):/.test(el.currentSrc || el.src) || !!el.srcObject || !!el.crossOrigin;
  const worker = `${core}
registerProcessor('alun-eq', class extends AudioWorkletProcessor {
  constructor() { super(); this.engine = new TUNER.Engine(sampleRate); this.n = 0; this.loud = false; this.port.onmessage = e => this.engine.aim(e.data); }
  process([[l, r]], [[a, b]]) {
    if (!l) return true;
    this.engine.run(l, r || l, a, b || a.slice());
    this.loud ||= l.some(x => x !== 0); this.n += l.length;
    if (this.n >= sampleRate / 30) { this.port.postMessage(this.loud); this.n = 0; this.loud = false; }
    return true;
  }
});`;
  const playing = () => [...players].some(el => !el.paused && !el.ended);
  async function make() {
    const ctx = new AudioContext({ latencyHint: 'playback' }), url = URL.createObjectURL(new Blob([worker], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } catch (e) { ctx.close(); throw e; } finally { URL.revokeObjectURL(url); }
    const node = new AudioWorkletNode(ctx, 'alun-eq', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }), look = new AnalyserNode(ctx, { fftSize: 4096, smoothingTimeConstant: 0, minDecibels: -120 }), bins = new Float32Array(look.frequencyBinCount);
    node.connect(ctx.destination); node.connect(look);
    ctx.onstatechange = () => { if (ctx.state !== 'running' && playing()) ctx.resume(); };
    node.port.onmessage = ({ data }) => {
      if (data && !heard) { heard = true; tell('live'); }
      const sings = [...players].some(el => wired.has(el) && !el.paused && !el.muted && el.volume > 0 && el.readyState > 2);
      quiet = data || !sings ? 0 : quiet + 1 / 30; if (!heard && quiet > 4) { quiet = -1e9; tell('silent'); }
      if (!watching || !playing()) return; look.getFloatFrequencyData(bins); const step = ctx.sampleRate / 4096;
      tell({ bars: Array.from({ length: 48 }, (_, i) => { const edge = k => 20 * 1000 ** (k / 48) / step, from = Math.max(1, Math.floor(edge(i))), to = Math.max(from + 1, Math.ceil(Math.min(edge(i + 1), 2047))); let most = -120; for (let k = from; k < to; k++) most = Math.max(most, bins[k]); return Math.min(1, Math.max(0, (most + 13.5 + 3 * (i / 48 * 10 - 5.6) + 72) / 66)); }) });
    };
    return { ctx, node };
  }
  async function wire(el) {
    if (!sound?.on || wired.has(el) || !open(el)) return;
    try {
      kit ||= await (making ||= make()); if (kit.ctx.state !== 'running') await Promise.race([kit.ctx.resume(), new Promise(r => setTimeout(r, 800))]);
      if (kit.ctx.state !== 'running' || wired.has(el) || !open(el)) return; wired.add(el); kit.node.port.postMessage(TUNER.plan(sound)); kit.ctx.createMediaElementSource(el).connect(kit.node);
    } catch { making = null; tell('failed'); }
  }
  HTMLMediaElement.prototype.play = function (...a) {
    if (!players.has(this)) { players.add(this); this.addEventListener('playing', () => wire(this)); this.addEventListener('pause', () => { clearTimeout(rest); rest = setTimeout(() => { if (kit && !playing()) kit.ctx.suspend(); }, 8000); }); }
    clearTimeout(rest); if (kit && kit.ctx.state !== 'running') kit.ctx.resume(); wire(this); return play.apply(this, a);
  };
  addEventListener('message', e => {
    const word = e.source === top && e.data?.alunTone; if (!word) return;
    if (word.sound) { sound = word.sound; kit?.node.port.postMessage(TUNER.plan(sound)); if (sound.on) { making ||= make().then(k => kit = k, () => { making = null; tell('failed'); }); players.forEach(el => { if (!el.paused) wire(el); }); } }
    if ('watch' in word) watching = word.watch;
  });
  const TUNER = new Function(`${core};return TUNER`)();
  tell('hello');
})
