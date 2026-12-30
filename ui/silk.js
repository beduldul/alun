const glideBy = t => { const s = t * t * (3 - 2 * t), o = 1 - (1 - t) ** 3; return s + (o - s) * t; };
const easeBy = t => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t), LOOM = { half: 1.0246, dur: 1500, path: k => 1.72 * (2 * glideBy(k) - 1) + .85 * easeBy((k - .7) / .3) - .4 * easeBy(1 - k / .2) };
const SATIN = () => ({
  fold: `#version 300 es
${LOOM_HEAD}
out vec4 o;
float cloth(vec2 p){float t=uT*.16;vec2 q=mat2(.82,.57,-.57,.82)*p;q+=.55*vec2(ns(q*.7+t),ns(q*.7+9.-t));float a=q.x*1.55+1.5*ns(q*vec2(.35,.75)+vec2(t*.9,3.))+t*1.1;float f=sin(a*2.1)*.5+.5;float h=pow(f,1.7)*.95;float b=q.x*3.7+q.y*.7+2.4*ns(q*vec2(.6,.5)-t*.7)-t;h+=.26*pow(sin(b)*.5+.5,2.2);h+=.1*sin(q.x*8.4+q.y*1.1+4.*ns(q*.8+t)+t*2.);h+=.35*ns(q*.5+t*.4);return h;}
void main(){vec2 p=(gl_FragCoord.xy/uSize*2.-1.)*uHalf;float c=cloth(p+uPan),h=uAmp*c;
if(uBed.w>0.){vec2 q=max(abs(p-uBed.xy)-uBed.z,0.);h=mix(h,uAmp*(.3+.12*c),uBed.w*smoothstep(.42,0.,length(q)));}
for(int i=0;i<3;i++)if(uRing[i].w>0.){float d=(length(p-uRing[i].xy)-uRing[i].z)/.2;h+=uRing[i].w*exp(-d*d);}
vec2 k=p-uTouch.xy;h-=uTouch.z*.13*exp(-dot(k,k)*7.);
for(int i=0;i<3;i++)if(uFr[i].w>0.){float e=edge(p,i),a=dot(p,vec2(-uFr[i].y,uFr[i].x)),w=e>0.?.3:.46;h=mix(h,uFr[i].w*(.93+.07*sin(a*3.1+uT))+.1*uAmp*c,exp(-e*e/(w*w)));h+=uFr[i].w*.1*sin(e*11.+1.4*sin(a*1.7))*exp(-abs(e+.5)*2.6)*smoothstep(0.,-.3,e);}
o=vec4(h);}`,
  slope: `#version 300 es
${LOOM_HEAD}
uniform highp sampler2D uZ;out vec4 o;
void main(){ivec2 c=ivec2(gl_FragCoord.xy),m=ivec2(uSize)-1,a=max(c-1,0),b=min(c+1,m);vec2 e=vec2(b-a)*2.*uHalf/uSize;o=vec4(texelFetch(uZ,c,0).x,(texelFetch(uZ,ivec2(b.x,c.y),0).x-texelFetch(uZ,ivec2(a.x,c.y),0).x)/e.x,(texelFetch(uZ,ivec2(c.x,b.y),0).x-texelFetch(uZ,ivec2(c.x,a.y),0).x)/e.y,1.);}`,
  shade: `#version 300 es
${LOOM_HEAD}
uniform sampler2D uH;out vec4 o;
float Z(vec2 p){return textureLod(uH,p/uHalf*.5+.5,0.).x;}
void main(){vec2 p=(gl_FragCoord.xy/vec2(textureSize(uH,0)/2)*2.-1.)*uHalf;float z=Z(p),s=1.,t=.02,ao=0.;vec3 P=vec3(p,z),L=normalize(vec3(uKey.xy,uKey.z*1.15));
for(int i=0;i<8;i++){t*=1.62;vec3 q=P+L*t;s=min(s,.5+(q.z-Z(q.xy))/(t*.34));}
for(int i=0;i<5;i++){float a=float(i)*1.2566+.4;ao+=clamp((Z(p+vec2(cos(a),sin(a))*.13)-z)/.13,-.3,1.35);}
o=vec4(smoothstep(0.,1.,s),mix(smoothstep(-.35,1.05,z/max(uAmp,.05)),clamp(1.-ao/5.,0.,1.25),.55),0.,1.);}`,
  look: `#version 300 es
${LOOM_HEAD}
out vec4 o;uniform sampler2D uH,uWa,uWb,uS;const float D=4.11,F=.2493;
vec4 H(vec2 p){return textureLod(uH,p/uHalf*.5+.5,0.);}
float box(vec2 p,float r,float c){vec2 q=abs(p)-r+c;return length(max(q,0.))+min(max(q.x,q.y),0.)-c;}
float hemAt(float x,float a){return uHem+(.012+uSway)*sin(x*5.3*a+uT*1.7)+(.007+uSway*.5)*sin(x*11.*a-uT*2.3+1.);}
void main(){vec2 at=gl_FragCoord.xy/uRes;float hem=2.;if(uHem<9.){hem=hemAt(at.x,uRes.x/uRes.y)-at.y;if(hem<-.16){o=vec4(0);return;}}
vec3 ro=vec3(0,0,D),rd=normalize(vec3((gl_FragCoord.xy/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.)*F,-1.));
float za=uTop,N=clamp(ceil(length(rd.xy/rd.z)*36.),4.,18.),st=(za+.02)/N,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),h=za-st*j,ph=za;vec3 P;for(float i=0.;i<=N;i++){P=ro+rd*((D-h)/-rd.z);if(H(P.xy).x>h)break;ph=h;h-=st;}float lo=h,hi=ph;for(int i=0;i<5;i++){h=(lo+hi)*.5;P=ro+rd*((D-h)/-rd.z);if(H(P.xy).x>h)lo=h;else hi=h;}{vec3 A0=ro+rd*((D-lo)/-rd.z),B0=ro+rd*((D-hi)/-rd.z);float x=max(H(A0.xy).x-lo,0.),y=max(hi-H(B0.xy).x,0.);h=mix(lo,hi,x/max(x+y,1e-5));P=ro+rd*((D-h)/-rd.z);}
vec4 f=H(P.xy);P.z=f.x;vec3 v=-rd,n=normalize(vec3(-f.yz*1.72*mix(1.,.36/max(uAmp,.05),.5),1.));vec3 K2=normalize(vec3(.8,-.25,.5));
vec2 sa=textureLod(uS,P.xy/uHalf*.5+.5,0.).xy;float s1=sa.x,ao=sa.y;
vec3 T0=vec3(.82,-.57,0.),T=normalize(T0-n*dot(T0,n)),H1=normalize(uKey+v),H2=normalize(K2+v);float d=max(dot(n,uKey),0.)*.75*mix(.34,1.,s1)+.25*max(dot(n,K2),0.)+.06,th=dot(T,H1),s=pow(max(0.,1.-th*th),26.)*pow(max(dot(n,H1),0.),5.)*mix(.12,1.,s1),s2=pow(max(dot(n,H2),0.),16.);
vec3 A=uTone[0].rgb,B=uTone[1].rgb,B2=uTone[2].rgb,C=uTone[3].rgb,E=uTone[4].rgb;float swap=0.;for(int i=0;i<3;i++){float m=smoothstep(.11,-.11,edge(P.xy,i)+P.z*.1-.05);int k=i*5+5;A=mix(A,uTone[k].rgb,m);B=mix(B,uTone[k+1].rgb,m);B2=mix(B2,uTone[k+2].rgb,m);C=mix(C,uTone[k+3].rgb,m);E=mix(E,uTone[k+4].rgb,m);lumen=mix(lumen,LIT(k),m);swap=max(swap,m);}
B=mix(B,B2,smoothstep(-.55,.75,n.x*.8-n.y*.6));float body=(.32+1.05*d)*(.36+.64*ao);vec3 c=mix(A,B,smoothstep(.02,.95,d*1.05))*mix(body,mix(.72+.34*body,1.,.35),uLift)+C*s*mix(.62,.5,uLift)+C*s2*mix(.16,.12,uLift);float fz=pow(1.-max(dot(n,v),0.),3.5);c+=mix(B,C,.5)*fz*.16*ao*(1.-uLift);
if(uWove.x>0.){vec2 q=(P.xy+f.yz*.04-uMark.xy)/uMark.z;if(max(abs(q.x),abs(q.y))<1.){vec2 u=vec2(q.x,-q.y)*.5+.5;vec4 w=mix(texture(uWa,u)*vec4(1.,1.,1.,uWove.y),texture(uWb,u)*vec4(1.,1.,1.,uWove.z),uWove.w>0.?swap:1.);
float l=u.y*104.-sin(u.x*15.+u.y*9.)*.42-sin(u.x*6.3-u.y*14.)*.5,aa=fwidth(l)*.8,th=(.05+pow(w.a,.85)*.8)*.5,r=length(u-vec2(.5,.46)),on=smoothstep(th+aa,th-aa,abs(fract(l)-.5))*smoothstep(.0,.06,w.a+.02)*smoothstep(.52,.2,r);
vec3 T2=normalize(vec3(.57,.82,0.)-n*dot(vec3(.57,.82,0.),n));float t2=dot(T2,H1),s3=pow(max(0.,1.-t2*t2),14.)*pow(max(dot(n,H1),0.),3.);vec3 yarn=mix(mix(w.rgb,C,.5)*(.3+.95*d)+C*s3*.35,mix(w.rgb*.55,A*.42,.5)*(.55+.45*body),uLift);c=mix(c,yarn,on*uWove.x);}}
if(uBed.w>0.){float dz=max(.42-P.z,0.);vec2 q=P.xy+uKey.xy*.62/(uKey.z+.35)*dz-uBed.xy;float pe=.03+.24*dz,sh=smoothstep(pe,-pe,box(q,uBed.z,.02)+pe*.25)*.62;sh=max(sh,smoothstep(.55,-.1,box(P.xy-uBed.xy,uBed.z,.03))*.24);c=mix(c,A*mix(.25,.62,uLift),sh*uBed.w*mix(1.,.6,uLift));}
vec2 sc=gl_FragCoord.xy/uRes,vg=sc-.5;float lu=dot(c,vec3(.3,.59,.11)),le=dot(E,vec3(.3,.59,.11));c=mix(c,E*clamp(1.+(lu-le)/max(le,.02)*.3,.5,1.7),uCalm);c*=1.-mix(.42,.1,uLift)*dot(vg,vg);
c=max(c,0.);float top=mix(uLow,uHigh,smoothstep(.54,.8,sc.y)),kn=top*.45,li=max(dot(c,vec3(.2126,.7152,.0722)),1e-4);if(li>kn)c*=(kn+(top-kn)*(1.-exp((kn-li)/(top-kn))))/li;c=mix(c,.8+(1.-exp(-(c-.8)*5.))*.2,step(.8,c));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(hs(gl_FragCoord.xy+fract(uT))-.5)*.011;
if(uHem<9.){hem+=(P.z-.2)*.07;float px=1./uRes.y,on=smoothstep(-px,px,hem),roll=clamp(hem/.011,0.,1.),lip=sin(roll*3.1416),seam=exp(-pow((hem-.0125)/.0022,2.)),stitch=smoothstep(.35,.5,abs(fract(at.x*uRes.x/uRes.y*46.)-.5))*exp(-pow((hem-.021)/.0011,2.));c=c*(1.-.38*seam)+c*lip*mix(.9,.12,uLift)*step(hem,.011);c=mix(c,c*mix(1.7,.8,uLift)+.03*(1.-uLift),stitch*.6);float dark=mix(.42,.3,uLift)*exp(min(hem,0.)*26.)*smoothstep(-.16,-.05,hem);vec3 gloom=pow(uTone[0].rgb,vec3(1./2.2))*mix(.25,.62,uLift);o=vec4(mix(gloom*dark,clamp(c,0.,1.),on),mix(dark,1.,on));return;}
o=vec4(c,1.);}`,
});
const weave = (canvas, first, tell, apart) => {
  const craft = GROUNDS[first.kind], DEPTH = craft ? 0 : .3, gl = canvas.getContext('webgl2', { alpha: !!first.sheet, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return tell('plain');
  gl.bindVertexArray(gl.createVertexArray()); const VERT = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
  const build = (frag, vert = VERT) => {
    const key = vert + frag, had = gl.made?.get(key), p = had || gl.createProgram(); if (!had) { for (const [t, s] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); }
    if (first.dry) { gl.made.set(key, p); return p; } if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([...gl.getAttachedShaders(p)].map(h => gl.getShaderInfoLog(h)).join(''));
    const own = gl.getUniformBlockIndex(p, 'Loom'); if (own < 9) gl.uniformBlockBinding(p, own, 0); gl.useProgram(p); ['uZ', 'uH', 'uWa', 'uWb', 'uS'].forEach((n, i) => { const at = gl.getUniformLocation(p, n); if (at) gl.uniform1i(at, Math.max(0, i - 1)); }); return p;
  };
  let cut = null; const crop = on => { if (!cut) return; if (!on) return gl.disable(gl.SCISSOR_TEST); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(canvas.height * (1 - cut[1])), canvas.width, Math.ceil(canvas.height * (cut[1] - cut[0])) + 1); };
  const kit = { gl,
    prog(pre, frag, vert) {
      if (frag == null) [pre, frag] = ['', pre]; const head = `#version 300 es\n${pre}`, p = build(`${head}${GROUNDS.head}out vec4 o;\n${frag}`, vert && `${head}#define VERT\n${GROUNDS.head}${vert}`), at = {}; if (first.dry) return { p, at: () => null }; gl.uniform1i(gl.getUniformLocation(p, 'uWa'), 6); gl.uniform1i(gl.getUniformLocation(p, 'uWb'), 7); return { p, at: n => at[n] ??= gl.getUniformLocation(p, n) };
    },
    tex(w, h, kind = gl.RGBA16F, how = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) { const f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); return { t: plane(null, f, w, h, kind, how, wrap), f, w, h }; },
    drop(t) { if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } },
    use(p, to, maps = {}, nums = {}) { crop(!to); gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); const w = to ? to.w : canvas.width, h = to ? to.h : canvas.height; gl.viewport(0, 0, w, h); gl.uniform2f(p.at('uAt'), w, h); let i = 0; for (const n in maps) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, maps[n].t); gl.uniform1i(p.at(n), i++); } for (const n in nums) { const v = [].concat(nums[n]); gl[`uniform${v.length}f`](p.at(n), ...v); } },
    pass(...a) { kit.use(...a); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    get wide() { return Math.max(canvas.width, canvas.height); }, box(big) { const r = canvas.width / canvas.height; return r > 1 ? [big, Math.max(2, Math.round(big / r))] : [Math.max(2, Math.round(big * r)), big]; },
  };
  const data = new Float32Array(148), block = gl.createBuffer(); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, block); gl.bufferData(gl.UNIFORM_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const hf = gl.createFramebuffer(), mf = gl.createFramebuffer(), sf = gl.createFramebuffer(); let high, map, dim, mw = 0, mh = 0;
  const plane = (old, to, w, h, kind, how, wrap = gl.CLAMP_TO_EDGE) => { if (old) gl.deleteTexture(old); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, how); for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, wrap); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return t; };
  let fold, bend, shade, look, ground; try { if (craft) ground = craft.make(kit); else { const satin = SATIN(); [fold, bend, shade, look] = [satin.fold, satin.slope, satin.shade, satin.look].map(f => build(f)); } } catch (e) { console.error(e); return tell('plain'); }
  if (first.dry) return; const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), near = (a, b, dt, by) => a + (b - a) * (1 - Math.exp(-dt / by));
  let W = first.w, HH = first.h, dots = first.dots, quiet = first.quiet, asleep = first.asleep, held = false, mute = false, away = false, time = first.time ?? 40, tide = 1, ebb = 1, last = 0, raf = 0, due = 0, drawn = 0, shown = 0, up = false;
  const EASY = ['calm', 'amp', 'lift', 'high', 'low', 'calm2', 'high2', 'low2', 'weave', 'bed'], twin = o => ({ ...o, ...Object.fromEntries(['calm', 'high', 'low'].filter(k => k in o && !(k + '2' in o)).map(k => [k + '2', o[k]])) }), FAST = 1000 / 120, FLOOR = .45, FULL = first.full || 1; let scale = FULL, slow = 1, until = 3, costs = [], easy = 0, hard = 0, wait = 1, busy = 0;
  const timed = apart && !(self.requestAnimationFrame && /Chrome\//.test(navigator.userAgent)), beats = []; let step = FAST, ticked = 0, fresh = true;
  const keepTime = now => { const gap = now - ticked; ticked = now; if (gap < 2 || gap > 34) return; beats.push(gap); if (beats.length > 9) beats.shift(); step = [...beats].sort((a, b) => a - b)[beats.length >> 1]; };
  const base = Float32Array.from(first.tones), aim = Float32Array.from(first.tones), fronts = [], late = [], rings = [], view = { ...Object.fromEntries(Object.entries(twin(first)).filter(([k]) => EASY.includes(k))), pace: first.pace, weave: first.weave || 0, bed: 0 }, lamp = v => [v, ...['calm', 'high', 'low'].map(k => mix(view[k], view[k + '2'], v))], want = { ...view }, bed = [0, 0, .3], nest = [0, 0, .3];
  let spin = first.spin || 0, kick = 0, fitted = '', clock = typeof document === 'undefined' ? Infinity : 0; const music = { low: 0, high: 0, toLow: 0, toHigh: 0, swell: 0, drift: 0 };
  const none = gl.createTexture(), marks = new Map(); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let mark = first.mark ?? null, wasMark = null, hem = first.sheet ? first.hem ?? -.3 : 9, sway = 0; const born = k => { const m = marks.get(k); return m ? quiet ? 1 : clamp((performance.now() - m.at) / 900) : 0; };
  const touch = { x: 0, y: 0, z: 0, to: 0, tx: 0, ty: 0 }, light = { x: 0, y: 0 };
  const world = (x, y, z = 0) => { const v = (4.11 - z) * .2493; return [(x / W * 2 - 1) * W / HH * v, (1 - y / HH * 2) * v]; };
  const size = () => {
    const s = Math.min(scale, dots), w = Math.max(2, Math.round(W * s)), h = Math.max(2, Math.round(HH * s)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (craft) { mw = w; mh = h; if (fitted !== w + 'x' + h) { fitted = w + 'x' + h; ground.size?.(); } return; } const r = W / HH, big = clamp(Math.round(Math.max(w, h) / 3), 512, 1024), nw = r > 1 ? big : Math.round(big * r), nh = r > 1 ? Math.round(big / r) : big; if (nw !== mw || nh !== mh) { mw = nw; mh = nh; high = plane(high, hf, mw, mh, gl.R32F, gl.NEAREST); map = plane(map, mf, mw, mh, gl.RGBA16F, gl.LINEAR); dim = plane(dim, sf, mw >> 1, mh >> 1, gl.RG16F, gl.LINEAR); }
  };
  const pace = () => FAST * (away || want.pace < .4 && view.pace < .4 ? 2 : 1);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const weigh = cost => {
    costs.push(cost); if (costs.length < 3) { until = 1; return; } const real = Math.min(...costs), room = Math.max(pace(), step) * slow; costs = []; until = Math.round(5000 / room);
    const next = goal => clamp(scale * Math.sqrt(goal / real), FLOOR, FULL);
    const up = Math.min(FULL, scale * 1.2), roomy = slow < 3 && scale < FULL ? real * (up / scale) ** 2 < room * .42 : real < room * .24;
    if (real > room * .6 && shown > 600 && !hard++) until = Math.round(1200 / room);
    else if (real > room * .6) { easy = hard = 0; if (craft && slow < 2 && scale > .72) scale = Math.max(.72, next(room * .42)); else if (slow < 2) slow = 2; else if (scale > FLOOR) scale = next(room * .4); else slow = 4; wait = Math.min(30, wait * 2); size(); }
    else { hard = 0; if (roomy && ++easy > wait) { easy = 0; if (slow > 2) slow = 2; else if (scale < FULL) { scale = up; size(); } else if (slow > 1) slow = 1; } }
    tell('info', { shown, scale, slow, cost: real, time });
  };
  const torn = () => gl.isContextLost() || gl.getError() !== gl.NO_ERROR, draw = now => { if (!timed) keepTime(now); frame(now); again(); };
  const frame = now => {
    const gap = quiet || busy > now ? FAST : pace() * slow; if (now - drawn < gap - Math.min(FAST, step) * .5 && !held) return; drawn = now; fresh = false;
    const dt = Math.max(1, Math.min(60, now - last || 16)), test = --until <= 0; last = now; let from = 0; if (test) { sync(); from = performance.now(); }
    const g = quiet ? 1e9 : dt; for (const k of EASY) view[k] = near(view[k], want[k], g, k === 'bed' ? 170 : 300); for (let i = 0; i < 3; i++) bed[i] = near(bed[i], nest[i], g, 150); view.pace = near(view.pace, want.pace, g, 900); if (first.sheet) time = 40 + Date.now() % 36e5 / 1700; else if (!quiet) { ebb = time > 3600 ? -1 : time < 40 ? 1 : ebb; tide = near(tide, ebb, dt, 2500); time += dt / 1000 * view.pace * tide; }
    for (let i = 0; i < 15; i++) base[i] = near(base[i], aim[i], g, 240); for (const f of fronts) { f.lift = near(f.lift, f.aim[1], g, 300); for (let i = 0; i < 15; i++) f.tones[i] = near(f.tones[i], f.aim[0][i], g, 240); }
    touch.x = near(touch.x, touch.tx, g, 110); touch.y = near(touch.y, touch.ty, g, 110); touch.z = near(touch.z, touch.to, g, 320); touch.to *= Math.exp(-dt / 700); light.x = near(light.x, touch.tx * .1, g, 500); light.y = near(light.y, touch.ty * .1, g, 500); if (craft) { for (const [k, to] of [['low', music.toLow], ['high', music.toHigh]]) { music[k] = quiet ? 0 : near(music[k], to, dt, to > music[k] ? 85 : 360); } music.drift += (12 * (music.low - music.swell) - 7 * music.drift) * dt / 1000; music.swell = quiet ? 0 : music.swell + music.drift * dt / 1000; music.toLow *= Math.exp(-dt / 160); music.toHigh *= Math.exp(-dt / 160); kick *= Math.exp(-dt / 520); if (!quiet) spin = (spin + dt / 1000 * (.42 * clamp((view.pace - .35) / .65) + kick)) % (Math.PI * 200); }
    const fr = new Float32Array(12), ph = new Float32Array(3), tones = new Float32Array(60); let top = 0;
    for (let i = fronts.length; i--;) if (fronts[i].at + fronts[i].dur < now || quiet) { const f = fronts[i]; fronts.splice(0, i + 1); base.set(f.tones); aim.set(f.aim[0]); view.lift = f.lift; want.lift = f.aim[1]; wasMark = f.mark; if (!fronts.length) mark = f.mark; if (late.length) begin({ ...late.pop(), at: now }); break; }
    tones.set(base); for (let i = 0; i < 3; i++) { const f = fronts[i], o = i * 4; if (!f) { fr.set([0, 1, -99, 0], o); tones.set(base, 15 + i * 15); continue; } const k = clamp((now - f.at) / f.dur), z = LOOM.path(k), swell = Math.max(0, Math.sin(k * Math.PI)), lift = f.high * swell ** .35 * easeBy(swell / .2); fr.set([0, f.way, z, k > 0 && k < 1 ? lift : 0], o); ph[i] = f.phase + (now - f.at) / 1000; tones.set(f.tones, 15 + i * 15); top = Math.max(top, fr[o + 3]); }
    const rg = new Float32Array(12); for (let i = rings.length; i--;) { const r = rings[i]; r.age += dt / 1000; if (r.age > 2.4) rings.splice(i, 1); } rings.slice(-3).forEach((r, i) => rg.set([r.x, r.y, .05 + r.age * 1.2, .075 * Math.exp(-r.age * 1.8) * Math.min(1, r.age * 9)], i * 4));
    const ratio = W / HH, key = [-.55 + .07 * Math.sin(time * .35) + light.x, .62 + light.y, .62], kl = Math.hypot(...key), wide = Math.max(W * .74, HH * 1.12), [mx, my] = world(W * 1.07 - wide / 2, HH * .46, DEPTH / 3), one = fronts.length ? wasMark : mark, two = fronts.length ? fronts.at(-1).mark : mark;
    data.set(fr, 0); data.set(rg, 12); for (let i = 0; i < 20; i++) data.set(tones.subarray(i * 3, i * 3 + 3), 24 + i * 4);
    const lamp0 = lamp(view.lift); for (let i = 0; i < 3; i++) { const l = fronts[i] ? lamp(fronts[i].lift) : lamp0; for (let j = 0; j < 4; j++) data[47 + i * 20 + j * 4] = l[j] - lamp0[j]; }
    data.set([...ph, time, ...bed, view.bed > .004 ? view.bed : 0, touch.x, touch.y, quiet ? 0 : touch.z, 0, ...key.map(v => v / kl), light.x, ratio * 1.12 + .12, 1.18, time * .03, time * .012 - (first.sheet ? hem * 2.05 : 0), mw, mh, canvas.width, canvas.height, view.amp, .18 + view.amp * 1.75 + top * 1.15, ...lamp0, hem, sway, mx, my, wide / HH * (4.11 - DEPTH / 3) * .2493, 0, view.weave > .004 && (born(one) || born(two)) ? view.weave : 0, born(one), born(two), fronts.length, spin, music.low, music.high, music.swell], 104);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data); crop(false);
    if (craft) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, marks.get(one)?.t || none); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, marks.get(two)?.t || none); kit.pair = [marks.get(one)?.t || none, marks.get(two)?.t || none]; ground.draw(view.weave > .004); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, hf); gl.viewport(0, 0, mw, mh); gl.useProgram(fold); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mf); gl.useProgram(bend); gl.bindTexture(gl.TEXTURE_2D, high); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, map);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.viewport(0, 0, mw >> 1, mh >> 1); gl.useProgram(shade); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); crop(true); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(look); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dim); gl.activeTexture(gl.TEXTURE0); if (view.weave > .004) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, marks.get(one)?.t || none); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, marks.get(two)?.t || none); gl.activeTexture(gl.TEXTURE0); } gl.drawArrays(gl.TRIANGLES, 0, 3); }
    shown++; if (!up) { up = true; if (torn()) { held = true; return tell('plain'); } tell('up'); } if (test) { sync(); const done = performance.now(); sync(); weigh(Math.max(.1, done - from - (performance.now() - done))); }
  };
  const begin = f => { if (!quiet) kick = 4.6; if (!fronts.length) wasMark = mark; fronts.push(f); busy = Math.max(busy, performance.now() + f.dur + 400); };
  const settled = () => !fresh && (first.sheet && hem < -.24 && shown > 1 || quiet && EASY.every(k => Math.abs(view[k] - want[k]) < .001) && base.every((v, i) => Math.abs(v - aim[i]) < 1e-4) && !fronts.length && !late.length && kick < .01);
  let tap = null; const again = () => { raf = 0; if (held || asleep || mute || settled()) return; if (!timed) { raf = requestAnimationFrame(draw); return; } due += Math.max(busy > due || quiet ? FAST : pace() * slow, tap ? tap[1] : 0); if (tap) { const [at, step] = tap, off = ((due - at) % step + step * 1.5) % step - step / 2; due -= clamp(off, -1.5, 1.5); } raf = setTimeout(tick, Math.max(0, due - performance.now())); };
  const tick = () => { const now = performance.now(); if (now - due > 40) due = now; draw(due); };
  const wake = (soon = 0) => { fresh = true; if (soon) busy = Math.max(busy, performance.now() + soon); if (held || asleep || mute) return; if (raf && !(soon && timed)) return; if (raf) clearTimeout(raf); last ||= performance.now(); if (!raf) last = performance.now(); due = performance.now(); raf = timed ? setTimeout(tick) : requestAnimationFrame(draw); };
  let ended = false; canvas.addEventListener('webglcontextlost', e => { if (ended) return; e.preventDefault(); held = true; tell('lost'); });
  size(); wake();
  return {
    size: (w, h, d) => { W = w; HH = h; dots = d; size(); wake(400); }, quiet: v => { quiet = v; wake(400); }, away: v => { away = v; }, hush: v => { mute = v; if (v && raf) { timed ? clearTimeout(raf) : cancelAnimationFrame(raf); raf = 0; } wake(); }, asleep: v => { asleep = v; if (v && raf) { timed ? clearTimeout(raf) : cancelAnimationFrame(raf); raf = 0; } wake(); },
    dye: (tones, lift, key) => { const f = late[0] || fronts.at(-1); if (f) { f.aim = [Float32Array.from(tones), lift]; f.mark = key; } else { want.lift = lift; aim.set(tones); mark = key; } wake(500); },
    mark: (key, px, n) => { if (marks.has(key)) return; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); marks.set(key, { t, at: performance.now() }); for (const [old, m] of [...marks]) { if (marks.size < 5) break; if ([key, mark, wasMark, ...fronts.concat(late).map(f => f.mark)].includes(old)) continue; gl.deleteTexture(m.t); marks.delete(old); tell('gone', old); } wake(1000); }, view: o => { Object.assign(want, twin(o)); wake(700); },
    wave: (tones, lift, way, at, dur, phase, key) => { const f = { tones: Float32Array.from(tones), lift, aim: [Float32Array.from(tones), lift], way, at: Math.max(at + clock, performance.now() - 120), dur, phase, mark: key, high: .82 }; if (fronts.length < 3) begin(f); else late[0] = f; wake(dur + 400); },
    bed: (x, y, w) => { if (w) { const [a, b] = world(x, y, DEPTH); nest.splice(0, 3, a, b, w / HH * (4.11 - DEPTH) * .2493); if (view.bed < .02) bed.splice(0, 3, ...nest); want.bed = 1; } else want.bed = 0; wake(900); },
    move: (x, y) => { const [a, b] = world(x, y), d = Math.hypot(a - touch.tx, b - touch.ty); touch.tx = a; touch.ty = b; touch.to = Math.min(.8, touch.to + d * .9); wake(500); }, ripple: (x, y) => { const [a, b] = world(x, y); rings.push({ x: a, y: b, age: 0 }); if (rings.length > 3) rings.shift(); kick = Math.max(kick, 1.4); wake(1600); },
    shoot: o => { W = o.w; HH = o.h; Object.assign(view, { bed: 0, weave: 0 }, twin(o.view)); Object.assign(want, view); base.set(o.tones); aim.set(o.tones); time = o.time; spin = o.time * .42; quiet = true; scale = FULL; until = 1e9; drawn = -1e9; size(); frame(performance.now()); return canvas; }, torn,
    meet: at => { clock = Math.min(clock, performance.now() - at); }, tap: (at, step) => { tap = [at + clock, step]; }, trust: ms => { costs = []; until = Math.max(until, Math.round(ms / FAST)); }, beat: (low, high) => { music.toLow = low; music.toHigh = high; }, hem: (at, by) => { hem = at; sway = by; wake(200); }, trim: (...at) => { cut = at; wake(200); },
    end: () => { ended = held = true; clearTimeout(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
};
const warm = async (canvas, first) => {
  const gl = canvas.getContext('webgl2', { alpha: !!first.sheet, antialias: false, depth: false, powerPreference: 'low-power' }), slow = gl?.getExtension('KHR_parallel_shader_compile'); if (!slow || gl.made) return;
  gl.made = new Map(); weave(canvas, { ...first, dry: true }, () => {}, false); gl.flush(); for (let i = 0; i < 160 && !gl.isContextLost() && [...gl.made.values()].some(p => !gl.getProgramParameter(p, slow.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 25));
};
const snap = (canvas, o, apart) => { const loom = weave(canvas, { ...o, dots: 1, quiet: true, asleep: true, pace: 0 }, () => {}, apart); if (!loom) return null; if (o.plate) loom.mark('m', ...o.plate); loom.shoot(o); if (loom.torn()) { loom.end(); return null; } return [canvas, loom.end]; };
const silk = typeof document === 'undefined' ? null : (() => {
  const file = document.currentScript.src, root = document.documentElement; let canvas = null, port = null, end = null, queue = [], worn = '', tones = null, lift = 0, rested = '', mood = null, born = 0, info = {}, worn0 = '', glass = null, refused = false;
  const lin = (l, c, h) => { const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180), L = (l + .3963377774 * a + .2158037573 * b) ** 3, M = (l - .1055613458 * a - .0638541728 * b) ** 3, N = (l - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * L - 3.3077115913 * M + .2309699292 * N, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * N, -.0041960863 * L - .7034186147 * M + 1.707614701 * N].map(v => Math.max(0, v)); };
  const beside = (a, b, most) => ({ ...b, h: a.h + Math.max(-most, Math.min(most, (b.h - a.h + 540) % 360 - 180)) });
  function vivid(c, kind) { const a = c.star || { c: c.c, h: c.h }, b = beside(a, c.side || a, 35), o = (l, q, m) => lin(l, Math.min(m, q.c * 1.7), q.h); return (GROUNDS[kind] ? [o(.36, a, .13), o(.61, a, .2), o(.67, b, .19), o(.88, b, .11), o(.55, a, .17)] : [o(.36, a, .12), o(.6, a, .18), o(.64, b, .17), o(.95, b, .05), o(.56, a, .16)]).flat(); }
  let booth = null, made = '', resting = 0; const prints = new Map();
  const clear = () => { booth?.end(); booth = null; prints.clear(); };
  const kindNow = () => GROUNDS[SET.ground]?.make ? SET.ground : 'silk';
  function shoot(c, tone, w, h, scale = 1, kind = kindNow(), ease = 0) {
    const day = tone === 'day', W = Math.round(w * scale), H = Math.round(h * scale), key = [keyOf(c, day), tone, W, H, kind, ease].join(), had = prints.get(key); clearTimeout(resting); resting = setTimeout(clear, 40000); if (had) return had;
    if (made !== kind) { booth?.end(); booth = null; made = kind; } booth ??= weave(document.createElement('canvas'), { kind, w: W, h: H, dots: 1, quiet: true, asleep: true, tones: new Float32Array(15), lift: 0, calm: 0, amp: .4, pace: 0, high: 4, low: 4 }, () => {}, false); if (!booth) return null;
    const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(booth.shoot({ w: W, h: H, tones: tone === 'bold' ? vivid(c, kind) : dyes(c, day, kind), time: 61.5 + w / h * 3, view: booked(tone, kind, ease) }), 0, 0);
    prints.set(key, out); if (prints.size > 14) prints.delete(prints.keys().next().value); return out;
  }
  function film(c, tone, w, h, ease = 0) {
    const kind = kindNow(), day = tone === 'day', loom = weave(document.createElement('canvas'), { kind, w: 270, h: 480, dots: 1, quiet: true, asleep: true, tones: new Float32Array(15), lift: 0, calm: 0, amp: .4, pace: 0, high: 4, low: 4 }, () => {}, false); if (!loom) return null;
    const o = { tones: tone === 'bold' ? vivid(c, kind) : dyes(c, day, kind), view: booked(tone, kind, ease) }; return { fit: k => Object.assign(o, { w: Math.round(w * k), h: Math.round(h * k) }), at: t => loom.shoot({ ...o, time: 61.5 + w / h * 3 + t * 1.15 }), end: loom.end };
  }
  const booked = (tone, kind, ease = 0) => { const day = tone === 'day', dim = tone === 'dim', hush = GROUNDS[kind] ? Math.max(ease, GROUNDS[kind].hush * (dim || day ? .9 : .5)) : 0, soften = v => v + (1 - v) * hush; return { calm: soften(dim ? .16 : day ? .06 : .02), amp: .42, lift: day ? 1 : tone === 'bold' ? GROUNDS[kind] ? .08 : .3 : 0, high: day ? 4 : tone === 'bold' ? .42 : dim ? .1 : .3, low: day ? 4 : tone === 'bold' ? .3 : dim ? .09 : .13 }; };
  function dip(c, day) {
    const flat = { c: c.c, h: c.h }, p = c.star || flat, q = c.side || { ...flat, h: c.h2 }, [a, z] = q.c > p.c * 1.25 ? [q, p] : [p, q], apart = Math.abs((z.h - a.h + 540) % 360 - 180), b = apart > 96 ? { h: z.h, c: Math.min(Math.max(z.c, a.c * .5), a.c) * .82 } : { ...beside(a, z, 58), c: Math.max(z.c, a.c * .72) }, full = Math.min(1, a.c / .06), warm = h => { const d = (h + 360) % 360; return d > 72 && d < 118 ? 72 + (d - 72) * .22 : d > 118 && d < 132 ? 82 + (d - 118) * 3.6 : d; }, o = (l, s, k, top) => lin(l, Math.min(top, s.c * k * full), warm(s.h));
    return (day ? [o(.72, a, 1.15, .12), o(.86, a, 1.1, .11), o(.89, b, 1.1, .1), o(.985, b, .3, .02), o(.925, a, .7, .055)] : [o(.17, a, 1.05, .08), o(.45, a, 1.5, .18), o(.54, b, 1.45, .175), o(.88, b, 1.05, .12), o(.235, a, 1, .085)]).flat();
  }
  function dyes(c, day, kind = kindNow()) {
    if (kind !== 'silk') return dip(c, day);
    const flat = { l: day ? .85 : .3, c: c.c, h: c.h }, one = c.base || flat, star = c.star || flat, side = beside(star, c.side || { ...flat, h: c.h2 }, 75), o = (l, s, k, top) => lin(l, Math.min(top, s.c * k * (!day && s.h > 55 && s.h < 125 ? .55 : 1)), s.h), dim = .2 + Math.min(.6, one.l) * .1, rich = Math.min(1, Math.max(star.c, side.c * .7) / .07) * .13;
    return (day ? [o(.75, star, .95, .1), o(.895, star, .72, .08), o(.905, side, .82, .09), o(.995, one, .15, .01), o(.925, one, .55, .055)] : [o(.16, star, .85, .06), o(.3 + rich, star, 1.12, .155), o(.34 + rich, side, 1.12, .155), o(.88, side, .8, .1), o(dim, one, .85, .08)]).flat();
  }
  const send = (...m) => port ? port(m) : queue.push(m), measure = () => [innerWidth, innerHeight, devicePixelRatio || 1], room = () => {
    const bare = $('.app').classList.contains('wordless'), made = GROUNDS[kindNow()], [calmly, sunny, amp, high, low, woven] = S.stage ? S.sing ? [.14, .19, .38, .15, .12, bare ? .75 : .3] : [0, .06, .42, .36, made ? .24 : .12, .5] : [.24, .4, .33, .085, .08, 0], hush = made ? made.hush * (S.stage ? S.sing ? .5 : 0 : 1) : 0, ease = v => v + (1 - v) * hush;
    return { calm: ease(calmly), calm2: ease(sunny), amp, high, low, high2: 4, low2: 4, weave: made && woven ? made.art[S.sing ? bare ? 1 : 0 : 2] : woven };
  }, feel = () => ({ ...room(), pace: S.playing ? 1 : .35 });
  const first = () => { const [w, h, dots] = measure(); return { kind: worn0 = kindNow(), w, h, dots, quiet: calm.matches, asleep: document.hidden, tones, lift, mark: worn, ...feel() }; };
  const open = (go, off) => { port = go; end = off; queue.splice(0).forEach(m => port(m)); };
  let live = false; const veil = (from, to, how) => glass ? $('.seas').animate([{ opacity: 1 - from }, { opacity: 1 - to }], how) : canvas.animate([{ opacity: from }, { opacity: to }], how), seen = () => glass ? 1 - getComputedStyle($('.seas')).opacity : getComputedStyle(canvas).opacity;
  const rise = (from, ms) => { const c = canvas; live = true; c.style.opacity = ''; veil(from, 1, { duration: calm.matches ? 1 : ms, easing: 'ease-out', fill: 'backwards' }).finished.then(() => c === canvas && !leaving && root.classList.add('woven'), () => {}); };
  function hear(k, v) {
    if (k === 'info') info = v; if (k === 'gone') stitched.delete(v); if (k === 'up' && canvas) { retire(720); if (glass?.over) { const c = canvas; live = true; Promise.allSettled($('.seas').getAnimations().map(a => a.finished)).then(() => c === canvas && !leaving && root.classList.add('woven')); } else rise(0, 700); listen(); }
    if (k === 'lost' && canvas) { const again = performance.now() - born > 20000; shut(); again ? open0() : hear('plain'); }
    if (k === 'plain') { shut(); SET.ground = 'sea'; dress(); toast('This computer can’t draw that background, so Alun keeps the sea'); }
  }
  const here = async c => { await warm(c, first()); if (canvas !== c) return; const loom = weave(c, first(), (...m) => canvas === c && hear(...m), false); if (loom) open(([k, ...v]) => loom[k](...v), () => loom.end()); };
  const RATES = [60, 75, 90, 100, 120, 144, 165, 240].map(r => 1000 / r), listen = () => {
    if (hearing || glass || !port || !canvas || document.hidden || calm.matches) return; const l = [], look = t => {
      if (l.push(t) < 13) return requestAnimationFrame(look); hearing = false; const gaps = l.slice(1).map((x, i) => x - l[i]).sort((a, b) => a - b), step = RATES.reduce((a, b) => Math.abs(b - gaps[6]) < Math.abs(a - gaps[6]) ? b : a); if (gaps.filter(g => Math.abs(g - step) < 1.7).length < 11) { clearTimeout(anew); anew = setTimeout(listen, 400); return; }
      const off = l.map(x => { const d = (x - t) / step; return (d - Math.round(d)) * step; }).sort((a, b) => a - b); send('tap', t + off[4] + 4.5, step);
    }; hearing = true; requestAnimationFrame(look);
  }; let hearing = /Chrome\//.test(navigator.userAgent), anew = 0; setInterval(listen, 2000);
  let retired = []; const retire = (ms = 0) => { const l = retired; retired = []; if (l.length) setTimeout(() => l.forEach(f => f()), ms); };
  async function pour(c) {
    const over = !!glass?.tell, mine = () => canvas === c; let loom = glass = { over };
    try { loom = await METAL.pour(first(), { over, gone: k => mine() && hear('gone', k) }); } catch (e) { console.error(e); if (!mine()) return; refused = true; glass = null; queue = queue.filter(m => m[0] !== 'weave'); stitched.clear(); root.classList.remove('glass'); c.remove(); canvas = null; return open0(); }
    if (!mine()) return loom.stop(); glass = loom; info = { shown: 9, scale: 1, slow: 1, cost: 0 }; root.classList.add('glass'); open(([k, ...v]) => loom.tell(k, ...v), loom.stop); hear('up');
  }
  function open0() {
    const poured = window.METAL?.able && !refused; canvas = document.createElement(poured ? 'div' : 'canvas'); canvas.className = 'silk'; canvas.style.opacity = 0; $('.seas').append(canvas); born = performance.now(); const c = canvas, mine = () => canvas === c; if (poured) return void pour(c); glass = null;
    if (!window.Worker || !window.OffscreenCanvas || !c.transferControlToOffscreen) return here(c);
    let tries = 0; (function begin() {
      const w = new Worker(file), late = setTimeout(() => local(), 5000), local = again => { clearTimeout(late); w.terminate(); if (!mine() || port) return; if (again && ++tries < 3) setTimeout(() => mine() && !port && begin(), 250 * tries); else here(c); }; end = () => { clearTimeout(late); w.terminate(); };
      w.onerror = () => local(true); w.onmessage = ({ data: [k, v] }) => { if (!mine()) return; if (k !== 'able') return hear(k, v); if (!v) return local(); clearTimeout(late); const o = c.transferControlToOffscreen(); w.postMessage(['canvas', o, first()], [o]); open(m => w.postMessage(['at', performance.now(), ...m]), () => { w.postMessage(['end']); setTimeout(() => w.terminate(), 200); }); };
    })();
  }
  function shut() { retire(); leaving = null; live = false; root.classList.remove('woven', 'glass'); glass = null; end?.(); port = end = null; queue = []; rested = ''; mood = null; stitched.clear(); canvas?.remove(); canvas = null; }
  const stitched = new Set();
  const LARGE = 512; let print = null; const proof = (c, fine) => print?.c === c && print.hd === c.hd && print.fine === fine ? print.made : (print = { c, hd: c.hd, fine, made: wrought('cover_plate', c, { fine }).then(l => [new Uint8Array(l), fine ? LARGE : ETCH]) }).made;
  async function stitch() {
    const c = nowCover(), key = keyOf(c, isDay()), fine = !!GROUNDS[worn0]; if (stitched.has(key) || !c.src) return; stitched.add(key); soon(fine); if (glass) return send('weave', key, c, fine);
    try { const [px, n] = await proof(c, fine); if (canvas && stitched.has(key)) send('mark', key, px, n); } catch { print = null; stitched.delete(key); }
  }
  const keyOf = (c, day) => [day, c.src, c.h, c.c, c.base?.h, c.star?.h, c.star?.c, c.side?.h].join();
  const learn = (c, day) => { worn = keyOf(c, day); tones = dyes(c, day); lift = day ? 1 : 0; panes.forEach(p => p.wear(c, day)); };
  let leaving = null;
  function dress() {
    const on = SET.ground !== 'sea'; root.dataset.ground = on ? kindNow() : 'sea';
    if (on && canvas && worn0 !== kindNow()) { leaving = null; const c = canvas, stop = end, alone = live; live = false; canvas = null; port = end = null; queue = []; rested = ''; mood = null; stitched.clear(); learn(nowCover(), isDay()); retired.push(() => { stop?.(); c.remove(); }); if (!alone) retire(); open0(); setTimeout(() => api.settle(), 60); return; }
    if (on && leaving) { const was = seen(); leaving.cancel(); leaving = null; rise(was, 300); return; }
    if (on === !!canvas) return; if (on) { learn(nowCover(), isDay()); open0(); } else if (leaving) return; else if (live && !calm.matches) { const c = canvas, was = seen(), gone = leaving = veil(was, 0, { duration: 500, fill: 'forwards' }); root.classList.remove('woven'); brew(sea, $('.seas').coat); gone.finished.then(() => { if (leaving === gone) leaving = null; if (c === canvas && SET.ground === 'sea') shut(); gone.cancel(); }, () => {}); } else shut();
  }
  addEventListener('resize', () => { if (!canvas) return; send('size', ...measure()); rested = ''; setTimeout(api.settle, 60); }); document.addEventListener('visibilitychange', () => canvas && send('asleep', document.hidden)); for (const ev of ['focus', 'blur']) addEventListener(ev, () => canvas && send('away', !document.hasFocus()));
  let moved = 0; document.addEventListener('pointermove', e => { if (!canvas || calm.matches || e.timeStamp - moved < 24) return; moved = e.timeStamp; send('move', e.clientX, e.clientY); }, { passive: true });
  let rolled = 0; document.addEventListener('scroll', e => { if (!canvas || calm.matches || e.timeStamp - rolled < 300) return; rolled = e.timeStamp; send('view', {}); }, { passive: true, capture: true });
  document.addEventListener('pointerdown', e => { if (canvas && !calm.matches && e.target.closest('.main-play,.pp,[data-act^="play:"]')) send('ripple', e.clientX, e.clientY); });
  function sheet(cloth, hem) {
    const c = document.createElement('canvas'), [w, h, dots] = measure(), day = cloth.lift > .5; c.className = 'sheet'; let lost = false;
    const loom = weave(c, { kind: cloth.kind, w, h, dots, quiet: calm.matches, asleep: false, tones: cloth.tones, lift: cloth.lift, calm: day ? .3 : .12, amp: .42, pace: 1, high: day ? 4 : .16, low: day ? 4 : .12, sheet: true, hem }, k => { if (k === 'lost') lost = true; }, false); if (!loom) return null;
    const fit = () => loom.size(...measure()); addEventListener('resize', fit);
    return { el: c, hem: loom.hem, get lost() { return lost; }, end() { removeEventListener('resize', fit); loom.end(); c.remove(); } };
  }
  const plate = (c, kind) => proof(c, !!GROUNDS[kind]).catch(() => { print = null; return null; });
  const sample = (kind, c, day) => ({ kind, tones: new Float32Array(dyes(c, day, kind)), lift: day ? 1 : 0, calm: day ? .06 : .03, amp: .4, high: day ? 4 : .34, low: day ? 4 : .2, weave: GROUNDS[kind]?.art[2] ?? .6, mark: 'm' });
  const panes = new Set(), suit = (c, day, kind) => ({ ...booked(day ? 'day' : 'night', kind), tones: new Float32Array(dyes(c, day, kind)) });
  function peep(w, h, c, day, kind = 'silk', bare = false) {
    const cv = document.createElement('canvas'), time = 61.5 + w / h * 3, o = { ...(bare ? { ...suit(c, day, kind), time, spin: time * .42 } : sample(kind, c, day)), kind, w, h, dots: Math.min(2, devicePixelRatio || 1), quiet: calm.matches, asleep: false, pace: 1 }; let loom = null, gone = false, key0 = keyOf(c, day); cv.style.opacity = 0;
    const me = { el: cv, kind, get lost() { return gone; }, end() { gone = true; panes.delete(me); loom?.end(); cv.remove(); }, wear(c, day) { const key = keyOf(c, day); if (key === key0) return; key0 = key; const { tones, ...view } = suit(c, day, kind); Object.assign(o, view, { tones }); loom?.view(view); loom?.dye(tones, view.lift, key); } }; if (bare) panes.add(me);
    warm(cv, o).then(() => { if (gone) return; loom = weave(cv, o, k => { if (k === 'lost' || k === 'plain') return void setTimeout(me.end); if (k !== 'up') return; cv.style.opacity = ''; cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm.matches ? 1 : 480, easing: 'ease-out' }); }, false); if (loom && !bare) plate(c, kind).then(p => p && cv.isConnected && loom.mark('m', ...p)); });
    return me;
  }
  const orders = new Map(); let painter = null, line = Promise.resolve(), tired = 0, count = 0;
  const hire = () => painter ||= new Promise(ok => {
    if (!window.Worker || !window.OffscreenCanvas) return ok(null); const w = new Worker(file), late = setTimeout(() => { w.terminate(); ok(null); }, 5000);
    w.onerror = () => ok(null); w.onmessage = ({ data: [k, v, blob] }) => { if (k === 'able') { clearTimeout(late); if (!v) w.terminate(); ok(v ? w : null); } else if (k === 'busy') canvas && send('hush', true); else if (k === 'still') { canvas && send('hush', false); orders.get(v)?.(blob); orders.delete(v); } };
  });
  function still0(kind, c, day) {
    const job = line.then(async () => {
      clearTimeout(tired); if (canvas) send('trust', 2500); const p = await plate(c, kind), o = { ...sample(kind, c, day), w: 480, h: 300, time: 60 }, w = await hire(); let blob = null; o.view = { calm: o.calm, amp: o.amp, lift: o.lift, high: o.high, low: o.low, weave: p ? o.weave : 0 }; if (p) o.plate = p;
      if (w) { const id = ++count; blob = await new Promise(ok => { orders.set(id, ok); setTimeout(() => { if (orders.delete(id)) { canvas && send('hush', false); ok(null); } }, 8000); w.postMessage(['still', id, o]); }); } else { const cv = snap(document.createElement('canvas'), o, false); if (cv) blob = await new Promise(ok => cv[0].toBlob(ok, 'image/jpeg', .92)); cv?.[1](); }
      tired = setTimeout(async () => { const old = painter; painter = null; (await old)?.terminate(); }, 12000); return blob && URL.createObjectURL(blob);
    }); line = job.catch(() => {}); return line;
  }
  const bare = v => { const g = Math.max(0, Math.min(1, v)); return Math.round(255 * (g <= .0031308 ? g * 12.92 : 1.055 * g ** (1 / 2.4) - .055)); };
  const api = {
    shoot, film, sheet, peep, still: still0, fabric: (c, day) => ({ kind: kindNow(), key: keyOf(c, day), tones: Array.from(dyes(c, day)), view: (({ calm: calm2, high: high2, low: low2 }, o) => ({ ...o, lift: day ? 1 : 0, calm2, high2, low2 }))(booked('day', kindNow(), .4), booked('dim', kindNow(), .4)) }), cloth: () => canvas && tones && { kind: worn0, tones: Array.from(tones), lift, plain: `rgb(${tones.slice(12, 15).map(bare).join(',')})` }, hear: (low, high) => canvas && send('beat', low, high), rest: on => canvas && send('asleep', on || document.hidden),
    get on() { return !!canvas && !leaving; }, get poured() { return !!glass; }, get kind() { return kindNow(); }, info: () => { const g = glass; g?.info?.().then(l => { if (l && g === glass) info = { shown: l[0], cost: l[1], scale: 1, slow: 1 }; }, () => {}); return info; }, dress, stillness: () => canvas && send('quiet', calm.matches),
    dye(c, day) { if (!canvas || worn === keyOf(c, day)) return; learn(c, day); send('dye', tones, lift, worn); },
    settle() {
      window.pulsing?.();
      if (!canvas) return; const now = feel(), key = JSON.stringify(now); if ((S.stage || GROUNDS[worn0]?.spins) && !idle()) stitch(); if (key !== mood) { mood = key; send('view', now); }
      const cov = S.stage && !idle() && $('.now .cov'), b = cov && cov.offsetWidth ? cov.getBoundingClientRect() : null, at = b ? [b.left + b.width / 2, b.top + b.height / 2, b.width / 2 * 2].map(Math.round) : [0, 0, 0]; if (at.join() !== rested) { rested = at.join(); send('bed', ...at); }
    },
    wave(c, day, way) {
      learn(c, day); const phase = Math.random() * 40, H = innerHeight, W = innerWidth, dur = LOOM.dur; let at = null, over; const done = new Promise(ok => { over = ok; }), now = () => at == null ? 0 : (performance.now() - at) / 1000;
      return {
        front(x = W / 2) { const a = -way * (x / W * 2 - 1) * W / H * LOOM.half, t = now(), z = LOOM.path(Math.max(0, Math.min(1, t * 1000 / dur))) - .16 * Math.sin(a * 1.35 + (phase + t) * .7) - .09 * Math.sin(a * 2.9 - (phase + t) * .9 + 1); return (1 - way * z / LOOM.half) * H / 2; },
        start() { at = performance.now() + 20; send('wave', tones, lift, way, at, dur, phase, worn); setTimeout(over, dur + 40); }, done, end() {},
      };
    },
  };
  return api;
})();
if (typeof document === 'undefined') {
  importScripts(`grounds.js${location.search}`);
  let loom = null; const timed = !self.requestAnimationFrame || /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium/.test(navigator.userAgent), tell = (...m) => postMessage(m), able = () => { try { const g = new OffscreenCanvas(1, 1).getContext('webgl2'), ok = !!g?.getExtension('EXT_color_buffer_float'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; } catch { return false; } };
  const print = async (id, o) => { let blob = null; try { const c = new OffscreenCanvas(o.w, o.h); await warm(c, o); postMessage(['busy']); await new Promise(r => setTimeout(r, 24)); const made = snap(c, o, timed); if (made) { blob = await made[0].convertToBlob({ type: 'image/jpeg', quality: .92 }); made[1](); } } catch {} postMessage(['still', id, blob]); };
  onmessage = ({ data: [k, ...v] }) => { if (k === 'still') return print(...v); if (k === 'at') { loom?.meet(v[0]); return loom?.[v[1]]?.(...v.slice(2)); } if (k === 'canvas') loom = weave(v[0], v[1], tell, timed); else loom?.[k]?.(...v); };
  tell('able', able());
}
