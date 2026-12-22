// Seyirci: tek örgüde gövde, baş, iki saç kesimi, kollar ve ışık çubuğu. Kimin neyi taşıdığını gölgelendirici kişiye göre seçer.
const T = window.THREE;
// pt: 0 gövde, 1 ten, 2 saç, 3 uzun saç, 4 topuz, 5 kol, 6 ışık çubuğu. Seyirci sahneye (-z) bakar.
// hq: 0 uzak, 1 yakın, 2 kameranın önündeki sıra
export function person(hq) {
  const L = [], add = (g, pt, arm = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = g.attributes.position.count, a = new Float32Array(c * 2); for (let i = 0; i < c; i++) { a[i * 2] = arm; a[i * 2 + 1] = pt; } g.setAttribute('kind', new T.BufferAttribute(a, 2)); L.push(g); }, S = (r, a, b) => new T.SphereGeometry(r, hq ? a * hq : Math.max(5, a >> 1), hq ? b * hq : Math.max(4, b >> 1)), C = (r, l, a, b) => new T.CapsuleGeometry(r, l, hq ? a * hq : 1, hq ? b * hq : Math.max(4, b >> 1));
  add(C(0.185, 0.50, 3, 10).scale(1.18, 1, 0.80).translate(0, 0.92, 0), 0); add(S(0.13, 10, 6).scale(1.72, 0.55, 0.92).translate(0, 1.235, 0), 0); if (hq) add(new T.CylinderGeometry(0.058, 0.07, 0.14, 7, 1, true).translate(0, 1.36, 0), 1);
  add(S(0.142, 12, 9).scale(0.93, 1.13, 1).translate(0, 1.535, 0), 1); add(S(0.163, 12, 8).scale(0.99, 1.06, 1.02).translate(0, 1.572, 0.022), 2);
  add(C(0.115, 0.22, 2, 8).scale(1.22, 1, 0.62).translate(0, 1.40, 0.085), 3); add(S(0.075, 8, 6).translate(0, 1.70, 0.12), 4);
  for (const k of [-1, 1]) { add(C(0.056, 0.46, hq ? 4 : 1, 7).scale(1, 1, 1).translate(0, 0.25, 0), 5, k); add(S(0.066, 7, 5).scale(0.9, 1.2, 0.7).translate(0, 0.565, 0), 1, k); }
  add(new T.CylinderGeometry(0.017, 0.017, 0.30, 5, 1).translate(0, 0.77, 0), 6, 1); return T.mergeGeometries(L);
}
export const CROWD_VS = `attribute vec4 ip;attribute vec4 ia;attribute vec2 kind;uniform float bt;uniform float en;uniform float hy;uniform float clap;uniform float tm;uniform float rm;uniform float ph;varying vec3 vN;varying vec3 vW;varying float vD;varying vec4 vC;
float hh(float n){return fract(sin(n*91.7)*43758.5453);}
uniform vec3 pa;uniform vec3 pb;uniform vec3 rim2;
void main(){vec3 p=position;vec3 n=normal;float arm=kind.x,pt=kind.y;float cut=hh(ia.x*7.1+ia.w),glow=step(.52,hh(ia.y*5.3+ia.z));float like=step(ia.x,hy);float b=bt+(ia.y-.5)*.16;float hop=pow(abs(sin(b*3.14159)),.8)*mix(.02,.26,en*like)*(1.-rm*.7);float sway=sin(b*1.5708+ia.z*.8)*mix(.10,.05,en);
if((pt>2.5&&pt<3.5&&cut<.56)||(pt>3.5&&pt<4.5&&(cut<.40||cut>.56))||(pt>5.5&&glow<.5))p*=0.;
if(arm!=0.){float up=like*clamp(en*1.25+(ia.z-.55),0.,1.);up=max(up,ph*step(.72,ia.w)*step(0.,arm));up=max(up,glow*step(0.,arm)*(.55+.45*en));float wv=sin(b*3.14159+ia.y*2.)*.22*up;float a=mix(2.75,.24+ia.w*.34,up);a=mix(a,.10+.34*abs(cos(b*3.14159)),clap*like);
float el=max(p.y-.27,0.),bend=(.30+.55*(1.-up)+.25*ia.z)*smoothstep(.20,.34,p.y);if(el>0.){float cb=cos(bend),sb=sin(bend);p=vec3(p.x*cb-el*sb*arm,.27+el*cb+p.x*sb*arm,p.z-el*.22*up);n.xy=mat2(cb,sb*arm,-sb*arm,cb)*n.xy;}
a=a*arm;float q=a+wv,ca=cos(q),sa=sin(q);p.xy=mat2(ca,-sa,sa,ca)*p.xy;n.xy=mat2(ca,-sa,sa,ca)*n.xy;p+=vec3(.225*arm,1.23,0.);p.z-=up*.12;}
p.x+=sway*p.y*.35;p*=ip.w;p.y+=hop;
float t=hh(ia.z*3.7+ia.y*11.);vec3 sh=t<.42?vec3(.05,.05,.06):t<.60?vec3(.62,.60,.56):t<.74?pa*.55:t<.86?pb*.7:vec3(.10,.13,.22);vec3 sk=mix(vec3(.62,.37,.24),vec3(.20,.10,.06),hh(ia.w*17.)*hh(ia.x*3.));vec3 hr=mix(vec3(.018,.013,.011),vec3(.16,.08,.035),step(.7,hh(ia.y*29.)));
vC=pt<.5?vec4(sh,0.):pt<1.5?vec4(sk,0.):pt<4.5?vec4(hr,0.):pt<5.5?vec4(mix(sk,sh,step(position.y,.20+.36*step(.5,hh(ia.z*9.)))),0.):vec4(hh(ia.x*13.)<.6?pa:mix(rim2,pb,step(.8,hh(ia.x*13.))),1.);
vec3 w=ip.xyz+p;vN=n;vW=w;vD=ip.z;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
// Işık sahneden gelir: yüzü sahneye dönük yanlar aydınlanır, arkadan bakınca kenar ışığı kalır
export const CROWD_FS = `uniform vec3 rim;uniform vec3 rim2;uniform float en;uniform float od;uniform float bt;varying vec3 vN;varying vec3 vW;varying float vD;varying vec4 vC;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);
if(vC.a>.5){float e=.45+.75*en;gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.72,.30),od)*(1.5+.8*pow(abs(dot(n,v)),3.))*e,1.);return;}
float fd=1./(1.+max(vD-5.,0.)*.16);vec3 L=mix(rim*.55+rim2*.45,vec3(1.,.8,.45),od);float d=max(0.,dot(n,normalize(vec3(-vW.x*.05,.42,-1.))));float f=pow(1.-abs(dot(n,v)),3.2)*smoothstep(-.25,.85,n.y+.25*abs(n.x));
vec3 c=vC.rgb*(vec3(.022)+rim*.05*en+L*d*(.16+.75*en)*fd)+L*f*(.10+.62*en)*fd*(.35+vC.rgb)+vec3(.0025);c*=smoothstep(30.,8.,vD)*.75+.25;gl_FragColor=vec4(c,1.);}`;
