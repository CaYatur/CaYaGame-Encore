// Tizemi: GLB'yi yükler, çizgi film gölgelendirmesi ve kontur uygular, tarz, yüz ve saç fiziğini yönetir.
import { fetchGz } from '../gz.js';
export const STYLES = {
  sahne: { name: { tr: 'Sahne', en: 'Stage' }, skin: '#fddcc8', siyah: '#1d1c24', beyaz: '#fbf8f7', kirmizi: '#e8213c', metal: '#b3bacb', isik: '#ff5a45', hair: ['#332b47', '#8f1738', '#f02a48', '#b9a8dc'], iris: null, ek: [] },
  gece: { name: { tr: 'Gece', en: 'Midnight' }, skin: '#f8d8cc', siyah: '#171a33', beyaz: '#2c3158', kirmizi: '#9b7bff', metal: '#c9cdf0', isik: '#b9a2ff', hair: ['#dfe2f2', '#bcb6ea', '#7d5fe6', '#ffffff'], iris: ['#2a1a6b', '#b7a4ff'], ek: ['vizor'] },
  gunduz: { name: { tr: 'Gündüz', en: 'Daylight' }, skin: '#fddcc6', siyah: '#3d5a80', beyaz: '#fffaf0', kirmizi: '#ff8a5c', metal: '#e8dcc6', isik: '#ffc56b', hair: ['#6b3f2a', '#b06a3e', '#f2b277', '#ffe2bd'], iris: ['#1f4f74', '#8fd6f0'], ek: ['kurdele'] },
  neon: { name: { tr: 'Neon', en: 'Neon' }, skin: '#f7d3c1', siyah: '#101216', beyaz: '#23262f', kirmizi: '#c8f53a', metal: '#8d94a3', isik: '#d8ff52', hair: ['#263036', '#2f5228', '#c0f032', '#9cc4aa'], iris: ['#2c5a10', '#e3ff7a'], ek: ['kulak'] },
  altin: { name: { tr: 'Altın Encore', en: 'Gold Encore' }, skin: '#fbdac6', siyah: '#5b1a2a', beyaz: '#fff8ea', kirmizi: '#d9a02e', metal: '#ffdf8f', isik: '#ffd35c', hair: ['#6a2036', '#a3472f', '#f4c04e', '#e8a08a'], iris: ['#7a3d08', '#ffd76a'], ek: ['kurdele'] }
};
const VS = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW; varying vec3 vP; uniform float uOut; uniform float uBias; uniform float uGeri; uniform float uBacak; uniform vec2 uKalk; uniform float uAsp; uniform float uSoft; varying float vK; varying float vT;
#ifdef DECAL
varying vec3 vD;
#endif
void main(){ vUv=uv; vP=position; vK=1.; vT=.5;
#ifdef USE_COLOR
vK=color.r;
#endif
#ifdef USE_COLOR_ALPHA
vK=color.r; vT=color.a;
#endif
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
// çorabın altında kalan ten biraz içeride durur, diz bükülünce kumaştan taşmaz
if(uBacak>1.5&&uBacak<2.5&&position.x>0.&&position.x<.20)transformed.xz-=(position.xz-vec2(.072,0.))*.22*smoothstep(.30,.34,position.y)*(1.-smoothstep(.60,.64,position.y));
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); vV=normalize(cameraPosition-w.xyz); vec4 p=projectionMatrix*viewMatrix*w;
#ifdef OUTLINE
vec2 n=normalize((projectionMatrix*viewMatrix*vec4(vN,0.)).xy+1e-5); float kal=(uSoft>.07?1.1:1.)*min(max(uOut*p.w,.0011*projectionMatrix[1][1]),.0040*projectionMatrix[1][1]);
#ifdef USE_COLOR_ALPHA
if(uSoft<.07)kal*=color.a; // sivri saç ucunda kontur incelir
#endif
p.xy+=n*vec2(1./uAsp,1.)*kal; vec4 q=viewMatrix*w; q.z-=.009*-q.z*uBias; q=projectionMatrix*q; p.z=q.z/q.w*p.w;
#endif
#ifdef DECAL
mat3 hm=mat3(modelMatrix);
#ifdef USE_SKINNING
hm=hm*mat3(skinMatrix);
#endif
vD=(cameraPosition-w.xyz)*hm; // bakış yönü, başın kendi ekseninde
vec4 q=viewMatrix*w; q.z+=.0075; q=projectionMatrix*q; p.z=q.z/q.w*p.w;
#endif
// etek altı: şort ve üst bacak derinlikte biraz geride çizilir, dans ederken pilelerin arasından görünmez. Bacak kalktıkça (uKalk: sol, sağ) çorap ve bant da eteğin arkasına geçer
if(uBacak>0.){ float k=position.x>0.?uKalk.x:uKalk.y, g=(uGeri*smoothstep(.54,.66,position.y)*(1.-smoothstep(1.02,1.05,position.y))+.17*k*smoothstep(.48-.06*k,.64-.08*k,position.y)*(1.-smoothstep(1.02,1.05,position.y))*(uBacak>2.5?step(position.y,.70):1.))*step(abs(position.x),.20); vec4 a=viewMatrix*w,c=projectionMatrix*a; a.z-=g; a=projectionMatrix*a; p.z+=(a.z/a.w-c.z/c.w)*p.w; }
gl_Position=p; }`;
const FS = `varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW; varying vec3 vP; uniform float uFab; uniform vec3 uC,uS,uL,uLC,uAmb,uRim,uH0,uH1,uH2,uHS; uniform vec2 uOff; uniform float uKind,uTone,uGlow,uIr,uAl,uLin,uSoft; uniform vec3 uI0,uI1; uniform sampler2D uMap; varying float vK; varying float vT;
#ifdef DECAL
varying vec3 vD; uniform vec4 uMo;
// ağız içi: yüzeydeki noktadan içeri ışın gider; önce kavisli üst dişler, sonra dil, en arkada karanlık boşluk (metre)
vec3 agizIci(vec2 c,vec3 r,float gol){ vec2 p=vec2((c.x-.5)*.072,(1.-c.y)*.054); vec2 e=r.xy/max(-r.z,.25); vec3 o;
 vec2 b=p+e*.024; float ic=length((b-vec2(0.,.026))/vec2(.017,.015)); o=mix(vec3(.52,.09,.15),vec3(.26,.04,.08),smoothstep(.15,1.15,ic));
 if(uMo.y>0.){ vec3 ce=vec3(0.,uMo.y-.0050,-.0125),ra=vec3(.0112,.0078,.0105),q0=(vec3(p,0.)-ce)/ra,qd=vec3(e,-1.)/ra; float A=dot(qd,qd),B=dot(q0,qd),C=dot(q0,q0)-1.,D=B*B-A*C; float t=(-B-sqrt(max(D,0.)))/A; vec3 n=q0+qd*t; float kd=smoothstep(0.,.12*A,D); vec3 dil=mix(vec3(.80,.32,.36),vec3(1.,.56,.54),smoothstep(-.25,.75,n.y*.65+n.z*.55)); dil*=1.-.16*exp(-pow(n.x*7.,2.))*step(0.,n.z); o=mix(o,dil,kd); }
 if(uMo.x>0.){ vec2 h=p+e*.0030; h=p+e*(.0030+9.*h.x*h.x); float al=uMo.x+4.*h.x*h.x; float fw=fwidth(h.y)+1e-5; float m=smoothstep(al-fw,al+fw,h.y); float kal=smoothstep(al-.0011-fw,al-.0011+fw,h.y); o*=1.-.45*smoothstep(al-.0045,al,h.y); o=mix(o,vec3(.78,.70,.74),kal*(1.-m)); vec3 di=vec3(1.,.985,.965)*mix(1.,.86,smoothstep(.0060,.0135,abs(h.x))); o=mix(o,di,m); }
 return o*mix(.74,1.,gol); }
