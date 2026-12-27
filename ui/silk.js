const glideBy = t => { const s = t * t * (3 - 2 * t), o = 1 - (1 - t) ** 3; return s + (o - s) * t; };
const LOOM = { half: 1.0246, reach: 1.72, dur: 1500 };
const weave = (canvas, first, tell, apart) => {
  const FRONT = `precision highp float;precision highp int;layout(std140) uniform Loom{vec4 uFr[3];vec4 uRing[3];vec4 uTone[20];vec4 uPh;vec4 uBed;vec4 uTouch;vec4 uKeys;vec4 uGeo;vec4 uDim;vec4 uSet;vec4 uCap;vec4 uMark;vec4 uWove;};
#define uT uPh.w
#define uHalf uGeo.xy
#define uPan uGeo.zw
#define uSize uDim.xy
#define uRes uDim.zw
#define uAmp uSet.x
#define uTop uSet.y
#define uLift uSet.z
#define uCalm uSet.w
#define uHigh uCap.x
#define uLow uCap.y
#define uHem uCap.z
#define uSway uCap.w
#define uKey uKeys.xyz
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float edge(vec2 p,int i){vec4 f=uFr[i];float a=dot(p,vec2(-f.y,f.x));return dot(p,f.xy)+.16*sin(a*1.35+uPh[i]*.7)+.09*sin(a*2.9-uPh[i]*.9+1.)-f.z;}`;
  const FOLD = `#version 300 es
${FRONT}
out vec4 o;
float cloth(vec2 p){float t=uT*.16;vec2 q=mat2(.82,.57,-.57,.82)*p;q+=.55*vec2(ns(q*.7+t),ns(q*.7+9.-t));float a=q.x*1.55+1.5*ns(q*vec2(.35,.75)+vec2(t*.9,3.))+t*1.1;float f=sin(a*2.1)*.5+.5;float h=pow(f,1.7)*.95;float b=q.x*3.7+q.y*.7+2.4*ns(q*vec2(.6,.5)-t*.7)-t;h+=.26*pow(sin(b)*.5+.5,2.2);h+=.1*sin(q.x*8.4+q.y*1.1+4.*ns(q*.8+t)+t*2.);h+=.35*ns(q*.5+t*.4);return h;}
void main(){vec2 p=(gl_FragCoord.xy/uSize*2.-1.)*uHalf;float c=cloth(p+uPan),h=uAmp*c;
if(uBed.w>0.){vec2 q=max(abs(p-uBed.xy)-uBed.z,0.);h=mix(h,uAmp*(.3+.12*c),uBed.w*smoothstep(.42,0.,length(q)));}
for(int i=0;i<3;i++)if(uRing[i].w>0.){float d=(length(p-uRing[i].xy)-uRing[i].z)/.2;h+=uRing[i].w*exp(-d*d);}
vec2 k=p-uTouch.xy;h-=uTouch.z*.13*exp(-dot(k,k)*7.);
for(int i=0;i<3;i++)if(uFr[i].w>0.){float e=edge(p,i),a=dot(p,vec2(-uFr[i].y,uFr[i].x)),w=e>0.?.3:.46;h=mix(h,uFr[i].w*(.93+.07*sin(a*3.1+uT))+.1*uAmp*c,exp(-e*e/(w*w)));h+=uFr[i].w*.1*sin(e*11.+1.4*sin(a*1.7))*exp(-abs(e+.5)*2.6)*smoothstep(0.,-.3,e);}
o=vec4(h);}`;
  const SLOPE = `#version 300 es
${FRONT}
uniform highp sampler2D uZ;out vec4 o;
void main(){ivec2 c=ivec2(gl_FragCoord.xy),m=ivec2(uSize)-1,a=max(c-1,0),b=min(c+1,m);vec2 e=vec2(b-a)*2.*uHalf/uSize;o=vec4(texelFetch(uZ,c,0).x,(texelFetch(uZ,ivec2(b.x,c.y),0).x-texelFetch(uZ,ivec2(a.x,c.y),0).x)/e.x,(texelFetch(uZ,ivec2(c.x,b.y),0).x-texelFetch(uZ,ivec2(c.x,a.y),0).x)/e.y,1.);}`;
  const SHADE = `#version 300 es
${FRONT}
uniform sampler2D uH;out vec4 o;
float Z(vec2 p){return textureLod(uH,p/uHalf*.5+.5,0.).x;}
void main(){vec2 p=(gl_FragCoord.xy/vec2(textureSize(uH,0)/2)*2.-1.)*uHalf;float z=Z(p),s=1.,t=.02,ao=0.;vec3 P=vec3(p,z),L=normalize(vec3(uKey.xy,uKey.z*1.15));
for(int i=0;i<8;i++){t*=1.62;vec3 q=P+L*t;s=min(s,.5+(q.z-Z(q.xy))/(t*.34));}
for(int i=0;i<5;i++){float a=float(i)*1.2566+.4;ao+=clamp((Z(p+vec2(cos(a),sin(a))*.13)-z)/.13,-.3,1.35);}
o=vec4(smoothstep(0.,1.,s),mix(smoothstep(-.35,1.05,z/max(uAmp,.05)),clamp(1.-ao/5.,0.,1.25),.55),0.,1.);}`;
  const LOOK = `#version 300 es
${FRONT}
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
vec3 A=uTone[0].rgb,B=uTone[1].rgb,B2=uTone[2].rgb,C=uTone[3].rgb,E=uTone[4].rgb;float swap=0.;for(int i=0;i<3;i++){float m=smoothstep(.11,-.11,edge(P.xy,i)+P.z*.1-.05);int k=i*5+5;A=mix(A,uTone[k].rgb,m);B=mix(B,uTone[k+1].rgb,m);B2=mix(B2,uTone[k+2].rgb,m);C=mix(C,uTone[k+3].rgb,m);E=mix(E,uTone[k+4].rgb,m);swap=max(swap,m);}
B=mix(B,B2,smoothstep(-.55,.75,n.x*.8-n.y*.6));float body=(.32+1.05*d)*(.36+.64*ao);vec3 c=mix(A,B,smoothstep(.02,.95,d*1.05))*mix(body,mix(.72+.34*body,1.,.35),uLift)+C*s*mix(.62,.5,uLift)+C*s2*mix(.16,.12,uLift);float fz=pow(1.-max(dot(n,v),0.),3.5);c+=mix(B,C,.5)*fz*.16*ao*(1.-uLift);
if(uWove.x>0.){vec2 q=(P.xy+f.yz*.04-uMark.xy)/uMark.z;if(max(abs(q.x),abs(q.y))<1.){vec2 u=vec2(q.x,-q.y)*.5+.5;vec4 w=mix(texture(uWa,u)*vec4(1.,1.,1.,uWove.y),texture(uWb,u)*vec4(1.,1.,1.,uWove.z),uWove.w>0.?swap:1.);
float l=u.y*104.-sin(u.x*15.+u.y*9.)*.42-sin(u.x*6.3-u.y*14.)*.5,aa=fwidth(l)*.8,th=(.05+pow(w.a,.85)*.8)*.5,r=length(u-vec2(.5,.46)),on=smoothstep(th+aa,th-aa,abs(fract(l)-.5))*smoothstep(.0,.06,w.a+.02)*smoothstep(.52,.2,r);
vec3 T2=normalize(vec3(.57,.82,0.)-n*dot(vec3(.57,.82,0.),n));float t2=dot(T2,H1),s3=pow(max(0.,1.-t2*t2),14.)*pow(max(dot(n,H1),0.),3.);vec3 yarn=mix(mix(w.rgb,C,.5)*(.3+.95*d)+C*s3*.35,mix(w.rgb*.55,A*.42,.5)*(.55+.45*body),uLift);c=mix(c,yarn,on*uWove.x);}}
if(uBed.w>0.){float dz=max(.42-P.z,0.);vec2 q=P.xy+uKey.xy*.62/(uKey.z+.35)*dz-uBed.xy;float pe=.03+.24*dz,sh=smoothstep(pe,-pe,box(q,uBed.z,.02)+pe*.25)*.62;sh=max(sh,smoothstep(.55,-.1,box(P.xy-uBed.xy,uBed.z,.03))*.24);c=mix(c,A*mix(.25,.62,uLift),sh*uBed.w*mix(1.,.6,uLift));}
vec2 sc=gl_FragCoord.xy/uRes,vg=sc-.5;float lu=dot(c,vec3(.3,.59,.11)),le=dot(E,vec3(.3,.59,.11));c=mix(c,E*clamp(1.+(lu-le)/max(le,.02)*.3,.5,1.7),uCalm);c*=1.-mix(.42,.1,uLift)*dot(vg,vg);
c=max(c,0.);float top=mix(uLow,uHigh,smoothstep(.54,.8,sc.y)),kn=top*.45,li=max(dot(c,vec3(.2126,.7152,.0722)),1e-4);if(li>kn)c*=(kn+(top-kn)*(1.-exp((kn-li)/(top-kn))))/li;c=mix(c,.8+(1.-exp(-(c-.8)*5.))*.2,step(.8,c));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(hs(gl_FragCoord.xy+fract(uT))-.5)*.011;
if(uHem<9.){hem+=(P.z-.2)*.07;float px=1./uRes.y,on=smoothstep(-px,px,hem),roll=clamp(hem/.011,0.,1.),lip=sin(roll*3.1416),seam=exp(-pow((hem-.0125)/.0022,2.)),stitch=smoothstep(.35,.5,abs(fract(at.x*uRes.x/uRes.y*46.)-.5))*exp(-pow((hem-.021)/.0011,2.));c=c*(1.-.38*seam)+c*lip*mix(.9,.12,uLift)*step(hem,.011);c=mix(c,c*mix(1.7,.8,uLift)+.03*(1.-uLift),stitch*.6);float dark=mix(.42,.3,uLift)*exp(min(hem,0.)*26.)*smoothstep(-.16,-.05,hem);vec3 gloom=pow(uTone[0].rgb,vec3(1./2.2))*mix(.25,.62,uLift);o=vec4(mix(gloom*dark,clamp(c,0.,1.),on),mix(dark,1.,on));return;}
o=vec4(c,1.);}`;
  const gl = canvas.getContext('webgl2', { alpha: !!first.sheet, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return tell('plain');
  const VERT = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
  const build = frag => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([...gl.getAttachedShaders(p)].map(h => gl.getShaderInfoLog(h)).join(''));
    gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, 'Loom'), 0); gl.useProgram(p); ['uZ', 'uH', 'uWa', 'uWb', 'uS'].forEach((n, i) => { const at = gl.getUniformLocation(p, n); if (at) gl.uniform1i(at, Math.max(0, i - 1)); }); return p;
  };
  let fold, bend, shade, look; try { fold = build(FOLD); bend = build(SLOPE); shade = build(SHADE); look = build(LOOK); } catch (e) { console.error(e); return tell('plain'); }
  const data = new Float32Array(144), block = gl.createBuffer(); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, block); gl.bufferData(gl.UNIFORM_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(gl.createVertexArray()); const hf = gl.createFramebuffer(), mf = gl.createFramebuffer(), sf = gl.createFramebuffer(); let high, map, dim, mw = 0, mh = 0;
  const plane = (old, to, w, h, kind, how) => { if (old) gl.deleteTexture(old); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, how); for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return t; };
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), near = (a, b, dt, by) => a + (b - a) * (1 - Math.exp(-dt / by));
  let W = first.w, HH = first.h, dots = first.dots, quiet = first.quiet, asleep = first.asleep, held = false, away = false, time = 40, last = 0, raf = 0, due = 0, drawn = 0, shown = 0, up = false;
  const EASY = ['calm', 'amp', 'lift', 'high', 'low', 'weave', 'bed'], FAST = 1000 / 120, FLOOR = .45, FULL = 1; let scale = FULL, slow = 1, until = 3, costs = [], easy = 0, wait = 1, busy = 0;
  const base = Float32Array.from(first.tones), aim = Float32Array.from(first.tones), fronts = [], rings = [], view = { calm: first.calm, amp: first.amp, pace: first.pace, lift: first.lift, high: first.high, low: first.low, weave: first.weave || 0, bed: 0 }, want = { ...view }, bed = [0, 0, .3];
  const none = gl.createTexture(), marks = new Map(); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let mark = first.mark ?? null, wasMark = null, hem = first.sheet ? first.hem ?? -.3 : 9, sway = 0; const born = k => { const m = marks.get(k); return m ? quiet ? 1 : clamp((performance.now() - m.at) / 900) : 0; };
  const touch = { x: 0, y: 0, z: 0, to: 0, tx: 0, ty: 0 }, light = { x: 0, y: 0 };
  const world = (x, y, z = 0) => { const v = (4.11 - z) * .2493; return [(x / W * 2 - 1) * W / HH * v, (1 - y / HH * 2) * v]; };
  const size = () => {
    const s = Math.min(scale, dots), w = Math.max(2, Math.round(W * s)), h = Math.max(2, Math.round(HH * s)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const r = W / HH, big = clamp(Math.round(Math.max(w, h) / 3), 512, 1024), nw = r > 1 ? big : Math.round(big * r), nh = r > 1 ? Math.round(big / r) : big; if (nw !== mw || nh !== mh) { mw = nw; mh = nh; high = plane(high, hf, mw, mh, gl.R32F, gl.NEAREST); map = plane(map, mf, mw, mh, gl.RGBA16F, gl.LINEAR); dim = plane(dim, sf, mw >> 1, mh >> 1, gl.RG16F, gl.LINEAR); }
  };
  const pace = () => FAST * (away || want.pace < .4 && view.pace < .4 ? 2 : 1);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const weigh = cost => {
    costs.push(cost); if (costs.length < 3) { until = 1; return; } const real = Math.min(...costs), room = pace() * slow; costs = []; until = Math.round(5000 / room);
    const next = goal => clamp(scale * Math.sqrt(goal / real), FLOOR, FULL);
    if (real > room * .6) { easy = 0; if (slow < 2) slow = 2; else if (scale > FLOOR) scale = next(room * .4); else slow = 4; wait = Math.min(30, wait * 2); size(); }
    else if (real < room * .24 && ++easy > wait) { easy = 0; if (slow > 2) slow = 2; else if (scale < FULL) { scale = Math.min(FULL, scale * 1.2); size(); } else if (slow > 1) slow = 1; }
    tell('info', { shown, scale, slow, cost: real, time });
  };
  const draw = now => { frame(now); again(); };
  const frame = now => {
    const gap = quiet || busy > now ? FAST : pace() * slow; if (now - drawn < gap - FAST * .5 && !held) return; drawn = now;
    const dt = Math.min(60, now - last || 16), test = --until <= 0; last = now; let from = 0; if (test) { sync(); from = performance.now(); }
    const g = quiet ? 1e9 : dt; for (const k of EASY) view[k] = near(view[k], want[k], g, k === 'bed' ? 170 : 300); view.pace = near(view.pace, want.pace, g, 900); if (first.sheet) time = 40 + Date.now() % 36e5 / 1700; else if (!quiet) time += dt / 1000 * view.pace;
    for (let i = 0; i < 15; i++) base[i] = near(base[i], aim[i], g, 240);
    touch.x = near(touch.x, touch.tx, g, 110); touch.y = near(touch.y, touch.ty, g, 110); touch.z = near(touch.z, touch.to, g, 320); touch.to *= Math.exp(-dt / 700); light.x = near(light.x, touch.tx * .1, g, 500); light.y = near(light.y, touch.ty * .1, g, 500);
    const wall = performance.timeOrigin + now, fr = new Float32Array(12), ph = new Float32Array(3), tones = new Float32Array(60); let top = 0;
    for (let i = fronts.length; i--;) if (fronts[i].at + fronts[i].dur < wall || quiet) { const f = fronts[i]; fronts.splice(0, i + 1); base.set(f.tones); aim.set(f.tones); wasMark = f.mark; if (!fronts.length) mark = f.mark; break; }
    tones.set(base); for (let i = 0; i < 3; i++) { const f = fronts[i], o = i * 4; if (!f) { fr.set([0, 1, -99, 0], o); tones.set(base, 15 + i * 15); continue; } const k = clamp((wall - f.at) / f.dur), z = LOOM.reach * (2 * glideBy(k) - 1), lift = f.high * Math.sin(Math.min(1, k * 1.04) * Math.PI) ** .35; fr.set([0, f.way, z, k > 0 && k < 1 ? lift : 0], o); ph[i] = f.phase + (wall - f.at) / 1000; tones.set(f.tones, 15 + i * 15); top = Math.max(top, fr[o + 3]); }
    const rg = new Float32Array(12); for (let i = rings.length; i--;) { const r = rings[i]; r.age += dt / 1000; if (r.age > 2.4) rings.splice(i, 1); } rings.slice(-3).forEach((r, i) => rg.set([r.x, r.y, .05 + r.age * 1.2, .075 * Math.exp(-r.age * 1.8) * Math.min(1, r.age * 9)], i * 4));
    const ratio = W / HH, key = [-.55 + .07 * Math.sin(time * .35) + light.x, .62 + light.y, .62], kl = Math.hypot(...key), wide = Math.max(W * .74, HH * 1.12), [mx, my] = world(W * 1.07 - wide / 2, HH * .46, .1), one = fronts.length ? wasMark : mark, two = fronts.length ? fronts.at(-1).mark : mark;
    data.set(fr, 0); data.set(rg, 12); for (let i = 0; i < 20; i++) data.set(tones.subarray(i * 3, i * 3 + 3), 24 + i * 4);
    data.set([...ph, time, ...bed, view.bed > .004 ? view.bed : 0, touch.x, touch.y, quiet ? 0 : touch.z, 0, ...key.map(v => v / kl), 0, ratio * 1.12 + .12, 1.18, time * .03, time * .012 - (first.sheet ? hem * 2.05 : 0), mw, mh, canvas.width, canvas.height, view.amp, .18 + view.amp * 1.75 + top * 1.15, view.lift, view.calm, view.high, view.low, hem, sway, mx, my, wide / HH * (4.11 - .1) * .2493, 0, view.weave > .004 && (born(one) || born(two)) ? view.weave : 0, born(one), born(two), fronts.length], 104);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data);
    gl.bindFramebuffer(gl.FRAMEBUFFER, hf); gl.viewport(0, 0, mw, mh); gl.useProgram(fold); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mf); gl.useProgram(bend); gl.bindTexture(gl.TEXTURE_2D, high); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, map);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.viewport(0, 0, mw >> 1, mh >> 1); gl.useProgram(shade); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(look); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dim); gl.activeTexture(gl.TEXTURE0); if (view.weave > .004) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, marks.get(one)?.t || none); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, marks.get(two)?.t || none); gl.activeTexture(gl.TEXTURE0); } gl.drawArrays(gl.TRIANGLES, 0, 3);
    shown++; if (!up) { up = true; tell('up'); } if (test) { sync(); const done = performance.now(); sync(); weigh(Math.max(.1, done - from - (performance.now() - done))); }
  };
  const settled = () => first.sheet && hem < -.24 && shown > 1 || quiet && EASY.every(k => Math.abs(view[k] - want[k]) < .001) && base.every((v, i) => Math.abs(v - aim[i]) < 1e-4) && !fronts.length;
  const again = () => { raf = 0; if (held || asleep || settled()) return; if (!apart) { raf = requestAnimationFrame(draw); return; } const step = busy > due || quiet ? FAST : pace() * slow; due += step; raf = setTimeout(tick, Math.max(0, due - performance.now())); };
  const tick = () => { const now = performance.now(); if (now - due > 40) due = now; draw(due); };
  const wake = (soon = 0) => { if (soon) busy = Math.max(busy, performance.now() + soon); if (held || asleep) return; if (raf && !(soon && apart)) return; if (raf) clearTimeout(raf); last ||= performance.now(); if (!raf) last = performance.now(); due = performance.now(); raf = apart ? setTimeout(tick) : requestAnimationFrame(draw); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); held = true; tell('lost'); });
  size(); wake();
  return {
    size: (w, h, d) => { W = w; HH = h; dots = d; size(); wake(400); }, quiet: v => { quiet = v; wake(400); }, away: v => { away = v; }, asleep: v => { asleep = v; if (v && raf) { apart ? clearTimeout(raf) : cancelAnimationFrame(raf); raf = 0; } wake(); },
    dye: (tones, lift, key) => { want.lift = lift; fronts.length = 0; aim.set(tones); mark = key; wake(500); },
    mark: (key, px, n) => { if (marks.has(key)) return; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); marks.set(key, { t, at: performance.now() }); while (marks.size > 4) { const [old, m] = marks.entries().next().value; gl.deleteTexture(m.t); marks.delete(old); } wake(1000); }, view: o => { Object.assign(want, o); wake(700); },
    wave: (tones, lift, way, at, dur, phase, key) => { want.lift = lift; if (!fronts.length) wasMark = mark; if (fronts.length === 3) { const f = fronts.shift(); base.set(f.tones); aim.set(f.tones); } fronts.push({ tones: Float32Array.from(tones), way, at, dur, phase, mark: key, high: .82 }); wake(dur + 400); },
    bed: (x, y, w) => { if (w) { const [a, b] = world(x, y, .3); bed.splice(0, 3, a, b, w / HH * (4.11 - .3) * .2493); want.bed = 1; } else want.bed = 0; wake(900); },
    move: (x, y) => { const [a, b] = world(x, y), d = Math.hypot(a - touch.tx, b - touch.ty); touch.tx = a; touch.ty = b; touch.to = Math.min(.8, touch.to + d * .9); wake(500); }, ripple: (x, y) => { const [a, b] = world(x, y); rings.push({ x: a, y: b, age: 0 }); if (rings.length > 3) rings.shift(); wake(1600); },
    shoot: o => { W = o.w; HH = o.h; Object.assign(view, { bed: 0, weave: 0 }, o.view); Object.assign(want, view); base.set(o.tones); aim.set(o.tones); time = o.time; quiet = true; scale = FULL; until = 1e9; drawn = -1e9; size(); frame(performance.now()); return canvas; },
    hem: (at, by) => { hem = at; sway = by; wake(200); },
    end: () => { held = true; clearTimeout(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
};
const silk = typeof document === 'undefined' ? null : (() => {
  const file = document.currentScript.src, root = document.documentElement, copies = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium/.test(navigator.userAgent); let canvas = null, port = null, end = null, queue = [], worn = '', tones = null, lift = 0, rested = '', mood = null, born = 0, info = {};
  const lin = (l, c, h) => { const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180), L = (l + .3963377774 * a + .2158037573 * b) ** 3, M = (l - .1055613458 * a - .0638541728 * b) ** 3, N = (l - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * L - 3.3077115913 * M + .2309699292 * N, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * N, -.0041960863 * L - .7034186147 * M + 1.707614701 * N].map(v => Math.max(0, v)); };
  const beside = (a, b, most) => ({ ...b, h: a.h + Math.max(-most, Math.min(most, (b.h - a.h + 540) % 360 - 180)) });
  function vivid(c) { const a = c.star || { c: c.c, h: c.h }, b = beside(a, c.side || a, 35), o = (l, q, m) => lin(l, Math.min(m, q.c * 1.7), q.h); return [o(.36, a, .12), o(.6, a, .18), o(.64, b, .17), o(.95, b, .05), o(.56, a, .16)].flat(); }
  let booth = null, resting = 0; const prints = new Map();
  const clear = () => { if (window.afloat) return resting = setTimeout(clear, 40000); booth?.end(); booth = null; prints.clear(); };
  function shoot(c, tone, w, h, scale = 1) {
    const day = tone === 'day', dim = tone === 'dim', W = Math.round(w * scale), H = Math.round(h * scale), key = [keyOf(c, day), tone, W, H].join(), had = prints.get(key); clearTimeout(resting); resting = setTimeout(clear, 40000); if (had) return had;
    booth ??= weave(document.createElement('canvas'), { w: W, h: H, dots: 1, quiet: true, asleep: true, tones: new Float32Array(15), lift: 0, calm: 0, amp: .4, pace: 0, high: 4, low: 4 }, () => {}, false); if (!booth) return null;
    const out = document.createElement('canvas'), high = day ? 4 : tone === 'bold' ? .42 : dim ? .1 : .3, low = day ? 4 : tone === 'bold' ? .3 : dim ? .09 : .13; out.width = W; out.height = H; out.getContext('2d').drawImage(booth.shoot({ w: W, h: H, tones: tone === 'bold' ? vivid(c) : dyes(c, day), time: 61.5 + w / h * 3, view: { calm: dim ? .16 : day ? .06 : .02, amp: .42, lift: day ? 1 : tone === 'bold' ? .3 : 0, high, low } }), 0, 0);
    prints.set(key, out); if (prints.size > 14) prints.delete(prints.keys().next().value); return out;
  }
  function dyes(c, day) {
    const flat = { l: day ? .85 : .3, c: c.c, h: c.h }, one = c.base || flat, star = c.star || flat, side = beside(star, c.side || { ...flat, h: c.h2 }, 75), o = (l, s, k, top) => lin(l, Math.min(top, s.c * k * (!day && s.h > 55 && s.h < 125 ? .55 : 1)), s.h), dim = .2 + Math.min(.6, one.l) * .1, rich = Math.min(1, Math.max(star.c, side.c * .7) / .07) * .13;
    return (day ? [o(.75, star, .95, .1), o(.895, star, .72, .08), o(.905, side, .82, .09), o(.995, one, .15, .01), o(.925, one, .55, .055)] : [o(.16, star, .85, .06), o(.3 + rich, star, 1.12, .155), o(.34 + rich, side, 1.12, .155), o(.88, side, .8, .1), o(dim, one, .85, .08)]).flat();
  }
  const send = (...m) => port ? port(m) : queue.push(m), measure = () => [innerWidth, innerHeight, devicePixelRatio || 1], room = () => { const day = isDay(), bare = $('.app').classList.contains('wordless'), [calmly, amp, high, low, woven] = S.stage ? S.sing ? [day ? .19 : .14, .38, .15, .12, bare ? .75 : .3] : [day ? .06 : 0, .42, .36, .12, .5] : [day ? .4 : .24, .33, .085, .08, 0]; return { calm: calmly, amp, high: day ? 4 : high, low: day ? 4 : low, weave: woven }; }, feel = () => ({ ...room(), pace: S.playing ? 1 : .35 });
  const first = () => { const [w, h, dots] = measure(); return { w, h, dots, quiet: calm.matches, asleep: document.hidden, tones, lift, mark: worn, ...feel() }; };
  const open = (go, off) => { port = go; end = off; queue.splice(0).forEach(m => port(m)); };
  function hear(k, v) {
    if (k === 'info') info = v; if (k === 'up' && canvas) { root.classList.add('woven'); canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm.matches ? 1 : 700, easing: 'ease-out', fill: 'backwards' }); }
    if (k === 'lost' && canvas) { const again = performance.now() - born > 20000; shut(); again ? open0() : hear('plain'); }
    if (k === 'plain') { shut(); SET.ground = 'sea'; dress(); toast('This computer can’t draw silk, so Alun keeps the sea'); }
  }
  const here = c => { const loom = weave(c, first(), hear, false); if (loom) open(([k, ...v]) => loom[k](...v), () => loom.end()); };
  function open0() {
    canvas = document.createElement('canvas'); canvas.className = 'silk'; $('.seas').append(canvas); born = performance.now(); const c = canvas, mine = () => canvas === c;
    if (copies || !window.Worker || !window.OffscreenCanvas || !c.transferControlToOffscreen) return here(c);
    const w = new Worker(file), local = () => { clearTimeout(late); w.terminate(); if (mine() && !port) here(c); }, late = setTimeout(local, 5000); end = () => { clearTimeout(late); w.terminate(); };
    w.onerror = local; w.onmessage = ({ data: [k, v] }) => { if (!mine()) return; if (k !== 'able') return hear(k, v); if (!v) return local(); clearTimeout(late); const o = c.transferControlToOffscreen(); w.postMessage(['canvas', o, first()], [o]); open(m => w.postMessage(m), () => { w.postMessage(['end']); setTimeout(() => w.terminate(), 200); }); };
  }
  function shut() { root.classList.remove('woven'); end?.(); port = end = null; queue = []; rested = ''; mood = null; stitched.clear(); canvas?.remove(); canvas = null; }
  const stitched = new Set();
  async function stitch() {
    const c = nowCover(), key = keyOf(c, isDay()); if (stitched.has(key)) return; stitched.add(key); if (!c.deep && !await (c.carving ||= carve(c)) || !c.deep) return stitched.delete(key);
    const px = c.ink.getContext('2d').getImageData(0, 0, ETCH, ETCH).data; for (let i = 0; i < c.deep.length; i++) px[i * 4 + 3] = c.deep[i] * 255; if (canvas) send('mark', key, new Uint8Array(px.buffer), ETCH); if (stitched.size > 4) stitched.delete(stitched.values().next().value);
  }
  const keyOf = (c, day) => [day, c.src, c.h, c.c, c.base?.h, c.star?.h, c.star?.c, c.side?.h].join();
  const learn = (c, day) => { worn = keyOf(c, day); tones = dyes(c, day); lift = day ? 1 : 0; };
  function dress() {
    const on = SET.ground === 'silk'; root.dataset.ground = on ? 'silk' : 'sea'; if (on === !!canvas) return; if (on) { learn(nowCover(), isDay()); open0(); } else if (root.classList.contains('woven') && !calm.matches) { const c = canvas; c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' }).finished.finally(() => c === canvas && SET.ground !== 'silk' && shut()); } else shut();
  }
  addEventListener('resize', () => { if (!canvas) return; send('size', ...measure()); rested = ''; setTimeout(api.settle, 60); }); document.addEventListener('visibilitychange', () => canvas && send('asleep', document.hidden)); for (const ev of ['focus', 'blur']) addEventListener(ev, () => canvas && send('away', !document.hasFocus()));
  let moved = 0; document.addEventListener('pointermove', e => { if (!canvas || calm.matches || e.timeStamp - moved < 24) return; moved = e.timeStamp; send('move', e.clientX, e.clientY); }, { passive: true });
  let rolled = 0; document.addEventListener('scroll', e => { if (!canvas || calm.matches || e.timeStamp - rolled < 300) return; rolled = e.timeStamp; send('view', {}); }, { passive: true, capture: true });
  document.addEventListener('pointerdown', e => { if (canvas && !calm.matches && e.target.closest('.main-play,.pp,[data-act^="play:"]')) send('ripple', e.clientX, e.clientY); });
  function sheet(cloth, hem) {
    const c = document.createElement('canvas'), [w, h, dots] = measure(), day = cloth.lift > .5; c.className = 'sheet'; let lost = false;
    const loom = weave(c, { w, h, dots, quiet: calm.matches, asleep: false, tones: cloth.tones, lift: cloth.lift, calm: day ? .3 : .12, amp: .42, pace: 1, high: day ? 4 : .16, low: day ? 4 : .12, sheet: true, hem }, k => { if (k === 'lost') lost = true; }, false); if (!loom) return null;
    const fit = () => loom.size(...measure()); addEventListener('resize', fit);
    return { el: c, hem: loom.hem, get lost() { return lost; }, end() { removeEventListener('resize', fit); loom.end(); c.remove(); } };
  }
  function peep(w, h, c, day) {
    const cv = document.createElement('canvas'), loom = weave(cv, { w, h, dots: Math.min(2, devicePixelRatio || 1), quiet: calm.matches, asleep: false, tones: new Float32Array(dyes(c, day)), lift: day ? 1 : 0, calm: day ? .12 : .1, amp: .4, pace: 1, high: day ? 4 : .24, low: day ? 4 : .14 }, () => {}, false);
    return loom && { el: cv, end() { loom.end(); cv.remove(); } };
  }
  const bare = v => { const g = Math.max(0, Math.min(1, v)); return Math.round(255 * (g <= .0031308 ? g * 12.92 : 1.055 * g ** (1 / 2.4) - .055)); };
  const api = {
    shoot, sheet, peep, cloth: () => canvas && tones && { tones: Array.from(tones), lift, plain: `rgb(${tones.slice(12, 15).map(bare).join(',')})` }, rest: on => canvas && send('asleep', on || document.hidden),
    get on() { return !!canvas; }, info: () => info, dress, stillness: () => canvas && send('quiet', calm.matches),
    dye(c, day) { if (!canvas || worn === keyOf(c, day)) return; learn(c, day); send('dye', tones, lift, worn); },
    settle() {
      if (!canvas) return; const now = feel(), key = JSON.stringify(now); if (S.stage && !idle()) stitch(); if (key !== mood) { mood = key; send('view', now); }
      const cov = S.stage && !idle() && $('.now .cov'), b = cov && cov.offsetWidth ? cov.getBoundingClientRect() : null, at = b ? [b.left + b.width / 2, b.top + b.height / 2, b.width / 2 * 2].map(Math.round) : [0, 0, 0]; if (at.join() !== rested) { rested = at.join(); send('bed', ...at); }
    },
    wave(c, day, way) {
      learn(c, day); const phase = Math.random() * 40, H = innerHeight, W = innerWidth, dur = LOOM.dur; let at = null, over; const done = new Promise(ok => { over = ok; }), now = () => at == null ? 0 : (performance.now() - at) / 1000;
      return {
        front(x = W / 2) { const a = -way * (x / W * 2 - 1) * W / H * LOOM.half, t = now(), z = LOOM.reach * (2 * glideBy(Math.max(0, Math.min(1, t * 1000 / dur))) - 1) - .16 * Math.sin(a * 1.35 + (phase + t) * .7) - .09 * Math.sin(a * 2.9 - (phase + t) * .9 + 1); return (1 - way * z / LOOM.half) * H / 2; },
        start() { at = performance.now() + 20; send('wave', tones, lift, way, performance.timeOrigin + at, dur, phase, worn); setTimeout(over, dur + 40); }, done, end() {},
      };
    },
  };
  return api;
})();
if (typeof document === 'undefined') {
  let loom = null; const tell = (...m) => postMessage(m), able = () => { try { const g = new OffscreenCanvas(1, 1).getContext('webgl2'), ok = !!g?.getExtension('EXT_color_buffer_float'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; } catch { return false; } };
  onmessage = ({ data: [k, ...v] }) => { if (k === 'canvas') loom = weave(v[0], v[1], tell, !self.requestAnimationFrame); else loom?.[k]?.(...v); };
  tell('able', able());
}
