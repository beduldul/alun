const TONES = {
  currents: ['#1b0c33', '#5b3a8c', '#e6d4ff', '#170a2c'], igor: ['#8a3f63', '#f2a5bd', '#fff0f3', '#43152b'], dreamland: ['#2a2b86', '#9a7be8', '#ffd9f4', '#1d1a55'], ocean: ['#7a2a06', '#ff7a1c', '#fff0d8', '#431703'],
  after: ['#1f0507', '#a01f1c', '#ffc9ae', '#2b080a'], ram: ['#0d0f14', '#4a5468', '#f3e6c8', '#12151c'], hard: ['#020d1c', '#12508a', '#cfe9ff', '#041730'], plastic: ['#3a1206', '#c5521a', '#ffd9a3', '#351005'],
  dusk: ['#06051a', '#4034b4', '#ffd4e4', '#0e0a30'], lagoon: ['#03201f', '#12776f', '#d6fff2', '#04211f'], amber: ['#1f1204', '#a56a1c', '#ffe6b0', '#271704'], plum: ['#230618', '#8f2a66', '#ffd3ea', '#29081d']
};
const weave = (canvas, first, tell, apart) => {
  const FRONT = `precision highp float;precision highp int;uniform float uT;uniform vec4 uFr;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float edge(vec2 p){float a=dot(p,vec2(-uFr.y,uFr.x));return dot(p,uFr.xy)+.16*sin(a*1.35+uT*.7)+.09*sin(a*2.9-uT*.9+1.)-uFr.z;}`;
  const FOLD = `#version 300 es
${FRONT}
out vec4 o;uniform vec2 uHalf,uSize,uPan;uniform float uAmp;uniform vec3 uTouch;uniform vec4 uRing[3];
float cloth(vec2 p){float t=uT*.16;vec2 q=mat2(.82,.57,-.57,.82)*p;q+=.55*vec2(ns(q*.7+t),ns(q*.7+9.-t));float a=q.x*1.55+1.5*ns(q*vec2(.35,.75)+vec2(t*.9,3.))+t*1.1;float f=sin(a*2.1)*.5+.5;float h=pow(f,1.7)*.95;float b=q.x*3.7+q.y*.7+2.4*ns(q*vec2(.6,.5)-t*.7)-t;h+=.26*pow(sin(b)*.5+.5,2.2);h+=.1*sin(q.x*8.4+q.y*1.1+4.*ns(q*.8+t)+t*2.);h+=.35*ns(q*.5+t*.4);return h;}
float field(vec2 p){float c=cloth(p+uPan),h=uAmp*c;for(int i=0;i<3;i++)if(uRing[i].w>0.){float d=(length(p-uRing[i].xy)-uRing[i].z)/.17;h+=uRing[i].w*exp(-d*d);}
vec2 k=p-uTouch.xy;h-=uTouch.z*.2*exp(-dot(k,k)*9.);h+=uTouch.z*.05*exp(-dot(k,k)*2.6);
if(uFr.w>0.){float e=edge(p),a=dot(p,vec2(-uFr.y,uFr.x)),w=e>0.?.3:.46;h=mix(h,uFr.w*(.93+.07*sin(a*3.1+uT))+.1*uAmp*c,exp(-e*e/(w*w)));h+=uFr.w*.1*sin(e*11.+1.4*sin(a*1.7))*exp(-abs(e+.5)*2.6)*smoothstep(0.,-.3,e);}return h;}
void main(){o=vec4(field((gl_FragCoord.xy/uSize*2.-1.)*uHalf));}`;
  const SLOPE = `#version 300 es
precision highp float;uniform highp sampler2D uZ;uniform vec2 uHalf,uSize;out vec4 o;
void main(){ivec2 c=ivec2(gl_FragCoord.xy),m=ivec2(uSize)-1,a=max(c-1,0),b=min(c+1,m);vec2 e=vec2(b-a)*2.*uHalf/uSize;o=vec4(texelFetch(uZ,c,0).x,(texelFetch(uZ,ivec2(b.x,c.y),0).x-texelFetch(uZ,ivec2(a.x,c.y),0).x)/e.x,(texelFetch(uZ,ivec2(c.x,b.y),0).x-texelFetch(uZ,ivec2(c.x,a.y),0).x)/e.y,1.);}`;
  const EYE = `uniform vec2 uRes;uniform vec3 uKey;uniform vec4 uCov;uniform float uTurn,uOn,uDisc;const float D=4.11,F=.2493;
vec3 ray(){vec2 u=(gl_FragCoord.xy/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.);return normalize(vec3(u*F,-1.));}`;
  const LOOK = `#version 300 es
${FRONT}
${EYE}
out vec4 o;uniform sampler2D uH;uniform vec2 uHalf;uniform vec3 a0,a1,a2,a3,b0,b1,b2,b3;uniform float uAmp,uDim,uTop;uniform vec4 uCalm;
vec4 H(vec2 p){return textureLod(uH,p/uHalf*.5+.5,0.);}
float box(vec2 p,float r,float c){vec2 q=abs(p)-r+c;return length(max(q,0.))+min(max(q.x,q.y),0.)-c;}
void main(){vec3 ro=vec3(0,0,D),rd=ray();float R=uCov.z,z=uCov.w,ca=cos(uTurn);
float za=uTop,N=clamp(ceil(length(rd.xy/rd.z)*36.),4.,18.),st=(za+.02)/N,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),h=za-st*j,ph=za;vec3 P;for(float i=0.;i<=N;i++){P=ro+rd*((D-h)/-rd.z);if(H(P.xy).x>h)break;ph=h;h-=st;}float lo=h,hi=ph;for(int i=0;i<5;i++){h=(lo+hi)*.5;P=ro+rd*((D-h)/-rd.z);if(H(P.xy).x>h)lo=h;else hi=h;}{vec3 A0=ro+rd*((D-lo)/-rd.z),B0=ro+rd*((D-hi)/-rd.z);float x=max(H(A0.xy).x-lo,0.),y=max(hi-H(B0.xy).x,0.);h=mix(lo,hi,x/max(x+y,1e-5));P=ro+rd*((D-h)/-rd.z);}
vec4 f=H(P.xy);P.z=f.x;vec3 v=-rd,n=normalize(vec3(-f.yz*1.72*mix(1.,.36/max(uAmp,.05),.5),1.));vec3 L=normalize(vec3(uKey.xy,uKey.z*1.15)),K2=normalize(vec3(.8,-.25,.5));
float s1=1.,t=.02;for(int i=0;i<8;i++){t*=1.62;vec3 q=P+L*t;s1=min(s1,.5+(q.z-H(q.xy).x)/(t*.34));}s1=smoothstep(0.,1.,s1);
float ao=0.;for(int i=0;i<5;i++){float a=float(i)*1.2566+.4;vec2 d=vec2(cos(a),sin(a));ao+=clamp((H(P.xy+d*.13).x-P.z)/.13,-.3,1.35);}ao=mix(smoothstep(-.35,1.05,P.z/max(uAmp,.05)),clamp(1.-ao/5.,0.,1.25),.55);
vec3 T0=vec3(.82,-.57,0.),T=normalize(T0-n*dot(T0,n)),H1=normalize(uKey+v),H2=normalize(K2+v);float d=max(dot(n,uKey),0.)*.75*mix(.34,1.,s1)+.25*max(dot(n,K2),0.)+.06,th=dot(T,H1),s=pow(max(0.,1.-th*th),26.)*pow(max(dot(n,H1),0.),5.)*mix(.12,1.,s1),s2=pow(max(dot(n,H2),0.),16.);
float m=smoothstep(.11,-.11,edge(P.xy)+P.z*.1-.05);vec3 A=mix(a0,b0,m),B=mix(a1,b1,m),C=mix(a2,b2,m),E=mix(a3,b3,m);
vec3 c=mix(A,B,smoothstep(.02,.95,d*1.05))*(.32+1.05*d)*(.36+.64*ao)+C*s*.95+C*s2*.2;float fz=pow(1.-max(dot(n,v),0.),3.5);c+=mix(B,C,.5)*fz*.2*ao;
if(uOn>0.){float dz=max(z-P.z,0.);vec2 q=P.xy+uKey.xy*.62/(uKey.z+.35)*dz-uCov.xy;q.x/=max(abs(ca),.1);float pe=.025+.2*dz,sh=smoothstep(pe,-pe,box(q,R,.02)+pe*.25)*.72;sh=max(sh,smoothstep(.5,-.1,box(P.xy-uCov.xy,R,.03))*.26);if(uDisc>.05){vec2 q2=q-vec2(uDisc*R*.92,0.);sh=max(sh,smoothstep(pe,-pe,length(q2)-R*.95+pe*.25)*.66);}c*=1.-sh*uOn;}
vec2 sc=gl_FragCoord.xy/uRes;float calm=uCalm.w*smoothstep(uCalm.y,uCalm.x,uCalm.z>.5?1.-sc.y:sc.x),dim=max(uDim,calm);float lu=dot(c,vec3(.3,.59,.11));c=mix(c,E*(.62+min(lu,.9)*1.5),dim);
vec2 vg=sc-.5;c*=1.-.5*dot(vg,vg);o=vec4(max(c,0.),P.z);}`;
  const LAY = `#version 300 es
${FRONT}
${EYE}
out vec4 o;uniform sampler2D uS,uC0,uC1;uniform float uSpin,uHas0,uHas1;
vec3 tone(vec3 x){x=max(x,0.)*1.12;return pow(clamp((x*(x*2.51+.03))/(x*(x*2.43+.59)+.14),0.,1.),vec3(1./2.2));}
void main(){vec4 silk=texture(uS,gl_FragCoord.xy/uRes);vec3 c=silk.rgb;
if(uOn>0.){vec3 ro=vec3(0,0,D),rd=ray();float R=uCov.z,z=uCov.w,ca=cos(uTurn),sa=sin(uTurn),hit=1e9,al=0.;vec3 pic=vec3(0);
 vec2 dk=(ro+rd*((D-z+.03)/-rd.z)).xy-uCov.xy-vec2(uDisc*R*.92,0.);float r=length(dk)/(R*.95),ar=fwidth(r);
 if(uDisc>.03&&r<1.){float g=.72+.28*sin(r*640.)*sin(r*233.);vec2 n=normalize(dk),l=normalize(uKey.xy);float w=dot(n,vec2(-l.y,l.x)),w2=dot(n,l*.8+vec2(-l.y,l.x)*.6);vec3 k=vec3(.0055)+vec3(1.,.97,.93)*(exp(-w2*w2*70.)*.3+exp(-w*w*110.)*.12)*g*smoothstep(.34,.42,r);if(r<.35){float a=atan(dk.y,dk.x)+uSpin;vec2 m=vec2(cos(a),sin(a))*r/.7+.5;m.y=1.-m.y;k=textureLod(uC1,m,2.).rgb*.9;}if(r<.018)k=vec3(.01);pic=k;al=smoothstep(1.,1.-ar*1.5,r);hit=D-z+.03;}
 vec3 ld=vec3(rd.x*ca-rd.z*sa,rd.y,rd.x*sa+rd.z*ca),lo=ro-vec3(uCov.xy,z+.45*sa);lo=vec3(lo.x*ca-lo.z*sa,lo.y,lo.x*sa+lo.z*ca);float t=-lo.z/ld.z;vec2 g=(lo+ld*t).xy/R;float d=max(abs(g.x),abs(g.y))-1.,aa=fwidth(d);vec2 gx=dFdx(g)*.5,gy=dFdy(g)*.5;
 if(t>0.&&d<0.){bool bk=uTurn>1.5708;vec3 P=ro+rd*t;bool nw=bk||uFr.w>0.&&edge(P.xy)<0.;vec2 m=g*.5+.5;if(bk)m.x=1.-m.x;m.y=1.-m.y;vec3 k=nw?textureGrad(uC1,m,gx,gy).rgb:textureGrad(uC0,m,gx,gy).rgb;k*=.98+.22*sa*(bk?-1.:1.);k+=.12*exp(-pow((g.x+g.y*.45-(uTurn*1.6-2.5))*1.5,2.))*sa;float s=smoothstep(0.,-aa*1.5,d)*(nw?uHas1:uHas0);pic=mix(pic,k,s);al=max(al,s);hit=min(hit,t*-rd.z);}
 al*=smoothstep(-.012,.012,D-silk.a-hit);c=mix(c,pic,al*uOn);}
o=vec4(tone(c)+(hs(gl_FragCoord.xy+fract(uT))-.5)*.012,1.);}`;
  const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const PAL = Object.fromEntries(Object.entries(TONES).map(([k, v]) => [k, v.map(lin)]));
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return tell('plain');
  gl.getExtension('OES_texture_float_linear');
  const VERT = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
  const build = frag => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([...gl.getAttachedShaders(p)].map(h => gl.getShaderInfoLog(h)).join('')); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; };
  const put = (P, o) => { for (const k in o) { const q = P.u[k]; if (!q) continue; const [l, t] = q, v = o[k]; t === gl.FLOAT ? gl.uniform1f(l, v) : t === gl.SAMPLER_2D ? gl.uniform1i(l, v) : t === gl.FLOAT_VEC2 ? gl.uniform2fv(l, v) : t === gl.FLOAT_VEC3 ? gl.uniform3fv(l, v) : gl.uniform4fv(l, v); } };
  let fold, bend, look, lay, high, hf, map, fb, low, lf, mw = 0, mh = 0, lw = 0, lh = 0;
  try { fold = build(FOLD); bend = build(SLOPE); look = build(LOOK); lay = build(LAY); } catch (e) { console.error(e); return tell('plain'); }
  gl.bindVertexArray(gl.createVertexArray()); fb = gl.createFramebuffer(); lf = gl.createFramebuffer(); hf = gl.createFramebuffer();
  const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 20, 24, 255]));
  const art = {}, load = k => art[k] ||= (() => { const a = { t: blank, ready: false }; a.done = fetch(`img/${k}.webp`).then(r => r.blob()).then(b => createImageBitmap(b)).then(async i => { while (cur.k < 1) await new Promise(r => setTimeout(r, 60)); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.SRGB8_ALPHA8, i.width, i.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); i.close(); a.t = t; a.ready = true; a.at = performance.now(); wake(); }).catch(() => {}).then(() => tell('art', k)); return a; })();
  const ease = x => x * x * x * (x * (x * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  let W = first.w, HH = first.h, dots = first.dots, quiet = first.quiet, asleep = first.asleep, held = false, time = 40, last = 0, raf = 0;
  const FULL = 1.15, FAST = 1000 / 120, FLOOR = .42; let scale = FULL, beat = FAST, gap = 0, due = 0, drawn = 0, until = 3, costs = [], easy = 0, wait = 1, stuck = 0, shown = 0;
  let far = first.y, speed = 0, came = 0, roll = first.y;
  const cur = { a: 'currents', b: 'currents', k: 1, dur: 1500, dir: [1, 0], high: 0, flip: false }, next = [], rings = []; let song = 'currents', songWas = 'currents', dim = 0, dimTo = 0, shade = 0, shadeTo = 0, place = null, near = true, turn = 0, disc = 0, amp = .36, ampTo = .36, turns = 0, pan = 0, panTo = 0;
  const touch = { x: 0, y: 0, z: 0, to: 0, tx: 0, ty: 0 }, light = { x: 0, y: 0 };
  const plane = (old, to, w, h, kind = gl.RGBA16F, how = gl.LINEAR) => { if (old) gl.deleteTexture(old); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, how); for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return t; };
  const size = () => {
    const ratio = Math.min(dots, !near ? Math.max(scale, .8) : scale > .55 ? 2 : 1.25), w = Math.max(2, Math.round(W * ratio)), h = Math.max(2, Math.round(HH * ratio)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const r = W / HH, big = scale > .8 ? 1280 : 900, nw = r > 1 ? big : Math.round(big * r), nh = r > 1 ? Math.round(big / r) : big; if (nw !== mw || nh !== mh) { mw = nw; mh = nh; high = plane(high, hf, mw, mh, gl.R32F, gl.NEAREST); map = plane(map, fb, mw, mh); }
    const s = Math.min(scale, ratio), sw = Math.max(2, Math.round(W * s)), sh = Math.max(2, Math.round(HH * s)); if (sw !== lw || sh !== lh) { lw = sw; lh = sh; low = plane(low, lf, lw, lh); }
  };
  const world = (x, y, z = 0) => { const v = (4.11 - z) * .2493; return [(x / W * 2 - 1) * W / HH * v, (1 - y / HH * 2) * v]; };
  const begin = q => { Object.assign(cur, { a: cur.b, b: q.tone, k: 0, dur: q.flip ? 1150 : 1700, high: q.flip ? .1 : q.high ?? .95, flip: q.flip, song: q.song }); const g = [-.42, 2.75, .55, -2.6, .3, 2.4][turns++ % 6]; cur.dir = [Math.cos(g), Math.sin(g)]; if (q.song) { songWas = song; song = q.song; } };
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const weigh = cost => {
    costs.push(cost); if (costs.length < 3) { until = 1; return; } const real = Math.min(...costs), room = Math.max(beat, gap); costs = []; until = Math.round(900 / room);
    const fit = goal => Math.max(FLOOR, Math.min(FULL, scale * Math.sqrt(goal / real)));
    if (real > room * (beat > 14 && scale > .7 ? .7 : .85)) { easy = 0; const less = fit(room * .55); if (less < .8 && !gap && beat < 14) { gap = beat * 2; scale = Math.max(scale * .8, fit(gap * .6)); } else if (scale === FLOOR && room < 30) { if (++stuck > 1) { gap = room * 2; stuck = 0; } } else scale = less; wait = Math.min(40, wait * 2); size(); }
    else if (stuck = 0, gap && real < beat * .75 && scale === FLOOR) gap = 0; else if (real < room * .36 && ++easy > wait * 3) { easy = 0; if (scale < FULL) { scale = Math.min(FULL, scale * 1.18); size(); } else if (gap && real < gap * .24) gap = 0; }
    tell('info', { shown, at: performance.now(), scale, beat, gap, cost: real, time, dim, tone: cur.b, k: cur.k });
  };
  const follow = (now, dt) => {
    const age = now - came, aim = far + (age < 48 ? speed * Math.min(age, 20) : 0); roll = Math.abs(aim - roll) > HH ? aim : roll + (aim - roll) * (1 - Math.exp(-dt / 11)); if (Math.abs(aim - roll) < .05) roll = aim;
  };
  const draw = now => {
    if (gap && now - drawn < gap - beat * .5) return again(); drawn = now;
    const dt = Math.min(50, now - last || 16), test = --until <= 0; last = now; if (!quiet) time += dt / 1000; follow(now, dt); let from = 0; if (test) { sync(); from = performance.now(); }
    if (cur.k < 1) { cur.k = quiet ? 1 : Math.min(1, cur.k + dt / cur.dur * (next.length ? 1.6 : 1)); } if (cur.k >= 1 && next.length) begin(next.shift());
    const g = quiet ? 1 : 1 - Math.exp(-dt / 260); dim += (dimTo - dim) * g; shade += (shadeTo - shade) * g; amp += (ampTo - amp) * g; pan += (panTo - pan) * (quiet ? 1 : 1 - Math.exp(-dt / 160)); const s = 1 - Math.exp(-dt / 110); touch.x += (touch.tx - touch.x) * s; touch.y += (touch.ty - touch.y) * s; touch.z += (touch.to - touch.z) * (1 - Math.exp(-dt / 320)); touch.to *= Math.exp(-dt / 700); const li = 1 - Math.exp(-dt / 500); light.x += ((touch.tx * .12) - light.x) * li; light.y += ((touch.ty * .12) - light.y) * li;
    const run = cur.k < 1, e = run ? mix(cur.k, cur.k * cur.k * (3 - 2 * cur.k), .6) : 1, ratio = W / HH, reach = Math.hypot(ratio, 1) * 1.15 + .7, front = [...cur.dir, run ? reach * (2 * e - 1) : 9, run ? cur.high : 0], half = [ratio * 1.12 + .12, 1.18];
    const box = place && { left: place.x, top: place.y - roll, width: place.w, height: place.w, bottom: place.y - roll + place.w }, z = .74, seen = box && box.bottom > -40 && box.top < HH + 40 && box.width > 0; if (!!seen !== near) { near = !!seen; size(); } let c = [0, 0, 0, z]; if (seen) { const q = world(box.left + box.width / 2, box.top + box.height / 2, z); c = [q[0], q[1] + .012 * Math.sin(time * 1.5), box.width / HH * (4.11 - z) * .2493, z]; }
    if (!run) songWas = song; const p0 = load(songWas), p1 = load(song); turn = run && cur.flip && cur.song ? ease(cur.k) * Math.PI : 0; const want = run && cur.song ? 0 : 1; disc += (want - disc) * (quiet ? 1 : 1 - Math.exp(-dt / (want ? 420 : 130)));
    const rg = new Float32Array(12); for (let i = rings.length; i--;) { const r = rings[i]; r.age += dt / 1000; if (r.age > 2.4) rings.splice(i, 1); } rings.slice(-3).forEach((r, i) => rg.set([r.x, r.y, .05 + r.age * 1.3, .09 * Math.exp(-r.age * 1.7) * Math.min(1, r.age * 9)], i * 4));
    const A = PAL[cur.a], B = PAL[cur.b], key = [-.55 + .07 * Math.sin(time * .35) + light.x, .62 + light.y, .62], kl = Math.hypot(...key);
    gl.bindFramebuffer(gl.FRAMEBUFFER, hf); gl.viewport(0, 0, mw, mh); gl.useProgram(fold.p); put(fold, { uT: time, uFr: front, uHalf: half, uSize: [mw, mh], uPan: [time * .03, time * .012 - pan], uAmp: amp, uTouch: [touch.x, touch.y, quiet ? 0 : touch.z], uRing: rg }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(bend.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, high); put(bend, { uZ: 0, uHalf: half, uSize: [mw, mh] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const born = a => a.ready ? quiet ? 1 : clamp((now - a.at) / 500) : 0, tall = W < 860, eye = { uT: time, uFr: front, uKey: key.map(v => v / kl), uCov: c, uTurn: turn, uOn: seen ? 1 : 0, uDisc: seen ? disc * born(p1) : 0 };
    gl.bindFramebuffer(gl.FRAMEBUFFER, lf); gl.viewport(0, 0, lw, lh); gl.useProgram(look.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); put(look, { ...eye, uH: 0, uRes: [lw, lh], uHalf: half, a0: A[0], a1: A[1], a2: A[2], a3: A[3], b0: B[0], b1: B[1], b2: B[2], b3: B[3], uAmp: amp, uDim: dim, uTop: .18 + amp * 1.75 + (run ? cur.high * 1.15 : 0), uCalm: tall ? [.54, .24, 1, shade] : [.2, .62, 0, shade] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(lay.p); [low, p0.t, p1.t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); put(lay, { ...eye, uS: 0, uC0: 1, uC1: 2, uRes: [canvas.width, canvas.height], uSpin: -time * 2.2, uHas0: born(p0), uHas1: born(p1) }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    shown++; if (test) { sync(); const done = performance.now(); sync(); weigh(Math.max(.1, done - from - (performance.now() - done))); } again();
  };
  const again = () => { raf = 0; if (held || asleep || quiet && Math.abs(dimTo - dim) <= .001) return; raf = apart ? setTimeout(tick, Math.max(0, (due += FAST) - performance.now())) : requestAnimationFrame(draw); };
  const tick = () => { const now = performance.now(); if (now - due > 24) due = now; draw(due); };
  const wake = () => { if (raf || held || asleep || !ready) return; last = due = performance.now(); raf = apart ? setTimeout(tick) : requestAnimationFrame(draw); };
  const ask = q => { const end = next.length ? next[next.length - 1].tone : cur.b; if (end === q.tone && !q.song) return; if (cur.k < 1) { next.length = 0; if (cur.b !== q.tone || q.song) next.push(q); } else begin(q); wake(); };
  let ready = false; const beats = [], tune = now => { beats.push(now); if (beats.length < 12) return requestAnimationFrame(tune); const gaps = beats.slice(1).map((v, i) => v - beats[i]).sort((x, y) => x - y); beat = clamp(gaps[5], 6.9, 17); ready = true; wake(); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); held = true; tell('plain'); });
  size(); if (apart) { ready = true; wake(); } else requestAnimationFrame(tune);
  return {
    size: (w, h, d) => { W = w; HH = h; dots = d; size(); wake(); }, place: p => { place = p; wake(); }, quiet: v => { quiet = v; wake(); }, asleep: v => { asleep = v; wake(); }, pause: v => { held = v; wake(); },
    roll: y => { const now = performance.now(), took = now - came; speed = took < 60 && took > 1 ? speed * .35 + (y - far) / took * .65 : 0; far = y; came = now; wake(); },
    move: (x, y, press) => { const [a, b] = world(x, y), d = Math.hypot(a - touch.tx, b - touch.ty); touch.tx = a; touch.ty = b; if (press) touch.to = Math.min(1, touch.to + d * 1.6); },
    ripple: (x, y) => { const [a, b] = world(x, y); rings.push({ x: a, y: b, age: 0 }); if (rings.length > 3) rings.shift(); wake(); },
    load: k => { load(k); }, scene: (tone, high) => ask({ tone, high }), cover: (k, flip) => load(k).done.then(() => ask({ tone: k, song: k, flip })),
    view: o => { if (o.dim != null) dimTo = o.dim; if (o.shade != null) shadeTo = o.shade; if (o.amp != null) ampTo = o.amp; if (o.pan != null) panTo = o.pan; wake(); }
  };
};
const Silk = typeof document === 'undefined' ? null : (() => {
  const canvas = document.querySelector('.silk'), calm = matchMedia('(prefers-reduced-motion: reduce)'), art = {}, queue = []; let port = null, spot = null, info = {}, plain = false, box = '';
  const send = (...m) => port ? port(m) : queue.push(m), measure = () => [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, devicePixelRatio || 1];
  const first = () => { const [w, h, dots] = measure(); return { w, h, dots, quiet: calm.matches, asleep: document.hidden, y: scrollY }; }, open = go => { port = go; queue.splice(0).forEach(m => port(m)); };
  const hear = (k, v) => { if (k === 'art') art[v]?.done1(); else if (k === 'info') info = v; else if (k === 'plain') { plain = true; document.documentElement.classList.add('plain'); for (const a in art) art[a].done1(); } };
  const here = () => { if (port || plain) return; const loom = weave(canvas, first(), hear, false); if (loom) open(([k, ...v]) => loom[k](...v)); else plain = true; };
  if (window.Worker && window.OffscreenCanvas && canvas.transferControlToOffscreen) {
    const w = new Worker(document.currentScript.src), late = setTimeout(() => { w.terminate(); here(); }, 5000);
    w.onerror = () => { if (!port) { clearTimeout(late); w.terminate(); here(); } };
    w.onmessage = ({ data: [k, v] }) => { if (k !== 'able') return hear(k, v); clearTimeout(late); if (!v) { w.terminate(); return here(); } const c = canvas.transferControlToOffscreen(); w.postMessage(['canvas', c, first()], [c]); open(m => w.postMessage(m)); };
  } else here();
  const locate = () => { if (!spot) return; const b = spot.getBoundingClientRect(), p = b.width ? { x: b.left + scrollX, y: b.top + scrollY, w: b.width } : null, was = box; box = JSON.stringify(p); if (box !== was) send('place', p); };
  addEventListener('resize', () => { send('size', ...measure()); locate(); }); document.addEventListener('visibilitychange', () => send('asleep', document.hidden)); calm.addEventListener('change', () => send('quiet', calm.matches));
  addEventListener('scroll', () => send('roll', scrollY), { passive: true }); addEventListener('pointermove', e => send('move', e.clientX, e.clientY, e.pointerType !== 'touch'), { passive: true });
  const load = k => { if (!art[k]) { let done1; const done = new Promise(r => { done1 = r; }); art[k] = { done, done1 }; if (plain) done1(); else send('load', k); } return art[k]; };
  return { ok: !!window.WebGL2RenderingContext, tones: TONES, load, scene: (tone, high) => send('scene', tone, high), cover: (k, flip) => { load(k); send('cover', k, flip); }, view: o => send('view', o), ripple: (x, y) => send('ripple', x, y), pause: v => send('pause', v), info: () => info, spot: el => { spot = el; new ResizeObserver(locate).observe(document.body); locate(); } };
})();
if (typeof document === 'undefined') {
  let loom = null; const tell = (...m) => postMessage(m), able = () => { try { const g = new OffscreenCanvas(1, 1).getContext('webgl2'), ok = !!g?.getExtension('EXT_color_buffer_float'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; } catch { return false; } };
  const slow = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium/.test(navigator.userAgent);
  onmessage = ({ data: [k, ...v] }) => { if (k === 'canvas') loom = weave(v[0], v[1], tell, slow || !self.requestAnimationFrame); else loom?.[k]?.(...v); };
  tell('able', able());
}
