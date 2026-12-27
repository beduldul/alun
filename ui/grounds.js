const LOOM_HEAD = `precision highp float;precision highp int;layout(std140) uniform Loom{vec4 uFr[3];vec4 uRing[3];vec4 uTone[20];vec4 uPh;vec4 uBed;vec4 uTouch;vec4 uKeys;vec4 uGeo;vec4 uDim;vec4 uSet;vec4 uCap;vec4 uMark;vec4 uWove;vec4 uPlay;};vec4 lumen=vec4(0.);
#define uT uPh.w
#define uHalf uGeo.xy
#define uPan uGeo.zw
#define uSize uDim.xy
#define uRes uDim.zw
#define uAmp uSet.x
#define uTop uSet.y
#define uLift (uSet.z+lumen.x)
#define uCalm (uSet.w+lumen.y)
#define uHigh (uCap.x+lumen.z)
#define uLow (uCap.y+lumen.w)
#define LIT(k) vec4(uTone[k].a,uTone[k+1].a,uTone[k+2].a,uTone[k+3].a)
#define uHem uCap.z
#define uSway uCap.w
#define uKey uKeys.xyz
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float edge(vec2 p,int i){vec4 f=uFr[i];float a=dot(p,vec2(-f.y,f.x));return dot(p,f.xy)+.16*sin(a*1.35+uPh[i]*.7)+.09*sin(a*2.9-uPh[i]*.9+1.)-f.z;}`;
const GROUNDS = (() => {
  const HEAD = `${LOOM_HEAD}
uniform vec2 uAt;uniform sampler2D uWa,uWb;
#define R (uDim.z/uDim.w)
#define LK 1.0246
#define uSpin uPlay.x
#define uBeat uPlay.y
#define uAir uPlay.z
#define uSwell uPlay.w
#define EACH for(int i=0;i<3;i++)
vec3 A,B,B2,C,E;float artOn=0.;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float dye(vec2 p,float w){A=uTone[0].rgb;B=uTone[1].rgb;B2=uTone[2].rgb;C=uTone[3].rgb;E=uTone[4].rgb;lumen=vec4(0.);float s=0.;p*=LK;EACH{if(uFr[i].z<-90.)continue;float m=smoothstep(w,-w,edge(p,i));int k=i*5+5;A=mix(A,uTone[k].rgb,m);B=mix(B,uTone[k+1].rgb,m);B2=mix(B2,uTone[k+2].rgb,m);C=mix(C,uTone[k+3].rgb,m);E=mix(E,uTone[k+4].rgb,m);lumen=mix(lumen,LIT(k),m);s=max(s,m);}return s;}
float swept(vec2 p,float w){float s=0.;p*=LK;EACH if(uFr[i].z>-90.)s=max(s,smoothstep(w,-w,edge(p,i)));return s;}
float crest(vec2 p,float w){float s=0.;p*=LK;EACH if(uFr[i].w>0.){float e=edge(p,i);s=max(s,uFr[i].w*exp(-e*e/(w*w)));}return s;}
float wake(vec2 p,float n){float s=0.;p*=LK;EACH if(uFr[i].w>0.){float e=edge(p,i);s+=uFr[i].w*sin(e*n)*exp(-abs(e+.45)*2.6)*smoothstep(.05,-.25,e);}return s;}
float dent(vec2 p,float k){vec2 d=p*LK-uTouch.xy;return uTouch.z*exp(-dot(d,d)*k);}
float drops(vec2 p,float w){float s=0.;p*=LK;EACH if(uRing[i].w>0.){float d=(length(p-uRing[i].xy)-uRing[i].z)/w;s+=uRing[i].w*exp(-d*d);}return s;}
vec4 art(vec2 p,float lod,float swap){artOn=0.;if(uWove.x<=0.)return vec4(0);vec2 q=(p*LK-uMark.xy)/uMark.z;if(max(abs(q.x),abs(q.y))>=1.)return vec4(0);vec2 u=vec2(q.x,-q.y)*.5+.5;float m=uWove.w>0.?swap:1.,a=mix(textureLod(uWa,u,4.).a,textureLod(uWb,u,4.).a,m);artOn=uWove.x*mix(uWove.y,uWove.z,m)*smoothstep(.5,.22,length(u-vec2(.5,.48)))*(.08+.92*smoothstep(.02,.26,a));return mix(textureLod(uWa,u,lod),textureLod(uWb,u,lod),m);}
vec3 dip(vec3 g){float mx=max(g.r,max(g.g,g.b)),mn=min(g.r,min(g.g,g.b)),l=pow(lum(g),.45);vec3 n=mix(mix(A*.35,B,smoothstep(.05,.55,l)),mix(B2,C,.6),smoothstep(.5,1.,l)),d=mix(A*.4,mix(B,C,smoothstep(.5,1.,l)),smoothstep(.08,.72,l));return mix(mix(n,d,uLift),g,smoothstep(.42,.84,(mx-mn)/max(mx,.004)));}
#ifndef RIM
#define RIM(x) 0.
#endif
#ifndef VERT
vec4 fin(vec3 c,vec2 p){vec2 sc=gl_FragCoord.xy/uAt,vg=sc-.5;if(uBed.w>0.){vec2 q=abs(p*LK-uBed.xy-vec2(.03,-.05))-uBed.z;float d=length(max(q,0.))+min(max(q.x,q.y),0.);c*=1.-uBed.w*mix(.62,.2,uLift)*smoothstep(.2,-.06,d);}
float lu=dot(c,vec3(.3,.59,.11)),le=dot(E,vec3(.3,.59,.11));c=mix(c,E*clamp(1.+(lu-le)/max(le,.02)*.3,.5,1.7),uCalm);c*=1.-mix(.42,.1,uLift)*dot(vg,vg);
c=max(c,0.);float top=mix(uLow,uHigh,smoothstep(.54,.8,sc.y)),kn=top*.32,li=max(lum(c),1e-4);if(li>kn){float y=(li-kn)/(top-kn),q=(kn+(top-kn)*y/(y+1.))/li,mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));c*=q;c=max(mix(vec3(lum(c)),c,1.+1.7*(1.-q)*(1.-uLift)*mn/max(mx,1e-4)),0.);}
c=mix(c,.8+(1.-exp(-(c-.8)*5.))*.2,step(.8,c));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(hs(gl_FragCoord.xy+fract(uT))-.5)*.011;
if(uHem<9.){float x=sc.x*R,h=uHem+RIM(x)+(.01+uSway)*sin(x*3.3+uT*1.7)+(.006+uSway*.5)*sin(x*6.9-uT*2.3+1.)-sc.y,px=1./uAt.y,on=smoothstep(-px,px,h),lip=smoothstep(.02,.0,h)*on,dark=mix(.42,.3,uLift)*exp(min(h,0.)*26.)*smoothstep(-.16,-.05,h);vec3 gloom=pow(A,vec3(1./2.2))*mix(.25,.62,uLift);return vec4(mix(gloom*dark,clamp(c+pow(C,vec3(1./2.2))*lip*lip*mix(.3,.1,uLift),0.,1.),on),mix(dark,1.,on));}
return vec4(c,1.);}
#endif
`;
  const P0 = 'vec2 p=(gl_FragCoord.xy/uAt*2.-1.)*vec2(R,1.);';
  const BLUR = 'uniform sampler2D uM;uniform vec2 uD;void main(){vec2 u=gl_FragCoord.xy/uAt;vec3 c=texture(uM,u).rgb*.227;for(int i=1;i<5;i++){float w=float[5](0.,.194,.121,.054,.016)[i];vec2 d=uD*float(i)*1.35/uAt;c+=(texture(uM,u+d).rgb+texture(uM,u-d).rgb)*w;}o=vec4(c,1);}';
  const FLOW = `
float cell(ivec2 c,int n){uvec2 k=uvec2((c%n+n)%n);uint h=k.x*1597334677u^(k.y+uint(n))*3812015801u;h^=h>>15;h*=2246822519u;h^=h>>13;h*=3266489917u;h^=h>>16;return float(h>>8)/16777215.;}
float vn(vec2 p,int n){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(cell(i,n),cell(i+ivec2(1,0),n),f.x),mix(cell(i+ivec2(0,1),n),cell(i+1,n),f.x),f.y);}
float psi(vec2 u,float s){u+=s;return vn(u*4.+vec2(.21,.63),4)+.5*vn(u*8.+vec2(3.87,1.39),8)+.22*vn(u*16.+vec2(5.31,2.79),16);}
void main(){vec2 u=gl_FragCoord.xy/uAt;if(uAt.x>300.){o=vec4(vn(u*176.,176)*.6+vn(u*76.+9.,76)*.4,0,0,1);return;}float e=1./256.;vec2 a=vec2(psi(u+vec2(0,e),0.)-psi(u-vec2(0,e),0.),psi(u-vec2(e,0),0.)-psi(u+vec2(e,0),0.))/(2.*e)*.25,b=vec2(psi(u+vec2(0,e),.37)-psi(u-vec2(0,e),.37),psi(u-vec2(e,0),.37)-psi(u+vec2(e,0),.37))/(2.*e)*.25;o=vec4(a,b);}`;

  const EMBOSS = `uniform vec2 uD;uniform float uFine;uniform highp sampler2D uM;float tone(vec4 g){return clamp(pow(lum(g.rgb),.42)*.78+g.a*.34,0.,1.);}void main(){vec4 s=vec4(0);float a=0.,b=0.;for(int i=-12;i<=12;i++){float x=float(i),f=exp(-x*x*uFine),w=exp(-x*x*.022);vec4 t;if(uD.x>0.){vec2 u=(gl_FragCoord.xy+vec2(x,0.))/uAt;vec4 p=textureLod(uWa,u,1.6),q=textureLod(uWb,u,1.6);t=vec4(tone(p),tone(q),p.a,q.a);}else t=texelFetch(uM,clamp(ivec2(gl_FragCoord.xy)+ivec2(0,i),ivec2(0),ivec2(uAt)-1),0);s+=t*vec4(f,f,w,w);a+=f;b+=w;}o=s/vec4(a,a,b,b);}`;
  const RAISED = `uniform highp sampler2D uCa;
#define CA(i,j) texelFetch(uCa,clamp(c+ivec2(i,j),ivec2(0),ivec2(159)),0)
vec4 spline(float x){float y=1.-x,a=x*x,b=a*x;return vec4(y*y*y,3.*b-6.*a+4.,-3.*b+3.*a+3.*x+1.,b)/6.;}
float raised(vec2 p,float m){artOn=0.;if(uWove.x<=0.)return .5;vec2 q=(p*LK-uMark.xy)/uMark.z,n=vec2(q.x,-q.y)*.5+.5;float far=length(n-vec2(.5,.48));if(far>.5)return .5;vec2 u=n*160.-.5,f=fract(u);ivec2 c=ivec2(floor(u));vec4 x=spline(f.x),y=spline(f.y),s=vec4(0);s=(CA(-1,-1)*x.x+CA(0,-1)*x.y+CA(1,-1)*x.z+CA(2,-1)*x.w)*y.x+(CA(-1,0)*x.x+CA(0,0)*x.y+CA(1,0)*x.z+CA(2,0)*x.w)*y.y+(CA(-1,1)*x.x+CA(0,1)*x.y+CA(1,1)*x.z+CA(2,1)*x.w)*y.z+(CA(-1,2)*x.x+CA(0,2)*x.y+CA(1,2)*x.z+CA(2,2)*x.w)*y.w;float k=uWove.w>0.?m:1.,r=smoothstep(.5,.22,far);artOn=uWove.x*mix(uWove.y,uWove.z,k)*r*r*(3.-2.*r)*smoothstep(-.02,.3,mix(s.b,s.a,k));return mix(s.r,s.g,k);}`;
  const embosser = (kit, fine) => {
    const { gl } = kit, p = kit.prog('', EMBOSS), half = kit.tex(160, 160, gl.RGBA32F, gl.NEAREST), full = kit.tex(160, 160, gl.RGBA32F, gl.NEAREST); let had = [];
    return weave => { if (weave && kit.pair.some((t, i) => t !== had[i])) { had = [...kit.pair]; kit.pass(p, half, {}, { uD: [1, 0], uFine: fine }); kit.pass(p, full, { uM: half }, { uD: [0, 1], uFine: fine }); } return full; };
  };

  function mercury(kit) {
    const { gl } = kit, HALF = '#define HF vec2(R*1.1+.1,1.14)\n', emboss = embosser(kit, .085), fold = kit.prog(`${HALF}${RAISED}float height(vec2 p){float t=uT*.085;vec2 q=rot(.5)*p*.92;q+=.62*vec2(ns(q*.8+t),ns(q*.8+7.-t));q+=.2*vec2(ns(q*1.7-t*1.3),ns(q*1.7+3.+t));return .8*ns(q*vec2(.75,1.3)+vec2(t,2.))+.2*ns(q*1.6+vec2(-t*1.4,9.));}
void main(){vec2 p=(gl_FragCoord.xy/uAt*2.-1.)*HF;float h=height(p),m=swept(p,.12);h+=crest(p,.36)*.4+wake(p,15.)*.035+drops(p,.15)*2.4-dent(p,6.)*.16;h+=uSwell*.026*sin(length(p-vec2(.35,-.2))*7.-uT*1.6);float w=raised(p,m);h+=(w-.5)*artOn*.4;o=vec4(h,0,0,1);}`);
    const bend = kit.prog(`${HALF}uniform highp sampler2D uZ;void main(){ivec2 c=ivec2(gl_FragCoord.xy),m=ivec2(uAt)-1,a=max(c-1,0),b=min(c+1,m);vec2 e=vec2(b-a)*2.*HF/uAt;o=vec4(texelFetch(uZ,c,0).x,(texelFetch(uZ,ivec2(b.x,c.y),0).x-texelFetch(uZ,ivec2(a.x,c.y),0).x)/e.x,(texelFetch(uZ,ivec2(c.x,b.y),0).x-texelFetch(uZ,ivec2(c.x,a.y),0).x)/e.y,1.);}`);
    const shade = kit.prog(`${HALF}uniform sampler2D uH;float Z(vec2 p){return textureLod(uH,p/HF*.5+.5,0.).x;}void main(){vec2 p=(gl_FragCoord.xy/uAt*2.-1.)*HF;float z=Z(p),ao=0.;for(int i=0;i<7;i++){float a=float(i)*.8976+.4,d=.05+.09*fract(float(i)*.618);ao+=clamp((Z(p+vec2(cos(a),sin(a))*d)-z)/d,-.3,1.3);}o=vec4(clamp(1.-ao/7.,0.,1.2));}`);
    const face = kit.prog(`#define RIM(x) .02*sin((x)*2.1+uT*.6)\n`, `${HALF}uniform sampler2D uH,uS;float band(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
vec3 room(vec3 r){float y=r.y+.28*r.x+uKeys.w*.6,x=r.x-.2*r.y-uKeys.w;vec3 e=mix(A*.12,B*.95,smoothstep(-.25,.85,y));e+=B2*.75*smoothstep(.1,.95,x)*smoothstep(-.7,.4,y);e*=1.-.86*band(y,-.02,.16);e+=C*(band(y,.46,.12)*1.7*smoothstep(-.8,.1,x)+band(y,-.42,.055)*.5+band(x,.78,.09)*.75)*(1.+.3*uBeat)+B2*1.1*band(y,.66,.2)+B*.8*band(y,-.62,.18);return e;}
void main(){${P0}vec4 h=textureLod(uH,p/HF*.5+.5,0.);float m=dye(p+h.yz*.02,.09);vec3 n=normalize(vec3(-h.yz*2.5,1.)),v=normalize(vec3(-p*.2,1.)),r=reflect(-v,n);float ao=textureLod(uS,p/HF*.5+.5,0.).x,k=mix(.55,1.,ao);vec3 e=vec3(room(normalize(r+vec3(.006,.004,0))).r,room(r).g,room(normalize(r-vec3(.006,.004,0))).b),c=e*k;
float w=lum(e)*2.2;vec3 day=mix(A*.72,mix(B,C,smoothstep(.25,1.1,w)),smoothstep(.02,.5,w))*mix(.82,1.,ao);vec4 g=art(p+n.xy*.03,.8,m);vec3 ink=dip(g.rgb);c=mix(c,ink*(.2+w*.85)+c*.3,artOn*.84);day=mix(day,ink*(.62+.5*smoothstep(.02,.7,w)),artOn*.62);c+=C*crest(p,.1)*.05;c=mix(c,day,uLift);o=fin(c,p);}`);
    let high, map, dim; return {
      size() { [high, map, dim].forEach(kit.drop); const [w, h] = kit.box(Math.min(900, Math.max(480, Math.round(kit.wide / 1.8)))); high = kit.tex(w, h, gl.R32F, gl.NEAREST); map = kit.tex(w, h); dim = kit.tex(w >> 1, h >> 1, gl.R16F); },
      draw(weave) { kit.pass(fold, high, { uCa: emboss(weave) }); kit.pass(bend, map, { uZ: high }); kit.pass(shade, dim, { uH: map }); kit.pass(face, null, { uH: map, uS: dim }); },
    };
  }

  function grooves(kit) {
    const look = kit.prog(`#define RIM(x) -.05*((x)-R*.55)*((x)-R*.55)\n`, `float kaj(vec3 T,vec3 V,vec3 L,float k){vec3 H=normalize(L+V);float a=dot(T,H);return pow(max(1.-a*a,0.),k);}
vec4 sleeve(vec2 d,float r,float m){vec2 u=rot(uSpin)*d/r*.5;u=vec2(u.x,-u.y)+.5;float l=uWove.w>0.?m:1.;vec2 b=uWove.yz;vec2 gx=dFdx(d)/r*.5,gy=dFdy(d)/r*.5;vec4 a=textureGrad(uWa,u,gx,gy),z=textureGrad(uWb,u,gx,gy);return vec4(mix(a.rgb,z.rgb,l),mix(b.x,b.y,l));}
void main(){${P0}vec3 ro=vec3(-.2+uKeys.w*.5,-1.72,1.22),ta=vec3(.1,.1,0),w=normalize(ta-ro),u=normalize(cross(w,vec3(0,0,1))),vv=cross(u,w);vec3 rd=normalize(p.x*u+p.y*vv+1.75*w);float t=-ro.z/rd.z;vec3 P=ro+rd*max(t,0.);
vec2 c0=vec2(1.02,.96),d=P.xy-c0;float r=length(d),a=atan(d.y,d.x),b=a+uSpin;vec3 V=-rd;vec2 er=d/r;vec3 T=vec3(-er.y,er.x,0);float m=dye(p+vec2(0,.1*sin(r*7.-uT)),.09);
float N=168.,g=r*N,id=floor(g),f=fract(g),aw=fwidth(g),song=ns(vec2(b*9.,id*.31))*.5+ns(vec2(b*34.,id*.77))*.3+mix(.5,ns(vec2(b*90.,id)),.2)*.2,wig=(song-.5)*(.5+.5*uAir);f=fract(g+wig*.55);float tri=abs(f-.5)*4.-1.,keep=smoothstep(.75,.2,aw);
float band=0.;for(int i=0;i<6;i++){float br=.92+float(i)*.41+.09*sin(float(i)*2.7);band=max(band,smoothstep(.018,.006,abs(r-br)));}
float loud=.35+.65*ns(vec2(r*7.+3.,b*.8)),rim=smoothstep(3.05,3.03,r),lab=smoothstep(.62,.615,r);
vec3 n=normalize(vec3(er*tri*.62*keep*(1.-band),1.));n=normalize(n+vec3(T.xy*wig*.25*keep,0));
vec3 L1=normalize(vec3(-.9+uKeys.w*3.,.9,.75)),L2=normalize(vec3(1.4+uKeys.w*3.,-.3,.7)),L3=normalize(vec3(-.2,1.6,.5));
float j=hs(vec2(id,3.)),mm=mix(1.,.45+1.1*j,.75)*mix(1.,.55+.9*song,keep*.9+.1);
float k1=kaj(T,V,L1,150.)+.35*kaj(T,V,L1,18.),k2=kaj(T,V,L2,110.)+.25*kaj(T,V,L2,14.),k3=kaj(T,V,L3,60.),flash=1.+uBeat*.45+crest(p,.3)*1.3;k1*=flash;k2*=flash;
float prof=mix(.62,.18+1.15*max(dot(n,normalize(L1+V)),0.)*step(-.2,tri)+.12*tri,keep),top=pow(max(dot(vec3(0,0,1),normalize(L1+V)),0.),8.);
vec4 pic=sleeve(d,3.03,m),tag=sleeve(d,.62,m);pic.rgb=dip(pic.rgb);tag.rgb=dip(tag.rgb);float on=uWove.x*pic.a;
vec3 c=mix(A*.1+B*.022*loud,pic.rgb*(.3+.1*loud)*mix(1.,.72+.42*(tri*.5+.5),keep),on);c+=mix(B2*1.5,C,smoothstep(.2,1.1,k1))*k1*mm*prof*mix(.8,.5,on);c+=mix(B2,C,.1)*k2*mm*prof*mix(1.9,.8,on);c+=mix(B*1.5,pic.rgb*1.2,on)*k3*mm*prof;
float an=dot(T.xy,normalize(L1+V).xy);c+=mix(B,B2,.5+.5*sin(an*26.+r*3.))*exp(-an*an*26.)*.28*mm*keep;c=mix(c,(A*.16+B*.05)*mix(1.,.6,on)+C*k1*.2,band*.85);
vec3 paper=mix(mix(B*1.1,B2*1.1,smoothstep(-.5,.5,d.x))*(.55+.5*ns(d*3.)),tag.rgb*.85,tag.a)+C*.08*top;paper*=(1.-.5*smoothstep(.008,.0,abs(r-.42)))*smoothstep(.035,.05,r);c=mix(c,paper,lab);
float dep=length(P-ro);c*=mix(1.,.55,smoothstep(2.2,4.6,dep));c=mix(A*.3+B*.1*smoothstep(-.2,1.,p.y),c,rim);
float lit=clamp((k1*1.05+k2*.62+k3*.7)*mix(1.,mm,.55)*mix(1.,prof*1.25,keep),0.,1.);vec3 day=mix(mix(mix(A*.74,A,.35+.3*loud),pic.rgb*.8+.12,on),mix(B2,C,smoothstep(.35,1.,lit)),smoothstep(.0,.62,lit)*mix(1.,.7,on));day*=1.-.1*keep*(.5-.5*tri);day=mix(day,mix(A*.8,C,lit*.7),band*.6);day=mix(day,mix(mix(B2,C,.35)*(.9+.12*ns(d*3.)),tag.rgb*.92+.05,tag.a)*(1.-.12*smoothstep(.008,.0,abs(r-.42))),lab);day=mix(day,mix(E,B,.4),.45*smoothstep(2.4,4.6,dep));day=mix(E,day,rim);
c=mix(c,day,uLift);o=fin(c,p);}`);
    return { draw() { kit.pass(look, null); } };
  }

  function strings(kit) {
    const { gl } = kit, L = 150, SEG = 180; let film, small, tiny; const line = kit.prog('', `in vec3 col;in float sd,wd,en;void main(){float x=sd/wd,a=max(1.-x*x,0.);a*=a*en;o=vec4(col*a,a);}`, `out vec3 col;out float sd,wd,en;float lag=0.;uniform float uNo;
float tw(float s,float v,float k){float t=(uT-lag)*.2;return 1.25*sin(s*2.5-t*1.1+k*2.3)+.8*sin(s*4.7+t*.7+k*1.4)+v*.7;}
vec3 at(float s,float v,float k){float x=mix(-1.8,1.8,s),fl=k<.5?uWove.x*mix(uWove.y,uWove.z,.5)*smoothstep(-.4,.32,x):0.,t=(uT-lag)*.2,ph=s*3.1+t+k*2.4,th=tw(s,v,k),wd=(.78+.3*sin(ph*1.3+k*2.))*(k<.5?1.:.72),cy=.34*sin(ph)+.17*sin(s*6.1-t*1.5+k*3.)+(k<.5?-.02:k<1.5?.36:-.42);float y=cy+wd*v*cos(th)+(.014+.07*uSwell*(1.-abs(v)*.6))*sin(s*31.+v*12.-uT*2.1)*mix(smoothstep(.1,.8,abs(v)),1.,min(uSwell*1.6,.7));y=mix(y,v*1.14+.05*sin(x*3.6-t*2.+v*2.)+.022*sin(x*8.+t*3.1-v*5.),fl);return vec3(x*R,y,mix(wd*v*sin(th)*1.2+.3*sin(s*4.1+t*.8+k*2.),.12,fl));}
vec2 seen(vec3 a){vec2 q=a.xy*1.9/(1.9-a.z*.66);vec2 d=q*LK-uTouch.xy;float z=dot(d,d);q+=d*uTouch.z*.5*exp(-z*5.);q.y+=wake(q,22.)*.05+drops(q,.14)*1.1;return q;}
void main(){float k=uNo,i=float(gl_InstanceID)/float(${L}-1),v=i*2.-1.,v2=v+2./float(${L}-1);v=v*(.72+.28*abs(v));v2=v2*(.72+.28*abs(v2));float sidev=float(gl_VertexID%2)*2.-1.,ds=1./float(${SEG}),s=float(gl_VertexID/2)*ds;vec3 a=at(s,v,k);vec2 pa=seen(a),pb=seen(at(s+ds,v,k)),pq=seen(at(s-ds,v,k)),d=normalize(pb-pq),nn=vec2(-d.y,d.x);float hh=hs(vec2(i*91.,k)),m=dye(pa+vec2(0,(hh-.5)*.7),.06);vec4 g=art(pa,1.2,m);g.rgb=dip(g.rgb);float ink=smoothstep(.02,.95,pow(lum(g.rgb),.45)*.7+g.a*.42),near=k<.5?1.:.16;
float coc=abs(a.z-.12)*mix(1.,.35,artOn);wd=(.75+uRes.y/1300.)*mix(1.,.4+2.9*ink*ink,artOn*(k<.5?1.:0.))+coc*coc*uRes.y*.012;float w0=wd;vec2 here=a.xy*1.9/(1.9-a.z*.66);vec3 a2=at(s,v2,k);lag=.02;vec3 a3=at(s,v,k);lag=0.;float gap=abs(dot((a2.xy*1.9/(1.9-a2.z*.66)-here)*LK,nn))*uRes.y*.5,go=abs(dot((a3.xy*1.9/(1.9-a3.z*.66)-here)*LK,nn))*uRes.y*.5;wd+=1.6*smoothstep(2.4,0.8,gap)+go*1.0;en=(w0-.575)/(wd*.5333);sd=sidev*wd;gl_Position=vec4((pa+nn*sd/(uRes.y*.5))/vec2(R,1.),0,1);
float th=tw(s,v,k),face=pow(abs(sin(th)),3.),glint=pow(.5+.5*sin(s*9.+v*4.-uT*.5+k*2.),10.);vec3 h=mix(B,B2,smoothstep(-.7,.8,v+.6*sin(s*3.+k*2.)));col=h*(.34+.95*face)*(.45+.85*hh);col+=mix(B2,C,.72)*(glint*.55+face*face*.32)*(.4+.8*hh)*(1.+.38*uBeat);col=mix(col,(g.rgb*(.7+3.6*ink)+h*.03)*(.85+.25*hh)*near,artOn*.97);col+=C*crest(pa,.12)*.3*hh;col*=mix(1.,.5,float(k>.5))*mix(1.3/max(w0,1.),1.,artOn);}`);
    const blur = kit.prog('', BLUR), look = kit.prog(`#define RIM(x) .007*(ns(vec2((x)*46.,1.))-.5)\n`, `uniform sampler2D uM,uG;void main(){vec2 u=gl_FragCoord.xy/uAt;${P0}dye(p,.22);vec3 m=texture(uM,u).rgb,g=texture(uG,u).rgb;vec3 c=mix(A*.22,mix(A*.8,B,.2),smoothstep(-1.,1.3,p.y+.2*p.x))+m*.62+g*.3;float d=lum(m)*1.1+lum(g)*.3;vec3 hue=(m+g*.3)/max(lum(m+g*.3),.02);vec3 day=mix(mix(E,C,smoothstep(-1.,1.,p.y)),mix(mix(A*.8,B2,.2)*.85,A*hue*.5,.25),1.-exp(-d*2.2));c=mix(c,day,uLift);o=fin(c,p);}`);
    return {
      size() { [film, small, tiny].forEach(kit.drop); film = kit.tex(gl.canvas.width, gl.canvas.height); const [a, b] = kit.box(360); small = kit.tex(a, b); tiny = kit.tex(a, b); },
      draw() { gl.bindFramebuffer(gl.FRAMEBUFFER, film.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (const k of [2, 1, 0]) { kit.use(line, film, {}, { uNo: k }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2, L); } gl.disable(gl.BLEND); kit.pass(blur, small, { uM: film }, { uD: [1, 0] }); kit.pass(blur, tiny, { uM: small }, { uD: [0, 1] }); kit.pass(blur, small, { uM: tiny }, { uD: [2.6, 0] }); kit.pass(blur, tiny, { uM: small }, { uD: [0, 2.6] }); kit.pass(look, null, { uM: film, uG: tiny }); },
    };
  }

  function ribbons(kit) {
    const { gl } = kit, NS = 220, NV = 18, K = 7, FOLDS = `#define KS float(${K}-1)\n`; let film, ms; const sheet = kit.prog('', `in vec3 P,N;in vec2 q,sp;in float kk;float sides(float x,float k){return mix(max(-x,0.),max(x,0.),k);}void main(){float m=dye(sp+vec2(0,(hs(vec2(kk,9.))-.5)*.55),.07);vec3 n=normalize(N),v=normalize(vec3(-P.xy*.22,1.));float nv=dot(n,v),kf=clamp(nv*3.0+.5,0.,1.);vec3 L=normalize(vec3(-.55+uKeys.w*2.,.66,.5)),K2=normalize(vec3(.8,-.1,.42)),H=normalize(L+v),H2=normalize(K2+v);float fy=fwidth(q.y),d=sides(dot(n,L),kf),d2=sides(dot(n,K2),kf),fr=pow(1.-abs(nv),3.)/(1.+fy*14.);vec3 T=normalize(cross(n,vec3(0,1,.2)));float th=dot(T,H),an=pow(max(1.-th*th,0.),20.)*pow(sides(dot(n,H),kf),4.)*(1.+.38*uBeat);
vec4 g=art(sp,.4,m);g.rgb=dip(g.rgb);float dep=smoothstep(-1.25,.75,P.z),pr=artOn*mix(.7,1.,dep);vec3 hue=mix(mix(B,B2,clamp(.5+.5*sin(kk*1.9+q.x*4.+q.y*.8),0.,1.)),g.rgb*1.15+.012,pr*.92);vec3 c=mix(A*.35,hue*1.15,mix(d,.5+.5*d,pr*.6))*(.25+.95*mix(d,.4+.6*d,pr*.6))+hue*d2*.22+mix(hue*1.5,C,.7)*an*mix(.95,.6,pr)+C*pow(sides(dot(n,H2),kf),26.)*.2+mix(hue,C,.4)*fr*.34;float ed=1.-abs(q.y);c+=mix(hue*1.4,C,.5)*smoothstep(.045+fy*1.5,.0,ed)*(.045/(.045+fy*1.5))*(.1+.5*d);c*=mix(mix(.1,1.,dep*dep),1.,pr*.8);c*=.94+.06*sin(q.y*190.)*smoothstep(.018,.006,fy);
vec3 day=mix(mix(mix(A*.86,B,smoothstep(.0,.55,d)),mix(B2,C,.72),smoothstep(.5,1.02,d+an*.45)),(g.rgb*.86+.08)*(.72+.42*d)+C*an*.12,pr*.85)+C*fr*.12-A*.12*smoothstep(.05,.0,ed);day=mix(mix(E,B,.5),day,mix(.3+.7*dep,1.,pr*.4));o=vec4(mix(c,day,uLift),1);}`, `${FOLDS}out vec3 P,N;out vec2 q,sp;out float kk;uniform float uK;
vec3 at(float s,float v,float k){float t=uT*.13,h=hs(vec2(k,3.)),x=mix(-1.7,1.7,s)*R,an=mix(-.55,.5,hs(vec2(k,5.))),w=mix(.2,.42,hs(vec2(k,8.)));float fl=uWove.x*mix(uWove.y,uWove.z,.5)*smoothstep(-.35,.25,x),sl=float(int[7](1,5,3,0,4,2,6)[int(k)])/3.-1.;w=mix(w,.36,fl);float y=mix(mix(-.8,.8,fract(k*.618+.2))+.36*sin(s*3.+t+k*1.9)+.15*sin(s*5.7-t*1.4+k)+an*(s-.5)*1.5,sl*1.02+.09*sin(s*4.+t+k*1.9)+.04*sin(s*9.-t*1.4+k),fl)+uSwell*.04*sin(s*8.-uT*2.+k*2.),z=.2*sin(s*2.7+k*2.1-t*.9)+mix(-1.15,.5,k/KS);vec2 g=vec2(x,y)*1.25/(1.+(.4-z)*.42);float th=1.5*sin(s*(2.2+h)-t*(1.+h*.5)+k*2.3)+.9*sin(s*3.9+t*.8+k*1.7)+.5*v+crest(g,.4)*2.1+dent(g,4.)*.9;th=mix(th,.34+th*.2+crest(g,.4)*1.6,fl);y+=drops(g,.2)*.9;return vec3(x+w*v*.25*sin(th),y+w*v*cos(th),z+w*v*sin(th)*1.25);}
void main(){q=vec2(gl_VertexID%(${NS}+1),gl_VertexID/(${NS}+1))/vec2(${NS},${NV});q.y=q.y*2.-1.;float e=.004;P=at(q.x,q.y,uK);N=cross(at(q.x+e,q.y,uK)-P,at(q.x,q.y+e*4.,uK)-P);kk=uK;float w=1.+(.4-P.z)*.42;gl_Position=vec4(P.xy/vec2(R,1.)*1.25,(-P.z*.4)*w,w);sp=P.xy*1.25/w;}`);
    const look = kit.prog(`#define RIM(x) .035*sin((x)*1.7+uT*.5)\n`, `uniform sampler2D uM;void main(){${P0}dye(p,.2);o=fin(texture(uM,gl_FragCoord.xy/uAt).rgb,p);}`), back = kit.prog('', `void main(){${P0}dye(p,.3);vec3 c=mix(A*.16,mix(A,B,.16),smoothstep(-1.,1.3,p.y+.3*p.x));o=vec4(mix(c,mix(E,C,smoothstep(-1.2,1.,p.y)),uLift),1);}`);
    const net = new Uint16Array(NS * NV * 6), rope = gl.createBuffer(); for (let j = 0, n = 0; j < NV; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; for (const v of [a, a + 1, b, a + 1, b + 1, b]) net[n++] = v; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, rope); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, net, gl.STATIC_DRAW);
    return {
      size() {
        kit.drop(film); if (ms) { gl.deleteFramebuffer(ms.f); gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); } const w = gl.canvas.width, h = gl.canvas.height; film = kit.tex(w, h, gl.R11F_G11F_B10F); ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), w, h }; gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
        for (const [r, kind, at] of [[ms.c, gl.R11F_G11F_B10F, gl.COLOR_ATTACHMENT0], [ms.d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES)?.[0] || 0), kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
      },
      draw() { kit.pass(back, ms); gl.enable(gl.DEPTH_TEST); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); for (let k = K; k--;) { gl.depthRange((K - 1 - k) / K, (K - k) / K); kit.use(sheet, ms, {}, { uK: k }); gl.drawElements(gl.TRIANGLES, net.length, gl.UNSIGNED_SHORT, 0); } gl.depthRange(0, 1); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.f); gl.blitFramebuffer(0, 0, ms.w, ms.h, 0, 0, ms.w, ms.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); kit.pass(look, null, { uM: film }); },
    };
  }

  function paper(kit) {
    const { gl } = kit; let high, map; const emboss = embosser(kit, .3), field = `${RAISED}float F(vec2 p){float t=uT*.035;vec2 q=rot(.3)*p;q+=.42*vec2(ns(q*.9+t),ns(q*.9+6.-t));float v=ns(q*.95+vec2(t,1.))*.66+ns(q*2.05+vec2(3.,-t*1.3))*.27+ns(q*4.2+t)*.07+.1*(q.x*.55-q.y*.35);if(uWove.x>0.){float w=raised(p,swept(p,.1));v=mix(v,.1+.7*smoothstep(.12,.9,w)+(v-.45)*.1,min(artOn*1.2,1.));}return v+crest(p,.3)*.13+wake(p,13.)*.012+drops(p,.16)*1.5+dent(p,5.)*.07+uSwell*.042;}`;
    const far = kit.prog('', `${field}void main(){vec2 p=(gl_FragCoord.xy/uAt*2.-1.)*1.16;p.x*=R;o=vec4(F(p),0,0,1);}`), copy = kit.prog('', 'uniform highp sampler2D uM;void main(){o=vec4(texelFetch(uM,ivec2(gl_FragCoord.xy),0).r,0,0,1);}');
    const look = kit.prog(`#define RIM(x) .03*ns(vec2((x)*2.4,2.))+.012*ns(vec2((x)*7.,5.))\n`, `uniform sampler2D uM;uniform highp sampler2D uZ;const int N=10;float G(vec2 p){p.x/=R;return textureLod(uM,p/1.16*.5+.5,0.).r;}
vec4 spline(float x){float y=1.-x,a=x*x,b=a*x;return vec4(y*y*y,3.*b-6.*a+4.,-3.*b+3.*a+3.*x+1.,b)/6.;}vec4 slope(float x){float y=1.-x;return vec4(-y*y,3.*x*x-4.*x,-3.*x*x+2.*x+1.,x*x)*.5;}

#define ZF(i,j) texelFetch(uZ,clamp(c+ivec2(i,j),ivec2(0),m),0).r
vec3 Z(vec2 p){vec2 n=vec2(textureSize(uZ,0)),u=(p/vec2(R,1.)/1.16*.5+.5)*n-.5,f=fract(u);ivec2 c=ivec2(floor(u)),m=ivec2(n)-1;vec4 x=spline(f.x),y=spline(f.y),X=slope(f.x),Y=slope(f.y);vec4 r0=vec4(ZF(-1,-1),ZF(0,-1),ZF(1,-1),ZF(2,-1)),r1=vec4(ZF(-1,0),ZF(0,0),ZF(1,0),ZF(2,0)),r2=vec4(ZF(-1,1),ZF(0,1),ZF(1,1),ZF(2,1)),r3=vec4(ZF(-1,2),ZF(0,2),ZF(1,2),ZF(2,2));vec4 a=vec4(dot(r0,x),dot(r1,x),dot(r2,x),dot(r3,x)),b=vec4(dot(r0,X),dot(r1,X),dot(r2,X),dot(r3,X));return vec3(dot(a,y),vec2(dot(b,y),dot(a,Y))*n/(2.32*vec2(R,1.)));}
void main(){${P0}vec3 z=Z(p);float f=z.x;vec2 g=z.yz,lean=vec2(uKeys.w,uKey.y*.8-.52)*.34;float gl=max(length(g),.12),s[5];for(int k=0;k<5;k++)s[k]=G(p+vec2(-.62,.78)*(.014+.03*float(k)));
float px=2./uAt.y,left=1.,m0=swept(p,.1);vec4 w=art(p,2.6,m0);dye(p,.1);w.rgb=dip(w.rgb);float on0=artOn;vec3 c=vec3(0);for(int i=N;i>=0;i--){float k=float(i)/float(N),th=.17+.058*float(i)-dot(g,lean)*(k-.35),d=(f-th)/gl,on=i==0?1.:smoothstep(-px,px,d),sh=0.;if(i>0){for(int j=0;j<5;j++)sh+=smoothstep(-.006-.006*float(j),.012+.01*float(j),s[j]-th)*(1.-.15*float(j));sh=mix(.72,.34,uLift)*clamp(sh/3.5,0.,1.);}if(on<=0.){left*=1.-sh;continue;}dye(p+vec2(0,(k-.5)*.5),.03);vec3 pc=mix(mix(A*.5,B*.95,smoothstep(.0,.45,k)),mix(B2*1.25,mix(B2*1.5,C,.45),smoothstep(.6,1.,k)),smoothstep(.35,.8,k)),dc=mix(mix(A,B,k*1.3),C,smoothstep(.45,1.1,k));
pc=mix(pc,mix(w.rgb/max(lum(w.rgb),.02)*lum(pc),w.rgb*1.25,.45),on0*.72);dc=mix(dc,mix(dc,w.rgb/max(lum(w.rgb),.05)*lum(dc),.6),on0*.6);pc=mix(pc,dc,uLift);
float gr=ns(p*vec2(230.,210.)+float(i)*9.)*.5+ns(p*vec2(62.,480.)+float(i)*5.)*.5;pc*=.93+.13*gr;if(i==0){c+=left*pc;break;}
vec3 pl=pc*(1.+.1*dot(normalize(g+1e-4),vec2(-.6,.75))*exp(-max(d,0.)*28.));float lip=exp(-(d-.0035)*(d-.0035)/(.0022*.0022))*(.5+.5*dot(normalize(-g+1e-4),vec2(-.62,.78)));pl+=pc*lip*mix(1.1,.12,uLift);c+=left*on*pl;left*=(1.-on)*(1.-sh);if(left<.004)break;}
c*=1.+.16*(1.-uLift)*(p.y*.5-p.x*.2);dye(p,.2);o=fin(c,p);}`);
    return { size() { [high, map].forEach(kit.drop); const b = kit.box(Math.min(1000, Math.round(kit.wide / 2.2))); high = kit.tex(...b, gl.R32F, gl.NEAREST); map = kit.tex(...b, gl.R16F); }, draw(weave) { kit.pass(far, high, { uCa: emboss(weave) }); kit.pass(copy, map, { uM: high }); kit.pass(look, null, { uM: map, uZ: high }); } };
  }

  function paint(kit) {
    const { gl } = kit, flow = kit.tex(256, 256, gl.RGBA16F, gl.LINEAR, gl.REPEAT), grit = kit.tex(1024, 1024, gl.R16F, gl.LINEAR, gl.REPEAT), stir = kit.prog('', FLOW); kit.pass(stir, flow); kit.pass(stir, grit); let map, dabs;
    const vel = 'uniform sampler2D uF;vec2 vel(vec2 p){float t=uT*.006;p+=vec2(2.35,-1.4);vec4 a=textureLod(uF,p*.1+vec2(t,-t),0.),b=textureLod(uF,p*.23+vec2(-t*1.3,t)+.37,0.);vec2 k=(p-vec2(2.35,-1.4))*LK-uTouch.xy;return a.xy*.8+b.zw*.42+vec2(.16,.05)+vec2(-k.y,k.x)*uTouch.z*9.*exp(-dot(k,k)*7.);}';
    const far = kit.prog('', `${vel}uniform sampler2D uG;vec2 go(vec2 v){return v/max(length(v),.12);}void main(){${P0}vec2 f=p,b=p;float s=0.,w=0.,jt=(hs(gl_FragCoord.xy)-.5)*.0017;for(int i=0;i<17;i++){float k=1.-float(i)/17.;f+=go(vel(f))*.012;b-=go(vel(b))*.012;s+=(textureLod(uG,f*.25+jt,0.).r+textureLod(uG,b*.25+jt,0.).r)*k;w+=2.*k;}s/=w;vec2 q=p;for(int i=0;i<11;i++)q-=.075*vel(q);q+=vec2(-uT*.012,uT*.006);float str=clamp((s-.5)*5.2+.5,0.,1.);o=vec4(str*.72+ns(q*4.6+5.)*.42+crest(p+(str-.5)*.12,.13)*(.35+.5*str)+drops(p,.12)*2.6,ns(q*1.5+2.),ns(q*1.9+13.),str);}`);
    const daub = kit.prog('', `${vel}uniform sampler2D uM;void main(){${P0}vec2 far=abs(p*LK-uMark.xy);if(max(far.x,far.y)>uMark.z*1.08){o=vec4(0);return;}float m=dye(p,.1),on=0.,w=0.;vec3 c=vec3(0);float str=textureLod(uM,gl_FragCoord.xy/uAt,0.).w-.5;vec2 v=normalize(vel(p)+1e-5),f=p+vec2(-v.y,v.x)*str*.03,b=f;for(int i=0;i<8;i++){vec4 x=art(f,1.,m);c+=dip(x.rgb)*artOn;on+=artOn;x=art(b,1.,m);c+=dip(x.rgb)*artOn;on+=artOn;w+=2.;f+=normalize(vel(f)+1e-5)*.0046;b-=normalize(vel(b)+1e-5)*.0046;}o=vec4(c/max(on,1e-4),on/w);}`);
    const look = kit.prog(`#define RIM(x) .05*pow(ns(vec2((x)*4.6,1.)),3.)-.02+.014*ns(vec2((x)*17.,4.))\n`, `uniform sampler2D uM,uP;vec4 M(vec2 u){return textureLod(uM,u,0.);}void main(){vec2 u=gl_FragCoord.xy/uAt,px=1.15/vec2(textureSize(uM,0));${P0}vec4 m=M(u);dye(p+vec2(.1,-.22)*(m.w-.5)+vec2(0,(m.y-.5)*.3),.035);float x=M(u+vec2(px.x,0)).x-M(u-vec2(px.x,0)).x,y=M(u+vec2(0,px.y)).x-M(u-vec2(0,px.y)).x;float still=uWove.x>0.?1.-.42*smoothstep(.05,.5,textureLod(uP,u,0.).a):1.;vec3 n=normalize(vec3(-x*1.7*still,-y*1.7*still,.5)),L=normalize(vec3(-.6+uKeys.w*2.,.6,.52)),hv=normalize(L+vec3(0,0,1));float ao=0.;for(int i=1;i<6;i++)ao+=max(M(u+vec2(-.6/R,.6)*.0032*float(i)).x-m.x-.02*float(i),0.);ao=exp(-ao*2.2);
float a=m.y+(m.w-.5)*.2,b=m.z+(m.w-.5)*.22;vec3 k=mix(A*.9,B*1.2,smoothstep(.24,.42,a));k=mix(k,B2*1.45,smoothstep(.48,.62,b));k=mix(k,mix(B2*1.4,C,.58),smoothstep(.62,.7,a));k=mix(k,mix(A,B,.18),smoothstep(.36,.25,b)*.8);vec3 kd=mix(A*.95,B,smoothstep(.3,.45,a));kd=mix(kd,B2,smoothstep(.5,.6,b));kd=mix(kd,C,smoothstep(.56,.68,a));
if(uWove.x>0.){vec4 g=textureLod(uP,u,0.);float on=smoothstep(.03,.4,g.a+(m.w-.5)*.2*smoothstep(.0,.2,g.a));k=mix(k,g.rgb*(1.1+.42*(m.w-.5))+.008,on);kd=mix(kd,g.rgb*(.96+.3*(m.w-.5))+.03,on*.9);}k=mix(k,kd,uLift);
float d=max(dot(n,L),0.);vec3 c=k*(mix(.24,.55,uLift)+mix(1.12,.6,uLift)*d*ao)+C*pow(max(dot(n,hv),0.),20.)*mix(.24,.18,uLift)*(1.+.7*uBeat)*ao*smoothstep(.0,.5,m.w);o=fin(c,p);}`);
    return { size() { [map, dabs].forEach(kit.drop); const big = Math.min(1080, Math.round(kit.wide / 1.35)); map = kit.tex(...kit.box(big)); dabs = kit.tex(...kit.box(Math.round(big / 1.6))); }, draw(weave) { kit.pass(far, map, { uF: flow, uG: grit }); if (weave) kit.pass(daub, dabs, { uF: flow, uM: map }); kit.pass(look, null, { uM: map, uP: dabs }); } };
  }

  return {
    head: HEAD,
    mercury: { make: mercury, hush: .3, art: [.55, .8, .85] },
    grooves: { make: grooves, hush: .16, art: [.6, .85, .95], spins: true },
    strings: { make: strings, hush: .12, art: [.7, .9, .95] },
    ribbons: { make: ribbons, hush: .12, art: [.7, .9, .95] },
    paper: { make: paper, hush: .1, art: [.8, .95, 1] },
    paint: { make: paint, hush: .3, art: [.85, 1, 1] },
  };
})();