#endif
// kumaş: duruş pozundaki konumdan hesaplanır, hareket edince kaymaz; piksele sığmayan sıklıkta kendiliğinden söner
float rs(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float gur(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(rs(i),rs(i+vec3(1,0,0)),f.x),mix(rs(i+vec3(0,1,0)),rs(i+vec3(1,1,0)),f.x),f.y),mix(mix(rs(i+vec3(0,0,1)),rs(i+vec3(1,0,1)),f.x),mix(rs(i+vec3(0,1,1)),rs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dal(float c,float f){ return cos(6.2832*c)*(1.-smoothstep(.14,.36,f)); }
float cz(float x,float w){ float f=fwidth(x)+1e-6; return (1.-smoothstep(w,w+f*1.2,abs(x)))*min(1.,w*2.4/f); }
void kumas(inout float d,inout vec3 m,inout float ip){ vec3 p=vP; float y=p.y-.034,n=gur(p*24.)*.6+gur(p*66.)*.4-.5; float nk=uFab>2.5?.012:.05; d+=n*nk; m*=1.+n*nk;
 if(uFab<1.5){ float a=atan(p.x,p.z)*.105,f1=fwidth(p.x)+fwidth(p.y); bool ek=y<1.043||y>1.300; float r=dal(a/(ek?.0056:.0088),f1/(ek?.0056:.0088))*(ek?.45:.28); m*=1.03+r*.30; d+=r*.03; } // ince fitil örgü
 else if(uFab<2.5){ if(y>.30&&y<1.345&&(uFab<2.1||length(p.xz)<.24)){ float t=(p.x+p.y+p.z)/.0036; m*=1.02+.10*dal(t,(fwidth(p.x)+fwidth(p.y))/.0036); } }
 else if(y<1.36){ m*=1.+.05*dal((p.x+p.z)/.0030,(fwidth(p.x)+fwidth(p.y))/.0030)*dal(p.y/.0030,(fwidth(p.x)+fwidth(p.y))/.0030); } }
void main(){
#ifdef OUTLINE
vec3 o=uS*(uAmb+uLC*.35)*(uSoft>.07?.10:uSoft>.05?.22:.30); if(uLin>0.)o=pow(o,vec3(2.2))*uLin; gl_FragColor=vec4(o,1.); return;
#endif
vec3 N=normalize(vN),V=normalize(vV); if(!gl_FrontFacing)N=-N; float d=dot(N,uL)*.5+.5-(1.-vK)*2.; float a=1.; vec3 base=uC,sh=uS; float hi=0.; if(uFab>.5){ vec3 m=vec3(1.); float ip=0.; kumas(d,m,ip); base*=m; sh*=m; vec3 iplik=uFab<1.5?uC*1.35+.19:uFab<2.5?uC*1.4+.22:uC*.66; base=mix(base,iplik,ip*.85); sh=mix(sh,iplik*.6,ip*.85); }
if(uKind>.5&&uKind<1.5){ vec2 du=vec2(0.);
#ifdef DECAL
vec3 R=-normalize(vD);
if(uMo.w<.5){ vec2 g=vUv*vec2(4096.,3072.); g=vec2(abs(g.x-512.)-278.,g.y-414.)/vec2(122.,130.); if(vUv.y+uOff.y<.5)du=clamp(R.xy/max(-R.z,.3),-1.,1.)*vec2(1.,-1.)*.0020/vec2(.624,.468)*(1.-smoothstep(.74,1.20,length(g))); } // iris, kirpiğin gerisinde kayar
#endif
vec4 t=texture2D(uMap,vUv+uOff+du); a=t.a; if(a<.01)discard; base=t.rgb;
#ifdef DECAL
if(uMo.w>.5){ vec2 mu=vUv+uOff+vec2(0.,.5); float mk=texture2D(uMap,mu).a; if(mk>.003){ float gol=texture2D(uMap,mu-vec2(.0,.0075),2.).a*texture2D(uMap,mu-vec2(.003,.003),2.).a; base=mix(base,agizIci(vUv*4.,R,smoothstep(.1,1.,gol)),mk); a=max(a,mk); } }
#endif
if(uIr>.5){ float mx=max(base.r,max(base.g,base.b)),mn=min(base.r,min(base.g,base.b)),q=smoothstep(.10,.28,(mx-mn)/(mx+.001))*smoothstep(.05,.14,mx)*smoothstep(.85,.97,a)*step(vUv.y+uOff.y,.5); base=mix(base,mix(uI0,uI1,smoothstep(.05,.75,base.g))*(.55+.5*mx)*smoothstep(.02,.50,mx),q); } sh=base*vec3(.90,.78,.82); }
if(uKind>1.5&&uKind<2.5){ vec4 t=texture2D(uMap,vUv); base=t.r<.5?mix(uH0,uH1,t.r*2.):mix(uH1,uH2,t.r*2.-1.); base*=.66+.62*t.b; sh=base*vec3(.54,.47,.62); vec3 H=normalize(uL+V); hi=t.g*smoothstep(.15,.75,1.-abs(dot(N,V)-.62)*1.6)*smoothstep(.30,.55,d); }
float w=(uSoft>.07?.07:uFab>2.5?.02:uSoft)+fwidth(d),es=uSoft>.07?.56:uFab>2.5?.66:.46; float k=smoothstep(es-w,es+w,d); float k2=smoothstep(.24-w,.24+w,d);
vec3 c=mix(mix(sh*.80,sh,k2),base,k)*(uAmb+uLC*mix(uSoft>.07?.90:uFab>2.5?.86:.62,1.,k));
if(uSoft>.07)c*=mix(vec3(.985,.955,.95),vec3(1.),smoothstep(.55,.90,d)); // tende geniş, yumuşak ara ton: yanak ve çene yuvarlak görünür
if(uSoft>.07)c+=base*vec3(.02,-.004,-.004)*2.*k*(1.-k);
if(uSoft>.07){ float tn=clamp((.5-vT)*2.,0.,1.); c*=mix(vec3(1.),vec3(.83,.655,.625),tn*mix(.55,1.,k)); c+=uLC*vec3(.105,.095,.085)*max(vT-.5,0.)*2.*k; } // çizer gölgesi: önden ışıkta da kalır
if(uKind>1.5&&uKind<2.5)c=mix(c,uHS*(uAmb+uLC),hi*.85);
if(uKind>2.5&&uKind<3.5){ float s=pow(max(dot(N,normalize(uL+V)),0.),40.); c+=uLC*smoothstep(.2,.5,s)*.6; c*=.75+.5*smoothstep(-.3,.6,N.y); }
if(uKind<.5&&uSoft<.07&&uFab<2.5){ float koyu=1.-smoothstep(.20,.42,max(uC.r,max(uC.g,uC.b))); c*=mix(vec3(.92,.91,.95),vec3(1.),smoothstep(.62-w,.62+w,d)); c+=vec3(.050,.046,.072)*koyu*smoothstep(.835-.02,.835+.02,d); } // koyu kumaşta morumsu ışık lekesi
if(uKind<.5&&uTone>0.){ float s=max(dot(N,normalize(uL+V)),0.); c+=uLC*smoothstep(.90,.97,s)*uTone; }
float f=pow(1.-max(dot(N,V),0.),3.2)*smoothstep(-.35,.5,dot(N,normalize(vec3(-uL.x,.35,-abs(uL.z)*.6)))+.45); c+=uRim*smoothstep(.22,.55,f)*(uKind>.5&&uKind<1.5?0.:uKind>1.5&&uKind<2.5?.07:uSoft>.07?.14:.5);
c+=base*uGlow; if(uLin>0.)c=pow(max(c,0.),vec3(2.2))*uLin; gl_FragColor=vec4(c,a*uAl); }`;
export const EYE = { open: 0, half: 1, closed: 2, happy: 3, wink: 4, wide: 5, focus: 6, soft: 7 }, MOUTH = { smile: 0, a: 1, i: 2, u: 3, e: 4, o: 5, grin: 6, rest: 7 };
const IC = { 1: [174, 250], 2: [206, 0], 3: [0, 0], 4: [188, 250], 5: [0, 256], 6: [198, 264] }; // ağız içi: üst dişin alt kenarı, dilin tepesi (hücre pikseli)
// ceket kumaşı: k yay (1/s²), d sönüm (1/s), puf hava, lim içe, dışa ve yana en çok sapma (asılı boyun katı)
const CK = { on: { k: 88, d: 5.6, puf: 0.80, lim: [0.02, 0.50, 0.34] }, yan: { k: 112, d: 7, puf: 0.50, lim: [0.015, 0.30, 0.26] }, arka: { k: 100, d: 6.6, puf: 0.72, lim: [0.015, 0.36, 0.26] } };
export class Tizemi {
  constructor(T, gltf, { tex, linear = false } = {}) {
    this.T = T; this.root = gltf.scene; this.bones = {}; this.lin = linear; this.u = { uL: { value: new T.Vector3(0.45, 0.62, 0.64).normalize() }, uLC: { value: new T.Color(0.62, 0.62, 0.62) }, uAmb: { value: new T.Color(0.42, 0.42, 0.42) }, uRim: { value: new T.Color(0.9, 0.8, 0.8) }, uOut: { value: 0.0038 }, uAsp: { value: 1 }, uBias: { value: 1 }, uLin: { value: linear ? 1 : 0 }, uKalk: { value: new T.Vector2() } }; this.m = {}; this.ek = {}; const u = this.u;
    const mk = (n, kind, o = {}) => (this.m[n] = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...u, uC: { value: new T.Color(1, 1, 1) }, uS: { value: new T.Color(0.5, 0.4, 0.5) }, uH0: { value: new T.Color() }, uH1: { value: new T.Color() }, uH2: { value: new T.Color() }, uHS: { value: new T.Color() }, uOff: { value: new T.Vector2() }, uGeri: { value: { sort: 0.035, ten: 0.040 }[n] || 0 }, uBacak: { value: { sort: 1, ten: 2, siyah: 3, kirmizi: 3 }[n] || 0 }, uKind: { value: kind }, uTone: { value: 0 }, uFab: { value: { orgu: 1, siyah: 2, sort: 2, kirmizi: 2.2, beyaz: 3 }[n] || 0 }, uSoft: { value: n === 'ten' ? 0.085 : n === 'hair' ? 0.06 : 0.045 }, uGlow: { value: 0 }, uIr: { value: 0 }, uAl: { value: 1 }, uI0: { value: new T.Color() }, uI1: { value: new T.Color() }, uMo: { value: new T.Vector4(0, 0, 0, n === 'agiz' ? 1 : 0) }, uMap: { value: null } }, side: T.DoubleSide, vertexColors: n === 'ten' || n === 'hair', ...o }));
    const add = []; this.root.traverse((o) => { if (o.isBone) this.bones[o.name] = o; if (!o.isMesh) return; const n = o.material.name, kind = n === 'goz' || n === 'agiz' ? 1 : n === 'hair' ? 2 : n === 'metal' ? 3 : 0; o.frustumCulled = false; o.material = this.m[n] || mk(n, kind, kind === 1 ? { transparent: true, depthWrite: false, side: T.FrontSide, defines: { DECAL: 1 } } : n === 'cam' ? { transparent: true, depthWrite: false } : {}); const mat = this.m[n]; if (kind === 1) { mat.uniforms.uMap.value = tex[n]; o.renderOrder = 2; } if (kind === 2) mat.uniforms.uMap.value = tex.sac; if (n === 'cam') { mat.uniforms.uAl.value = 0.42; mat.uniforms.uGlow.value = 0.35; mat.uniforms.uTone.value = 0.7; o.renderOrder = 3; } let g = o; while (g && !/^ek_/.test(g.name)) g = g.parent; if (g) (this.ek[g.name.slice(3).split('_')[0].replace(/[.\d]+$/, '')] ||= []).push(o); if (n === 'isik') mat.uniforms.uGlow.value = 0.9; if (n === 'siyah' || n === 'sort') mat.uniforms.uTone.value = 0.05; if (kind !== 1 && n !== 'isik' && n !== 'cam') add.push(o); });
    this.outs = add.map((o) => { const k = new T.SkinnedMesh(o.geometry, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: { OUTLINE: 1 }, uniforms: o.material.uniforms, side: T.BackSide, vertexColors: o.material === this.m.hair })); k.bind(o.skeleton, o.bindMatrix); k.frustumCulled = false; k.position.copy(o.position); k.quaternion.copy(o.quaternion); k.scale.copy(o.scale); o.parent.add(k); for (const e in this.ek) if (this.ek[e].includes(o)) this.ek[e].push(k); return k; });
    this.rest = {}; for (const n in this.bones) this.rest[n] = this.bones[n].quaternion.clone(); this.setup(); this.style('sahne'); this.eyes('open'); this.mouth('smile');
  }
  // renkler ham sRGB tutulur; doğrusal çizim hattında (linear) gölgelendirici çıkışta çevirir
  col(h) { const n = parseInt(h.slice(1), 16); return new this.T.Color().setRGB((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, this.T.ColorManagement ? this.T.ColorManagement.workingColorSpace : undefined); }
  style(id) { const s = STYLES[id] || STYLES.sahne; this.sid = id; const sh = { ten: [0.955, 0.80, 0.765], beyaz: [0.835, 0.82, 0.92], siyah: [0.55, 0.52, 0.66], sort: [0.55, 0.52, 0.66], orgu: [0.60, 0.56, 0.70], kirmizi: [0.72, 0.42, 0.58], metal: [0.5, 0.5, 0.62], isik: [1, 0.7, 0.7] }; for (const n in this.m) { const U = this.m[n].uniforms; if (n === 'hair') { ['uH0', 'uH1', 'uH2', 'uHS'].forEach((k, i) => U[k].value.copy(this.col(s.hair[i]))); U.uS.value.copy(this.col(s.hair[0])).multiplyScalar(0.6); continue; } if (n === 'goz') { U.uIr.value = s.iris ? 1 : 0; if (s.iris) { U.uI0.value.copy(this.col(s.iris[0])); U.uI1.value.copy(this.col(s.iris[1])); } } const h = n === 'ten' ? s.skin : n === 'cam' ? s.isik : n === 'orgu' || n === 'sort' ? s.siyah : s[n]; if (!h) continue; U.uC.value.copy(this.col(h)); const q = sh[n] || [0.6, 0.55, 0.65]; U.uS.value.setRGB(U.uC.value.r * q[0], U.uC.value.g * q[1], U.uC.value.b * q[2]); } for (const e in this.ek) for (const o of this.ek[e]) o.visible = s.ek.includes(e); }
  cell(n, i) { const m = this.m[n]; if (m) m.uniforms.uOff.value.set((i % 4) * 0.25, (i >> 2) * 0.25); if (n === 'agiz' && m) { const y = (p) => (p ? (384 - p) * 0.000140625 : 0), a = IC[i] || [0, 0]; m.uniforms.uMo.value.set(y(a[0]), y(a[1]), 0, 1); } }
  eyes(k) { this.cell('goz', EYE[k] ?? k); } mouth(k) { this.cell('agiz', MOUTH[k] ?? k); }
  // ---- iskelet: açılar derece, modelin kendi eksenlerinde (x: kendi solu, y: yukarı, z: ön) ve üst kemiğe göre
  setup() {
    const T = this.T; this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert(), R = {}; for (const n in this.bones) { const b = this.bones[n], m = inv.clone().multiply(b.matrixWorld), p = new T.Vector3(), q = new T.Quaternion(); m.decompose(p, q, new T.Vector3()); R[n] = { p, q, l: b.quaternion.clone(), lp: b.position.clone(), par: b.parent && b.parent.isBone ? b.parent.name : null }; }
    this.R = R; this._e = new T.Euler(); this._q = new T.Quaternion(); this._q2 = new T.Quaternion(); this._v = Array.from({ length: 10 }, () => new T.Vector3()); this.base = { ...{ hips: [0, 0, 0] } };
    // yaylı zincirler
    const ch = (names, o) => names.map((n, i) => { const nx = names[i + 1]; const tip = nx ? R[nx].p.clone() : o.uc ? R[n].p.clone().add(new T.Vector3(...o.uc)) : R[n].p.clone().add(R[n].p.clone().sub(R[names[i - 1] || n].p).multiplyScalar(0.9)); return { n, rest: tip.clone().sub(R[n].p), len: Math.max(0.02, tip.distanceTo(R[n].p)), cur: null, prev: null, ...o, dis: o.lim && tip.clone().setY(0).normalize(), k: o.k * (1 - 0.55 * i / names.length) }; }); const seq = (p, n) => Array.from({ length: n }, (_, i) => p + (i + 1));
    const ch2 = (y, q) => { const c = ch(['sacYan1' + y, 'sacYan2' + y], { k: 60, d: 16, g: 3 }); Object.assign(c[0], { yan: y, kay: [q * -0.006, 0, 0.016] }); return [c]; };
    this.springs = [ch(seq('kuyruk', 7), { k: 26, d: 13, g: 9, col: 1 }), ...ch2('L', 1), ...ch2('R', -1), ...Array.from({ length: 8 }, (_, i) => ch([`etek${i + 1}a`, `etek${i + 1}b`], { k: 95, d: 20, g: 2.5, skirt: 1 })),
      // saçın dökülen uçları. uc: kemiğin ucu (metre), kac ve kay: o yandaki kol kalkınca ucun ve kökün kaçışı, lim: içe, dışa ve yana en çok sapma (boyunun katı)
      ...[1, -1].flatMap((q) => { const s = q > 0 ? 'L' : 'R'; return [ch(['sacUc' + s], { k: 28, d: 6, g: 6, puf: 0.60, uc: [q * 0.028, -0.105, -0.006], yan: s, kay: [q * -0.036, 0, -0.026], kac: [q * -0.120, 0, -0.080], lim: [0.06, 0.45, 0.40] }), ch(['sacArka' + s], { k: 25, d: 6, g: 6, puf: 0.60, uc: [q * 0.013, -0.092, -0.028], yan: s, kay: [q * -0.012, 0, 0], kac: [q * -0.050, 0, -0.020], lim: [0.06, 0.45, 0.40] })]; })].filter((c) => R[c[0].n]);
    // ceketin eteği: sol önden arkaya, oradan sağ öne beş sütun, her biri iki parça. kal: kol kalkınca yukarı çekilme (sol, sağ; metre)
    this.ceket = R.montArka2 && [['mont1L', 'mont2L', [0, -0.088, -0.0025], CK.on, [0.016, 0]], ['montYanL', 'montYan2L', [-0.001, -0.088, 0], CK.yan, [0.028, 0]], ['montArka', 'montArka2', [0, -0.088, -0.004], CK.arka, [0.010, 0.010]], ['montYanR', 'montYan2R', [0.001, -0.088, 0], CK.yan, [0, 0.028]], ['mont1R', 'mont2R', [0, -0.088, -0.0025], CK.on, [0, 0.016]]].map(([a, b, uc, o, kal]) => { const A = R[a].p, B = R[b].p, U = B.clone().add(new T.Vector3(...uc)), V = () => Array.from({ length: 6 }, () => new T.Vector3()), dis = U.clone().setZ(U.z).setY(0).normalize(); return { ...o, a, b, kal, U, r: [B.clone().sub(A), U.clone().sub(B)], L: [B.distanceTo(A), U.distanceTo(B)], dis, yan: new T.Vector3(dis.z, 0, -dis.x), S: V(), E: V(), W: V(), P: V(), T: V().slice(0, 4), f: 0, faz: Math.atan2(dis.x, dis.z) }; });
    if (this.ceket) this.ceket.bag = [0, 1, 2, 3].map((i) => [this.ceket[i], this.ceket[i + 1]]).map(([a, b]) => [a, b, R[a.b].p.distanceTo(R[b.b].p), a.U.distanceTo(b.U)]);
  }
  rot(n, x = 0, y = 0, z = 0) { const r = this.R[n]; if (!r) return; const P = r.par ? this.R[r.par].q : null, k = Math.PI / 180; this._q.setFromEuler(this._e.set(x * k, y * k, z * k, 'YZX')); const b = this.bones[n]; if (P) b.quaternion.copy(this._q2.copy(P).invert()).multiply(this._q).multiply(P).multiply(r.l); else b.quaternion.copy(this._q).multiply(r.l); }
  // p: { kemik: [x, y, z], hip: [x, y, z] (metre), footL/footR: [x, y, z, yön], parmak: {L, R: 0 açık - 1 yumruk} }
  apply(p) {
    for (const n in this.R) if (!/^(kuyruk|sac|etek|mont)/.test(n)) this.rot(n, ...(p[n] || [0, 0, 0])); const h = p.hip || [0, 0, 0], H = this.bones.hips; H.position.copy(this.R.hips.lp); if (H.parent) { const v = this._v[0].set(h[0], h[1], h[2]); H.position.add(v); }
    for (const s of ['L', 'R']) { const c = (p.fist && p.fist[s]) ?? 0.25, sg = s === 'L' ? 1 : -1, pt = p.point && p.point[s], vs = p.peace && p.peace[s]; for (const f of ['index', 'middle', 'ring', 'little']) for (let k = 1; k <= 3; k++) { const open = (pt && f === 'index') || (vs && (f === 'index' || f === 'middle')); const a = open ? -11 : (vs || pt ? 1 : Math.min(1, c * YUM[f])) * (k === 1 ? 72 : k === 2 ? 92 : 60); this.curl(`${f}${k}${s}`, a, s, 0, vs && open && k === 1 ? (f === 'index' ? 13 : -11) : 0); } for (let k = 1; k <= 3; k++) this.curl(`thumb${k}${s}`, ((vs || pt) ? 0.9 : c) * (k === 1 ? 40 : 38), s, 1); }
    this.root.updateMatrixWorld(true); for (const s of ['L', 'R']) this.leg(s, p['foot' + s + 'At'] || [0, 0, 0, 0]);
  }
  curl(n, deg, s, th, ac = 0) { const r = this.R[n]; if (!r) return; const T = this.T, h = this.R['hand' + s], f = this.R['middle1' + s], a = this._v[1].copy(f.p).sub(h.p).normalize(), side = this._v[2].set(0, 0, 1).addScaledVector(a, -a.z).normalize(); const sg = s === 'L' ? -1 : 1; let ax = side; if (th) ax = this._v[3].copy(side).multiplyScalar(0.55).addScaledVector(a, -1).normalize(); this._q.setFromAxisAngle(ax, sg * deg * Math.PI / 180); if (ac) this._q.premultiply(this._q2.setFromAxisAngle(this._v[3].crossVectors(a, side).normalize(), ac * Math.PI / 180)); const P = this.R[r.par].q; this.bones[n].quaternion.copy(this._q2.copy(P).invert()).multiply(this._q).multiply(P).multiply(r.l); }
  wq(n, q) { const b = this.bones[n]; b.parent.getWorldQuaternion(this._q2); b.quaternion.copy(this._q2.invert()).multiply(q); b.updateMatrixWorld(true); }
  // iki kemikli bacak çözümü: ayak yerinde kalır
  leg(s, at) {
    const T = this.T, [v0, v1, v2, v3, v4, v5] = this._v, U = 'upperLeg' + s, L = 'lowerLeg' + s, F = 'foot' + s, R = this.R, rq = this.root.getWorldQuaternion(new T.Quaternion()), rs = this.root.getWorldScale(new T.Vector3()).x; const A = this.bones[U].getWorldPosition(new T.Vector3()), tg = this.root.localToWorld(new T.Vector3(R[F].p.x + at[0], R[F].p.y + at[1], R[F].p.z + at[2])), l1 = R[L].p.distanceTo(R[U].p) * rs, l2 = R[F].p.distanceTo(R[L].p) * rs; const d = tg.clone().sub(A); let D = d.length(); D = Math.min(D, (l1 + l2) * 0.9995); d.normalize(); const yaw = (at[3] || 0) * Math.PI / 180, pole = new T.Vector3(Math.sin(yaw * 0.8) + (s === 'L' ? 0.10 : -0.10), 0, Math.cos(yaw * 0.8)).applyQuaternion(rq); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), sa = Math.sqrt(Math.max(0, 1 - ca * ca)), K = A.clone().addScaledVector(d, l1 * ca).addScaledVector(pole, l1 * sa), E = A.clone().addScaledVector(d, D);
    const aim = (n, from, to, a, b) => { const rd = R[b].p.clone().sub(R[a].p).normalize(), nd = to.clone().sub(from).normalize(), rx = new T.Vector3(1, 0, 0), nx = new T.Vector3().crossVectors(nd, pole).normalize().multiplyScalar(-1); const m = (y, x) => { const z = new T.Vector3().crossVectors(x, y).normalize(), xx = new T.Vector3().crossVectors(y, z).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xx, y, z)); }; const q = m(nd, nx).multiply(m(rd, new T.Vector3().crossVectors(rd, new T.Vector3(0, 0, 1)).normalize().multiplyScalar(-1)).invert()); this.wq(n, q.multiply(R[n].q)); };
    aim(U, A, K, U, L); aim(L, K, E, L, F); const q = rq.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler((at[4] || 0) * Math.PI / 180, yaw, 0, 'YXZ'))); this.wq(F, q.multiply(R[F].q)); if (at[4]) this.rot('toes' + s, -at[4] * 0.8); else this.rot('toes' + s);
  }
  // saç, ceket ve etek yayları
  physics(dt) {
    const T = this.T; dt = Math.min(dt, 0.05); const n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n, A = new T.Vector3(), q = new T.Quaternion(), t = new T.Vector3(), v = new T.Vector3(), m = new T.Quaternion(), o = new T.Quaternion(); this.root.updateMatrixWorld(true); const s = this.root.getWorldScale(new T.Vector3()).x, C = this.colliders(s), K = this.kalk();
    const E = this.springs.filter((c) => c[0].skirt), D = this._d ||= E.map(() => new T.Vector3());
    // aşağı inerken altına hava dolan kumaş dışa kabarır; dururken hafif bir esinti kalır
    // kol havaya kalkınca o yandaki saç uçları kolun içinden geçmez, içeri ve arkaya çekilir. kolEsik: başlama eşiği (chibide baş büyük, saç yana açılan kola da değer)
    const KL = {}; for (const y of ['L', 'R']) { const k = this.bones['upperArm' + y].getWorldPosition(A).y, u = (this.bones['lowerArm' + y].getWorldPosition(v).y - k) / (this.R['lowerArm' + y].p.distanceTo(this.R['upperArm' + y].p) * s), w = cl((u - (this.kolEsik ?? 0.25)) / 0.55); KL[y] = w * w * (3 - 2 * w); }
    const rz = (this.rz = (this.rz || 0) + dt);
    if (dt > 0) for (const c of this.springs) for (const j of c) if (j.lim) { const y = this.bones[j.n].getWorldPosition(A).y; j.f = j.y === undefined || !j.cur ? 0 : Math.min(0.32, Math.max(0, (j.y - y) / (dt * s) * j.puf)) + 0.02 + 0.02 * Math.sin(rz * 1.7 + 3 * j.dis.x + 1.5 * j.dis.z); j.y = y; }
    for (let i = 0; i < n; i++) { if (E[0][0].t) for (let l = 0; l < 2; l++) { E.forEach((c, m) => D[m].copy(c[l].cur).sub(c[l].t)); E.forEach((c, m) => { const a = D[(m + E.length - 1) % E.length], b = D[(m + 1) % E.length]; c[l].cur.addScaledVector(D[m], -0.3).addScaledVector(a, 0.15).addScaledVector(b, 0.15); }); } for (const c of this.springs) for (const j of c) { const b = this.bones[j.n], r = this.R[j.n]; if (j.kay && !i) { b.position.copy(r.lp).addScaledVector(v.set(...j.kay).applyQuaternion(q.copy(this.R[r.par].q).invert()), KL[j.yan]); b.updateMatrixWorld(true); } b.getWorldPosition(A); b.parent.getWorldQuaternion(q); const pr = this.R[r.par].q; const dir = j.rest.clone().normalize().applyQuaternion(pr.clone().invert()).applyQuaternion(q); t.copy(dir); if (j.skirt && K[j.n]) t.applyQuaternion(K[j.n]); t.multiplyScalar(j.len * s).add(A); if (j.kac && KL[j.yan]) { m.copy(q).multiply(o.copy(pr).invert()); t.addScaledVector(v.set(...j.kac).applyQuaternion(m), KL[j.yan] * s).sub(A).setLength(j.len * s).add(A); } j.t = (j.t || new T.Vector3()).copy(t); if (!j.cur || j.cur.distanceTo(t) > 0.9 * s) { j.cur = t.clone(); j.prev = t.clone(); } if (j.lim) { m.copy(q).multiply(o.copy(pr).invert()); if (j.f) t.addScaledVector(v.copy(j.dis).applyQuaternion(m), j.f * j.len * s); } v.copy(j.cur).sub(j.prev).multiplyScalar(Math.exp(-j.d * h)); j.prev.copy(j.cur); j.cur.add(v).addScaledVector(t.sub(j.cur), Math.min(1, j.k * h * h * 9)); const gg = j.g * h * h * s; j.cur.y -= gg; if (j.lim) j.cur.addScaledVector(v.set(0, 1, 0).applyQuaternion(m), gg); const fix = () => { v.copy(j.cur).sub(A).normalize(); j.cur.copy(A).addScaledVector(v, j.len * s); }; if (j.lim) this.sinir(j, m, s); fix(); const L = j.skirt ? C.skirt : j.col ? C.hair : null; if (L) { for (const [p0, p1, r0] of L) { const rad = j.skirt && j.n.endsWith('b') ? r0 * 1.24 : r0; const ab = v.copy(p1).sub(p0), u = Math.max(0, Math.min(1, j.cur.clone().sub(p0).dot(ab) / (ab.lengthSq() + 1e-9))), cp = p0.clone().addScaledVector(ab, u), e = j.cur.clone().sub(cp), l = e.length(); if (l < rad) j.cur.copy(cp).addScaledVector(e.multiplyScalar(1 / (l + 1e-6)), rad); } fix(); }
      const nd = v.copy(j.cur).sub(A).normalize(), dq = new T.Quaternion().setFromUnitVectors(dir, nd); this.wq(j.n, dq.multiply(q).multiply(pr.clone().invert()).multiply(r.q)); } }
    if (this.ceket) this.kumas(dt, s, C.kol);
  }
  // ceketin eteği tek parça kumaş gibi: sütunlar komşusunu çeker, alt parça üsttekini geriden izler, uçta sert durmaz. Kemikler karede bir kez yazılır
  kumas(dt, s, kol) {
    const T = this.T, K = this.ceket, [v, e, w, x] = (this._k ||= Array.from({ length: 4 }, () => new T.Vector3())), q = (this._kq ||= new T.Quaternion()), qh = (this._kh ||= new T.Quaternion()), B = this.bones, R = this.R, n = Math.max(1, Math.ceil(dt * 120 - 0.01)), h = dt / n, hb = h > 0 && K.h ? h / K.h : 1;
    B.spine.getWorldQuaternion(q).multiply(this._q.copy(R.spine.q).invert()); B.hips.getWorldQuaternion(qh).multiply(this._q.copy(R.hips.q).invert());
    const kalk = ['L', 'R'].map((y) => { const u = (B['lowerArm' + y].getWorldPosition(v).y - B['upperArm' + y].getWorldPosition(w).y) / (R['lowerArm' + y].p.distanceTo(R['upperArm' + y].p) * s), a = cl((u + 0.35) / 1.25); return a * a * (3 - 2 * a); });
    // E: bu karenin hedefi, S: önceki kareninki. 0 kök, 1-2 parçaların duruşu, 3 dışa, 4 yana, 5 alt ucun kalçaya göre yeri
    for (const c of K) {
      const [A, r0, r1, d, y, H] = c.E; c.E.forEach((p, i) => c.S[i].copy(p)); B[c.a].parent.updateWorldMatrix(true, false); A.copy(R[c.a].lp).applyMatrix4(B[c.a].parent.matrixWorld); const yk = A.y; A.addScaledVector(v.set(0, 1, 0).applyQuaternion(q), (kalk[0] * c.kal[0] + kalk[1] * c.kal[1] + 0.045 * c.f) * s);
      r0.copy(c.r[0]).multiplyScalar(s).applyQuaternion(q); r1.copy(c.r[1]).multiplyScalar(s).applyQuaternion(q); d.copy(c.dis).applyQuaternion(q); y.copy(c.yan).applyQuaternion(q); H.copy(c.U).sub(R.hips.p).multiplyScalar(s).applyQuaternion(qh).add(B.hips.getWorldPosition(v));
      if (!c.on || A.distanceTo(c.S[0]) > 0.9 * s) { c.E.forEach((p, i) => c.S[i].copy(p)); c.P[0].copy(A).add(r0); c.P[1].copy(c.P[0]).add(r1); for (let l = 0; l < 2; l++) { c.P[l + 2].copy(c.P[l]); c.T[l].copy(c.P[l]); } c.on = true; c.f = 0; c.y = yk; }
      // inerken altına dolan hava eteği kabartır: çabuk dolar, yavaş boşalır; dururken hafif bir esinti kalır
      if (dt > 0) { const f = Math.min(0.50, Math.max(0, (c.y - yk) / (dt * s)) * c.puf); c.f += (f - c.f) * (1 - Math.exp(-dt / (f > c.f ? 0.05 : 0.14))); } c.y = yk;
    }
    for (let i = 0; i < n; i++) {
      for (const c of K) {
        c.W.forEach((p, k) => p.lerpVectors(c.S[k], c.E[k], (i + 1) / n)); const [A, r0, r1, d, y] = c.W, P = c.P; if (!h) continue;
        for (let l = 0; l < 2; l++) {
          const p = P[l], b = P[l + 2], t = v; if (l) t.copy(P[0]).add(r1).addScaledVector(e.copy(P[0]).sub(A).sub(r0), 0.35 * c.L[1] / c.L[0]); else t.copy(A).add(r0);
          e.copy(p).sub(b).multiplyScalar(hb * Math.exp(-0.9 * h)); w.copy(t).sub(c.T[l]); e.lerp(w, 1 - Math.exp(-c.d * h)); c.T[l].copy(t); b.copy(p); p.add(e);
          const L = c.L[l] * s, k = c.k * h * h, a = w.copy(p).sub(t).dot(d) / L, z = w.dot(y) / L, yu = (u, m) => { const o = Math.abs(u) - 0.5 * m; return o > 0 ? -Math.sign(u) * 3 * o * o / (0.5 * m) : 0; };
          p.addScaledVector(w, -k).addScaledVector(d, (c.f + 0.018 + 0.018 * Math.sin(this.rz * 1.6 - 1.2 * c.faz) + (a > 0 ? yu(a, c.lim[1]) : 0)) * k * L).addScaledVector(y, yu(z, c.lim[2]) * k * L); const g = 9 * h * h * s; p.y -= g; p.addScaledVector(w.crossVectors(d, y), -g);
        }
      }
      for (let g = 0; g < 2; g++) {
        // komşu sütunlar arasındaki kumaşın payı biter bitmez öteki sütunu çeker, sıkışınca az direnir
        for (const [a, b, l0, l1] of K.bag) for (let l = 0; l < 2; l++) { const L = (l ? l1 : l0) * s; e.copy(b.P[l]).sub(a.P[l]); const u = e.length(), o = u > L * 1.08 ? (u - L * 1.08) / u * 0.30 : u < L ? (u - L) / (u + 1e-9) * 0.05 : 0; a.P[l].addScaledVector(e, o); b.P[l].addScaledVector(e, -o); }
        for (const c of K) {
          const [A, r0, r1, d, y, H] = c.W, [ic, dis, yan] = c.lim; x.copy(A).add(r0); let D = c.L[0] * s;
          for (let l = 0; l < 2; l++) {
            const p = c.P[l]; if (l) { x.add(r1); D += c.L[1] * s; } e.copy(p).sub(x); const a = e.dot(d), z = e.dot(y), al = l ? Math.max(-ic * D, w.copy(H).sub(x).dot(d) - ic * D) : -ic * D; p.addScaledVector(d, Math.max(al, Math.min(Math.max(al, dis * D), a)) - a).addScaledVector(y, cl(z, -yan * D, yan * D) - z);
            if (l) this.kolit({ t: x, cur: p }, kol); const k = l ? c.P[0] : A; p.sub(k).setLength(c.L[l] * s).add(k);
          }
        }
      }
    }
    if (h) K.h = h;
    for (const c of K) { const [A, r0, r1] = c.E, b = B[c.a]; b.position.copy(A); b.parent.worldToLocal(b.position); for (let l = 0; l < 2; l++) { const m = l ? c.b : c.a; e.copy(c.P[l]).sub(l ? c.P[0] : A).normalize(); this.wq(m, new T.Quaternion().setFromUnitVectors(w.copy(l ? r1 : r0).normalize(), e).multiply(q).multiply(R[m].q)); } }
  }
  // kumaşın gövdeye girmesini ve fazla savrulmasını önler: sapma içe, dışa ve yana ayrı ayrı sınırlanır. m: duruştan şimdiye dönüş
  sinir(j, m, s) { const T = this.T, V = (this._s ||= [0, 0, 0].map(() => new T.Vector3())), e = V[0].copy(j.cur).sub(j.t), n = V[1].copy(j.dis).applyQuaternion(m), y = V[2].set(j.dis.z, 0, -j.dis.x).applyQuaternion(m), L = j.len * s, a = e.dot(n), b = e.dot(y), [ic, dis, yan] = j.lim; j.cur.addScaledVector(n, cl(a, -ic * L, dis * L) - a).addScaledVector(y, cl(b, -yan * L, yan * L) - b); }
  // sallanan ceket kolun içinden geçmez: uç, ön kola duruştakinden daha çok giremez
  kolit(j, K) { const a = this._v[7], b = this._v[8], c = this._v[9], yak = (p, p0, p1, o) => { a.copy(p1).sub(p0); return p.distanceTo(o.copy(p0).addScaledVector(a, cl(b.copy(p).sub(p0).dot(a) / (a.lengthSq() + 1e-9)))); }; for (const [p0, p1, r] of K) { const e = Math.min(r, yak(j.t, p0, p1, c)), l = yak(j.cur, p0, p1, c); if (l < e) j.cur.sub(c).multiplyScalar(e / (l + 1e-6)).add(c); } }
  // kalkan bacak eteği de kaldırır: her pile için, önündeki bacağın açısı kadar dönüş. Bacaklar aşağıdayken boştur
  kalk() {
    const T = this.T, w = (n) => this.bones[n].getWorldPosition(new T.Vector3()), ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, hq = this.bones.hips.getWorldQuaternion(new T.Quaternion()).multiply(this.R.hips.q.clone().invert()), alt = new T.Vector3(0, -1, 0).applyQuaternion(hq), O = {};
    const B = ['L', 'R'].map((y) => { const d = w('lowerLeg' + y).sub(w('upperLeg' + y)).normalize(), m = d.clone().addScaledVector(alt, -d.dot(alt)), a = Math.acos(Math.max(-1, Math.min(1, d.dot(alt)))); return { a, m: m.normalize(), e: new T.Vector3().crossVectors(alt, d).normalize(), sol: y === 'L' ? 1 : -1 }; });
    this.u.uKalk.value.set(ss(0.3, 1.2, B[0].a), ss(0.3, 1.2, B[1].a));
    for (let i = 1; i <= 8; i++) { const n = `etek${i}a`, o = this.R[n].p.clone().sub(this.R.hips.p).setY(0).normalize(), x = o.x, t = new T.Vector3(); o.applyQuaternion(hq); for (const b of B) t.addScaledVector(b.e, Math.min(0.5, Math.max(0, b.a - 0.3)) * ss(0.35, 0.8, b.a) * ss(-0.25, 0.65, b.m.dot(o)) * ss(-0.55, 0.55, x * b.sol)); const l = t.length(); if (l > 1e-5) O[n] = new T.Quaternion().setFromAxisAngle(t.multiplyScalar(1 / l), l); }
    return O;
  }
  colliders(s) { const T = this.T, w = (n) => this.bones[n].getWorldPosition(new T.Vector3()); const kL = w('lowerLegL'), kR = w('lowerLegR'), hL = w('upperLegL'), hR = w('upperLegR'), N = w('neck'), S = w('spine'), H = w('head'); return { kol: ['L', 'R'].map((y) => [w('lowerArm' + y), w('middle1' + y), 0.056 * s]), skirt: [[hL, kL, 0.084 * s], [hR, kR, 0.084 * s]], hair: [[S, N, 0.150 * s], [w('upperArmL'), w('lowerArmL'), 0.055 * s], [H.clone(), H.clone().add(new T.Vector3(0, 0.09 * s, 0)), 0.115 * s]] }; }
  // Canlı gösteri. c: { t (sn), beat (kesirli vuruş), kind ('intro' | 'verse' | 'chorus' ...), energy 0-1, on (şu an söylüyor), hi 0-1 (tizlik), long, since (hecenin başından beri sn), vowel, cheer, sad 0-1 }. this.force: tek hareketi zorlar
  perform(dt, c) {
    const S = (this.sh ||= { mv: 'idle', old: 'idle', k: 1, bar: -1, bl: 2, sd: 7, on: 0, up: 0, sad: 0, ly: 0 }), rnd = () => ((S.sd = (S.sd * 16807) % 2147483647) / 2147483647), D = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt)), bar = Math.floor(c.beat / 8), sad = c.sad || 0, big = c.kind === 'chorus' || c.kind === 'drop' || c.kind === 'solo';
    if (dt < 0 || dt > 1) { this.reset(); dt = 0; }
    const want = this.force || (sad > 0.6 || c.still ? 'idle' : null); if (bar !== S.bar || (want && S.mv !== want)) { S.bar = bar; const pool = want ? [want] : c.cheer ? ['hype', 'peace'] : big ? ['step', 'hype', 'sing', 'point', 'step', 'peace'] : c.kind === 'intro' || c.kind === 'outro' || c.energy < 0.3 ? ['idle', 'sing'] : ['sing', 'step', 'sing', 'point']; let n = pool[Math.floor(rnd() * pool.length)]; if (n === S.mv && pool.length > 1) n = pool[(pool.indexOf(n) + 1) % pool.length]; if (n !== S.mv) { S.old = S.mv; S.mv = n; S.k = 0; } }
    S.k = Math.min(1, S.k + dt / 0.55); S.on = D(S.on, c.on ? 1 : 0, 10); S.up = D(S.up, c.on && c.long ? 0.4 + 0.6 * (c.hi || 0) : 0, 6); S.sad = D(S.sad, sad, 4); const e = 0.55 + 0.45 * (c.energy || 0), fn = (m) => MOVES[m](c.beat, c.t, e), p = { ...mix(fn(S.old), fn(S.mv), ease(S.k)) }, add = (n, x, y, z) => { const a = p[n] || [0, 0, 0]; p[n] = [a[0] + x, a[1] + y, a[2] + z]; };
    add('head', -13 * S.up + 26 * S.sad, 0, 0); add('neck', -5 * S.up + 10 * S.sad, 0, 0); add('chest', -6 * S.up + 9 * S.sad, 0, 0); if (S.up > 0.02 && (S.mv === 'sing' || S.mv === 'idle')) { add('upperArmL', -10 * S.up, 0, 26 * S.up); add('shoulderL', 0, 0, 5 * S.up); } S.ly = D(S.ly, c.look || 0, 4); add('head', 0, S.ly, 0); this.apply(p); this.physics(dt);
    S.bl -= dt; if (S.bl < -0.13) S.bl = 1.6 + rnd() * 3.4; const face = S.k > 0.5 ? S.mv : S.old; this.eyes(sad > 0.6 ? 'half' : face === 'peace' && !c.on ? 'wink' : c.cheer || (face === 'hype' && !c.on) ? 'happy' : c.on && c.long && c.since > 0.22 ? (c.hi > 0.5 ? 'closed' : 'soft') : S.bl < 0 ? (S.bl < -0.1 || S.bl > -0.03 ? 'half' : 'closed') : big ? 'open' : face === 'point' ? 'focus' : 'open');
    this.mouth(c.on ? (c.since < 0.035 ? 'e' : c.vowel || 'a') : sad > 0.6 ? 'rest' : c.cheer || big ? 'grin' : 'smile');
  }
  dispose() { this.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); for (const n in this.m) this.m[n].dispose(); }
  reset() { for (const c of this.springs) for (const j of c) { j.cur = null; j.t = null; } for (const c of this.ceket || []) c.on = false; }
}
// ---- hareketler: b vuruş sayacı (kesirli), e enerji 0-1. Her biri duruş döndürür.
const sn = Math.sin, cs = Math.cos, PI2 = Math.PI * 2, ease = (x) => x * x * (3 - 2 * x), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), pulse = (b) => Math.pow(0.5 + 0.5 * cs(PI2 * b), 1.6);
const YUM = { index: 0.70, middle: 0.95, ring: 1.12, little: 1.26 }; // gevşek el: serçeye doğru daha kıvrık
export const MOVES = {
  // sakin bekleme: nefes, hafif ağırlık aktarma
  idle: (b, t) => { const s = sn(t * 0.7), br = sn(t * 1.9); return { hip: [0.016 * s, -0.006, 0], hips: [0, 4 * s, 2.2 * s], spine: [1 + br, -2 * s, -2.6 * s], chest: [-1 - br * 0.8, -1.5 * s, -1.2 * s], neck: [2, 2 * s, 1.5 * s], head: [1 + sn(t * 0.9) * 2, 5 * sn(t * 0.43), -2 * s], shoulderL: [0, 0, 1 + br], shoulderR: [0, 0, -1 - br], upperArmL: [4, 0, -27 + br], upperArmR: [4, 0, 27 - br], lowerArmL: [-22, 0, 8], lowerArmR: [-26, 0, -8], handL: [0, 0, 4], handR: [0, 0, -4], footLAt: [0.012, 0, -0.012, 12], footRAt: [-0.014, 0, 0.022, -14], fist: { L: 0.28, R: 0.28 } }; },
  // şarkı söyleme: bir el kalpten açılır, kalça vuruşu taşır
  sing: (b, t, e = 0.7) => { const p = pulse(b), s = sn(Math.PI * b), o = 0.5 + 0.5 * sn(PI2 * b / 8 - 0.6); return { hip: [0.026 * s, -0.010 - 0.016 * p * e, 0], hips: [0, 7 * s, 4 * s], spine: [2 * p, -4 * s, -4 * s], chest: [-3 - 3 * o, -4 * s, -2 * s], neck: [1, 3 * s, 2 * s], head: [-3 - 4 * o + 3 * p, 6 * sn(PI2 * b / 8), 4 * s], shoulderL: [0, 0, 4 * o], upperArmL: [-46 - 26 * o, 12 + 24 * o, -10 + 26 * o], lowerArmL: [-78 + 46 * o, -30 + 34 * o, 0], handL: [-12 + 8 * p, 0, 8], upperArmR: [-10 - 6 * p, 0, 24], lowerArmR: [-58 - 8 * p, 18, 0], handR: [0, 0, -6], footLAt: [0.02, 0, 0, 14], footRAt: [-0.02, 0, 0.02, -12, 0], fist: { L: 0.12 + 0.2 * (1 - o), R: 0.42 } }; },
  // adım-dokunuş: sağa sola adım, kollar karşılıklı
  step: (b, t, e = 1) => { const c = b / 2, f = c - Math.floor(c), d = Math.floor(c) % 2 ? -1 : 1, x = -cs(Math.PI * c) , p = pulse(b), lift = (q) => Math.max(0, sn(PI2 * f + q)) * 0.07 * e; const a = sn(Math.PI * b); return { hip: [0.085 * x * e, -0.022 - 0.026 * p, 0.01], hips: [2, 10 * a * 0.8, 6 * x], spine: [3, -6 * a, -6 * x], chest: [2 - 5 * p, -7 * a, -3 * x], neck: [0, 5 * a, 2 * x], head: [-2 + 6 * p, 6 * a, 5 * x], shoulderL: [0, 0, 5 * p], shoulderR: [0, 0, -5 * p], upperArmL: [-26 - 30 * a, 0, -16 + 6 * p], lowerArmL: [-88 + 14 * a, -12, 0], upperArmR: [-26 + 30 * a, 0, 16 - 6 * p], lowerArmR: [-88 - 14 * a, 12, 0], footLAt: [0.035 + 0.05 * Math.min(0, x) * -0.4, d > 0 ? lift(0) * 0.5 : 0, 0, 14, d > 0 ? lift(0) * 120 : 0], footRAt: [-0.035 - 0.05 * Math.max(0, x) * 0.4, d < 0 ? lift(0) * 0.5 : 0, 0, -14, d < 0 ? lift(0) * 120 : 0], fist: { L: 0.44, R: 0.50 } }; },
  // kollar yukarıda, el çırpma havasında
  hype: (b, t, e = 1) => { const p = pulse(b), s = sn(Math.PI * b), w = sn(Math.PI * b); return { hip: [0.03 * s, -0.02 - 0.034 * p * e, 0], hips: [0, 6 * s, 5 * s], spine: [-2, -3 * s, -5 * s], chest: [-8 + 6 * p, -3 * s, -3 * s], neck: [-2, 0, 1], head: [-10 + 9 * p, 5 * s, 6 * s], shoulderL: [0, 0, 16], shoulderR: [0, 0, -16], upperArmL: [-20, 0, 92 + 12 * w], lowerArmL: [-10, 0, 26 + 14 * w], upperArmR: [-20, 0, -92 + 12 * w], lowerArmR: [-10, 0, -26 + 14 * w], handL: [0, 0, 10 * w], handR: [0, 0, 10 * w], footLAt: [0.04, 0, 0, 16, 10 * p], footRAt: [-0.04, 0, 0, -16, 10 * p], fist: { L: 0.05, R: 0.05 } }; },
  // seyirciyi gösterme: sağ kol yana ve yukarı açık, sol el belde
  point: (b, t, e = 1) => { const p = pulse(b), s = sn(Math.PI * b / 2); return { hip: [0.045, -0.012 - 0.012 * p, 0], hips: [0, -10, 7], spine: [2, 6, -7], chest: [-4, 10, -3], neck: [0, -4, 2], head: [-2 + 3 * p, -6 + 3 * s, 7], shoulderR: [0, 4, -6], upperArmR: [-50 - 4 * p, -4, -48 + 4 * s], lowerArmR: [-8 - 6 * p, 0, 0], handR: [0, 0, 0], upperArmL: [20, 0, -2], lowerArmL: [-20, -78, -62], handL: [20, 0, -30], footLAt: [0.03, 0, -0.01, 16], footRAt: [-0.05, 0, 0.05, -24, 14], fist: { L: 0.35, R: 0.6 }, point: { R: 1 } }; },
  // zafer işareti
  peace: (b, t) => { const p = pulse(b), s = sn(PI2 * b / 4); return { hip: [-0.035, -0.012 - 0.01 * p, 0], hips: [0, 8, -6], spine: [1, -5, 7], chest: [-3, -6, 4], neck: [0, 4, -4], head: [2 * p, 6, -11 + 2 * s], shoulderL: [0, 0, 7], upperArmL: [-52, 24, 8], lowerArmL: [-116, -18, 26], handL: [-4, 0, 8], upperArmR: [16, 0, 4], lowerArmR: [-20, 76, 60], handR: [18, 0, 28], footLAt: [0.05, 0, 0.05, 22, 12], footRAt: [-0.02, 0, 0, -14], fist: { L: 0.3, R: 0.35 }, peace: { L: 1 } }; }
};
// Hece metninden ağız şekli; metin yoksa sıra numarasından
export const vowelOf = (text, i = 0) => { const m = /[aâeıiîoöuüû]/.exec(String(text || '').toLocaleLowerCase('tr')); return m ? { a: 'a', â: 'a', e: 'e', ı: 'i', i: 'i', î: 'i', o: 'o', ö: 'o', u: 'u', ü: 'u', û: 'u' }[m[0]] : ['a', 'e', 'o', 'a', 'i', 'a', 'u'][((i * 7919) >>> 3) % 7]; };
// iki duruşu karıştırır
export function mix(a, b, k) { if (k <= 0) return a; if (k >= 1) return b; const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n], y = b[n]; if (Array.isArray(x) || Array.isArray(y)) { const X = x || [], Y = y || [], L = Math.max(X.length, Y.length); o[n] = Array.from({ length: L }, (_, i) => (X[i] || 0) * (1 - k) + (Y[i] || 0) * k); } else if (n === 'fist') o.fist = { L: x.L * (1 - k) + y.L * k, R: x.R * (1 - k) + y.R * k }; else o[n] = k < 0.5 ? x : y; } return o; }
// ---- yükleme: kaynak/kucult.mjs çıktısını ek kütüphane olmadan okur
export function parse(T, buf) {
  const d = new DataView(buf), jl = d.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), off = 28 + jl, C = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const arr = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], K = C[a.componentType], n = v.byteStride ? v.byteStride / K.BYTES_PER_ELEMENT : N[a.type]; return { a: new K(buf, off + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n), n, z: !!a.normalized }; }, at = (i) => { const x = arr(i); return new T.BufferAttribute(x.a, x.n, x.z); };
  const joints = new Set(J.skins.flatMap((s) => s.joints)), M = {}, nodes = J.nodes.map((n, i) => { let o; if (n.mesh !== undefined) { o = new T.Group(); for (const p of J.meshes[n.mesh].primitives) { const g = new T.BufferGeometry(), A = p.attributes; g.setAttribute('position', at(A.POSITION)); g.setAttribute('normal', at(A.NORMAL)); if (A.TEXCOORD_0 !== undefined) g.setAttribute('uv', at(A.TEXCOORD_0)); if (A.COLOR_0 !== undefined) g.setAttribute('color', at(A.COLOR_0)); g.setAttribute('skinIndex', at(A.JOINTS_0)); g.setAttribute('skinWeight', at(A.WEIGHTS_0)); g.setIndex(at(p.indices)); const nm = J.materials[p.material].name, m = new T.SkinnedMesh(g, (M[nm] ||= new T.MeshBasicMaterial({ name: nm }))); m.skin = n.skin; o.add(m); } } else o = joints.has(i) ? new T.Bone() : new T.Group(); o.name = n.name || ''; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
  J.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c]))); const root = new T.Group(); for (const i of J.scenes[J.scene || 0].nodes) root.add(nodes[i]); root.updateMatrixWorld(true);
  const sk = J.skins.map((s) => { const b = arr(s.inverseBindMatrices).a; return new T.Skeleton(s.joints.map((j) => nodes[j]), s.joints.map((_, i) => new T.Matrix4().fromArray(b, i * 16))); }); root.traverse((o) => { if (o.isSkinnedMesh) o.bind(sk[o.skin], new T.Matrix4()); }); return { scene: root };
}
// base: tizemi.glb ve dokuların klasörü. light: hafif geometri. linear: renderer doğrusal HDR hedefe çiziyorsa ışık katsayısı
export async function load(T, base, { light = false, linear = 0 } = {}) {
  const img = async (f) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = base + f; await im.decode(); const t = new T.CanvasTexture(im); t.flipY = false; t.anisotropy = 8; return t; }, glb = () => fetchGz(base + (light ? 'tizemi-hafif.glb' : 'tizemi.glb'));
  const [b, goz, agiz, sac] = await Promise.all([glb(), img('goz.png'), img('agiz.png'), img('sac-veri.png')]); return new Tizemi(T, parse(T, b), { tex: { goz, agiz, sac }, linear });
}
