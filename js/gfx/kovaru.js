// Kovaru: GLB'yi yükler, çizgi film gölgelendirmesi ve kontur uygular, tarz, yüz ve saç fiziğini yönetir.
export const STYLES = {
  sahne: { name: { tr: 'Sahne', en: 'Stage' }, skin: '#f9d9c4', siyah: '#23252d', sort: '#434754', orgu: '#efe9de', beyaz: '#f6f1e8', kirmizi: '#f2a516', metal: '#d3d6dd', isik: '#ffc64a', hair: ['#e9dcc8', '#9c8f88', '#2b2931', '#fffdf6'], iris: null, ek: [] },
  gece: { name: { tr: 'Gece', en: 'Midnight' }, skin: '#efcabb', siyah: '#1a2140', sort: '#2b3156', orgu: '#8f9ad6', beyaz: '#cfd6ff', kirmizi: '#5fd0ff', metal: '#c5cdf0', isik: '#8fe0ff', hair: ['#8fa5e6', '#4a5aa6', '#1a2040', '#dfe8ff'], iris: ['#14336e', '#8fd8ff'], ek: [] },
  gunduz: { name: { tr: 'Gündüz', en: 'Daylight' }, skin: '#f7d3b4', siyah: '#b98f5f', sort: '#54623f', orgu: '#fff6e4', beyaz: '#fffaf0', kirmizi: '#d9643a', metal: '#e6dcc8', isik: '#ffb45e', hair: ['#c98c52', '#8a5636', '#4a2c20', '#ffe0b4'], iris: ['#3d4a18', '#c8d67a'], ek: [] },
  neon: { name: { tr: 'Neon', en: 'Neon' }, skin: '#eec7b0', siyah: '#0f1115', sort: '#1d2027', orgu: '#2a2f39', beyaz: '#dfe6ea', kirmizi: '#ff5fb0', metal: '#8d94a3', isik: '#ff86c6', hair: ['#ff86c4', '#7a3266', '#181a21', '#ffd9ee'], iris: ['#6b1550', '#ff9fd6'], ek: [] },
  altin: { name: { tr: 'Altın Encore', en: 'Gold Encore' }, skin: '#f4cfb5', siyah: '#17443f', sort: '#23322f', orgu: '#fff7e6', beyaz: '#fff7e6', kirmizi: '#d9a02e', metal: '#ffdf8f', isik: '#ffd35c', hair: ['#e6c27a', '#8a5c30', '#2e221e', '#fff0c8'], iris: ['#6e4208', '#ffd76a'], ek: [] }
};
const VS = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW; varying vec3 vP; uniform float uOut; uniform float uBias; uniform float uGeri; uniform float uAsp; uniform float uSoft; varying float vK; varying float vT;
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
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); vV=normalize(cameraPosition-w.xyz); vec4 p=projectionMatrix*viewMatrix*w;
#ifdef OUTLINE
vec2 n=normalize((projectionMatrix*viewMatrix*vec4(vN,0.)).xy+1e-5); p.xy+=n*vec2(1./uAsp,1.)*(uSoft>.07?1.1:1.)*min(max(uOut*p.w,.0015*projectionMatrix[1][1]),.0052*projectionMatrix[1][1]); vec4 q=viewMatrix*w; q.z-=.009*-q.z*uBias; q=projectionMatrix*q; p.z=q.z/q.w*p.w;
#endif
#ifdef DECAL
mat3 hm=mat3(modelMatrix);
#ifdef USE_SKINNING
hm=hm*mat3(skinMatrix);
#endif
vD=(cameraPosition-w.xyz)*hm; // bakış yönü, başın kendi ekseninde
vec4 q=viewMatrix*w; q.z+=.0075; q=projectionMatrix*q; p.z=q.z/q.w*p.w;
#endif
// etek altı: şort ve üst bacak derinlikte biraz geride çizilir, dans ederken pilelerin arasından görünmez
if(uGeri>0.){ float g=uGeri*smoothstep(.54,.66,position.y)*(1.-smoothstep(1.02,1.05,position.y))*step(abs(position.x),.20); vec4 a=viewMatrix*w,c=projectionMatrix*a; a.z-=g; a=projectionMatrix*a; p.z+=(a.z/a.w-c.z/c.w)*p.w; }
gl_Position=p; }`;
const FS = `varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW; varying vec3 vP; uniform float uFab; uniform vec3 uC,uS,uL,uLC,uAmb,uRim,uH0,uH1,uH2,uHS; uniform vec2 uOff; uniform float uKind,uTone,uGlow,uIr,uAl,uLin,uSoft; uniform vec3 uI0,uI1; uniform sampler2D uMap; varying float vK; varying float vT;
#ifdef DECAL
varying vec3 vD; uniform vec4 uMo;
// ağız içi: yüzeydeki noktadan içeri ışın gider; önce kavisli üst dişler, sonra dil, en arkada karanlık boşluk (metre)
vec3 agizIci(vec2 c,vec3 r,float gol){ vec2 p=vec2((c.x-.5)*.072,(1.-c.y)*.054); vec2 e=r.xy/max(-r.z,.25); vec3 o;
 vec2 b=p+e*.024; float ic=length((b-vec2(0.,.026))/vec2(.017,.015)); o=mix(vec3(.42,.075,.13),vec3(.13,.022,.055),smoothstep(.15,1.15,ic));
 if(uMo.y>0.){ vec3 ce=vec3(0.,uMo.y-.0050,-.0125),ra=vec3(.0112,.0078,.0105),q0=(vec3(p,0.)-ce)/ra,qd=vec3(e,-1.)/ra; float A=dot(qd,qd),B=dot(q0,qd),C=dot(q0,q0)-1.,D=B*B-A*C; float t=(-B-sqrt(max(D,0.)))/A; vec3 n=q0+qd*t; float kd=smoothstep(0.,.12*A,D); vec3 dil=mix(vec3(.60,.20,.25),vec3(.95,.50,.49),smoothstep(-.25,.75,n.y*.65+n.z*.55)); dil*=1.-.16*exp(-pow(n.x*7.,2.))*step(0.,n.z); o=mix(o,dil,kd); }
 if(uMo.x>0.){ vec2 h=p+e*.0030; h=p+e*(.0030+9.*h.x*h.x); float al=uMo.x+4.*h.x*h.x; float fw=fwidth(h.y)+1e-5; float m=smoothstep(al-fw,al+fw,h.y); float kal=smoothstep(al-.0011-fw,al-.0011+fw,h.y); o*=1.-.45*smoothstep(al-.0045,al,h.y); o=mix(o,vec3(.78,.70,.74),kal*(1.-m)); vec3 di=vec3(1.,.985,.965)*mix(1.,.72,smoothstep(.0060,.0135,abs(h.x))); o=mix(o,di,m); }
 return o*mix(.74,1.,gol); }
#endif
// kumaş: duruş pozundaki konumdan hesaplanır, hareket edince kaymaz; piksele sığmayan sıklıkta kendiliğinden söner
float rs(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float gur(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(rs(i),rs(i+vec3(1,0,0)),f.x),mix(rs(i+vec3(0,1,0)),rs(i+vec3(1,1,0)),f.x),f.y),mix(mix(rs(i+vec3(0,0,1)),rs(i+vec3(1,0,1)),f.x),mix(rs(i+vec3(0,1,1)),rs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dal(float c,float f){ return cos(6.2832*c)*(1.-smoothstep(.14,.36,f)); }
float cz(float x,float w){ float f=fwidth(x)+1e-6; return (1.-smoothstep(w,w+f*1.2,abs(x)))*min(1.,w*2.4/f); }
float q0(float x){ return x<0.?-1.:1.; }
void kumas(inout float d,inout vec3 m,inout float ip){ vec3 p=vP; float y=p.y-.034,n=gur(p*24.)*.6+gur(p*66.)*.4-.5,f1=fwidth(p.x)+fwidth(p.y); float nk=uFab>2.5||uFab<1.5?.05:.10; d+=n*nk; m*=1.+n*nk;
 if(uFab<1.5){ // kapüşonlu: ilmek örgü, belde ve yakada fitil, reglan ve cep dikişleri
  float a=atan(p.x,p.z)*.125,ya=abs(p.x); bool ek=y<1.006,yk=y>1.436&&length(p.xz)<.080; float c=a/(ek||yk?.0062:.0052),v=abs(fract(c)-.5); float h=ek||yk?dal(c,f1/.0062)*1.25:dal(c,f1/.0052)*.45+dal(y/.0046+v*1.6,f1/.0046)*.55; m*=1.+h*.075; d+=h*.05;
  if(!yk){ float l=cz(y-1.0075,.0009),wc=.096-.040*smoothstep(1.057,1.148,y); float cep=y>1.022&&y<1.148&&p.z>0.?1.:0.; ip=max(cz(y-1.0112,.0006)*step(fract(a/.0072),.6),cep*cz(ya-wc+.0045,.0006)*step(fract(y/.0072),.6)); ip=max(ip,p.z>0.&&ya<.054?cz(y-1.1425,.0006)*step(fract(a/.0072),.6):0.); float rg=ya-(.060+(1.418-y)*.42); if(y>1.25&&y<1.42&&p.z>.02){ l=max(l,cz(rg,.0009)); ip=max(ip,cz(rg-.0036,.0006)*step(fract(y/.0072),.6)); } m*=1.-.34*l; } }
 else if(uFab<2.05){ // kaban: kalın çapraz dokuma, etek ucu, omuz ve sırt dikişleri
  float L=length(p.xz),a=atan(p.x,p.z),t=(L<.27?a*.15915*1.2+p.y:p.x+p.y+p.z)/.0050; if(y>.30&&y<1.46){ m*=1.05+.20*dal(t,f1/.0050); m*=1.+.06*dal((p.y-a*.12)/.0050,f1/.0050); }
  if(y>.60&&y<1.42&&L>.10&&abs(p.x)<.24){ float s=step(fract(a*24.),.6); ip=max(cz(y-.6765,.0008),cz(y-1.300,.0008)*step(abs(p.x),.165))*s; if(p.z<0.)ip=max(ip,cz(abs(p.x)-.0035,.0007)*step(y,1.045)*step(fract(y/.0084),.6)); } }
 else if(uFab<2.15){ // pantolon: ince kot dokusu, yan ve diz dikişleri
  float t=(p.x*q0(p.x)+p.y*1.0+p.z)/.0040; m*=1.03+.16*dal(t,f1/.0040)+.05*dal(p.y/.0032,f1/.0032); float x=abs(p.x)-.081; m*=1.+.10*exp(-pow((y-.56)/.10,2.))*smoothstep(.02,.06,p.z); if(y>.17&&y<.98){ float e=cz(p.z+.006,.0009)*step(0.,x); m*=1.-.4*e; ip=cz(p.z+.0095,.0006)*step(0.,x)*step(fract(y/.0074),.6); float dz=step(.0,p.z)*(cz(y-.585-.10*x*x*8.,.0007)+cz(y-.430+.10*x*x*8.,.0007)); ip=max(ip,dz*step(fract(x/.0074),.6)); } }
 else if(uFab<2.5){ m*=1.03+.20*dal((p.x+p.y+p.z)/.0040,f1/.0040); }
 else{ m*=1.+.05*dal((p.x+p.z)/.0032,f1/.0032)*dal(p.y/.0032,f1/.0032); } }
void main(){
#ifdef OUTLINE
vec3 o=uS*(uAmb+uLC*.35)*(uSoft>.07?.10:uSoft>.05?.22:.30); if(uLin>0.)o=pow(o,vec3(2.2))*uLin; gl_FragColor=vec4(o,1.); return;
#endif
vec3 N=normalize(vN),V=normalize(vV); if(!gl_FrontFacing)N=-N; float d=dot(N,uL)*.5+.5-(1.-vK)*2.; float a=1.; vec3 base=uC,sh=uS; float hi=0.; if(uFab>.5){ vec3 m=vec3(1.); float ip=0.; kumas(d,m,ip); base*=m; sh*=m; float ac=dot(uC,vec3(.33)); vec3 iplik=ac<.45?uC*1.35+.20:uC*.62; base=mix(base,iplik,ip*.85); sh=mix(sh,iplik*.6,ip*.85); }
if(uKind>.5&&uKind<1.5){ vec2 du=vec2(0.);
#ifdef DECAL
vec3 R=-normalize(vD);
if(uMo.w<.5){ vec2 g=vUv*vec2(4096.,3072.); g=vec2(abs(g.x-512.)-268.,g.y-414.)/vec2(122.,112.); if(vUv.y+uOff.y<.5)du=clamp(R.xy/max(-R.z,.3),-1.,1.)*vec2(1.,-1.)*.0020/vec2(.624,.468)*(1.-smoothstep(.74,1.20,length(g))); } // iris, kirpiğin gerisinde kayar
#endif
vec4 t=texture2D(uMap,vUv+uOff+du); a=t.a; if(a<.01)discard; base=t.rgb;
#ifdef DECAL
if(uMo.w>.5){ vec2 mu=vUv+uOff+vec2(0.,.5); float mk=texture2D(uMap,mu).a; if(mk>.003){ float gol=texture2D(uMap,mu-vec2(.0,.0075),2.).a*texture2D(uMap,mu-vec2(.003,.003),2.).a; base=mix(base,agizIci(vUv*4.,R,smoothstep(.1,1.,gol)),mk); a=max(a,mk); } }
#endif
if(uIr>.5){ float mx=max(base.r,max(base.g,base.b)),mn=min(base.r,min(base.g,base.b)),q=smoothstep(.10,.28,(mx-mn)/(mx+.001))*smoothstep(.05,.14,mx)*smoothstep(.85,.97,a)*step(vUv.y+uOff.y,.5); base=mix(base,mix(uI0,uI1,smoothstep(.05,.75,base.g))*(.55+.5*mx)*smoothstep(.02,.50,mx),q); } sh=base*vec3(.90,.78,.82); }
if(uKind>1.5&&uKind<2.5){ vec4 t=texture2D(uMap,vUv); base=t.r<.5?mix(uH0,uH1,t.r*2.):mix(uH1,uH2,t.r*2.-1.); base*=.66+.62*t.b; sh=base*vec3(.54,.47,.62); vec3 H=normalize(uL+V); hi=t.g*smoothstep(.15,.75,1.-abs(dot(N,V)-.62)*1.6)*smoothstep(.30,.55,d); }
float w=(uSoft>.07?.085:uSoft)+fwidth(d),es=uSoft>.07?.60:.46; float k=smoothstep(es-w,es+w,d); float k2=smoothstep(.24-w,.24+w,d);
vec3 c=mix(mix(sh*.80,sh,k2),base,k)*(uAmb+uLC*mix(uSoft>.07?.82:.55,1.,k));
if(uSoft>.07)c*=mix(vec3(.985,.955,.95),vec3(1.),smoothstep(.55,.90,d)); // tende geniş, yumuşak ara ton: yanak ve çene yuvarlak görünür
if(uSoft>.07)c+=base*vec3(.02,-.004,-.004)*2.*k*(1.-k);
if(uSoft>.07){ float tn=clamp((.5-vT)*2.,0.,1.); c*=mix(vec3(1.),vec3(.83,.655,.625),tn*mix(.55,1.,k)); c+=uLC*vec3(.105,.095,.085)*max(vT-.5,0.)*2.*k; } // çizer gölgesi: önden ışıkta da kalır
if(uKind>1.5&&uKind<2.5)c=mix(c,uHS*(uAmb+uLC),hi*.85);
if(uKind>2.5&&uKind<3.5){ float s=pow(max(dot(N,normalize(uL+V)),0.),40.); c+=uLC*smoothstep(.2,.5,s)*.6; c*=.75+.5*smoothstep(-.3,.6,N.y); }
if(uKind<.5&&uSoft<.07)c*=mix(vec3(.90,.885,.93),vec3(1.),smoothstep(.62-w,.62+w,d)); // kumaşta ikinci, açık gölge
if(uKind<.5&&uTone>0.){ float s=max(dot(N,normalize(uL+V)),0.); c+=uLC*smoothstep(.90,.97,s)*uTone; }
float f=pow(1.-max(dot(N,V),0.),3.2)*smoothstep(-.35,.5,dot(N,normalize(vec3(-uL.x,.35,-abs(uL.z)*.6)))+.45); c+=uRim*smoothstep(.22,.55,f)*(uKind>.5&&uKind<1.5?0.:uKind>1.5&&uKind<2.5?.07:uSoft>.07?.14:.5);
c+=base*uGlow; if(uLin>0.)c=pow(max(c,0.),vec3(2.2))*uLin; gl_FragColor=vec4(c,a*uAl); }`;
export const EYE = { open: 0, half: 1, closed: 2, happy: 3, wink: 4, wide: 5, focus: 6, soft: 7 }, MOUTH = { smile: 0, a: 1, i: 2, u: 3, e: 4, o: 5, grin: 6, rest: 7 };
const IC = { 1: [180, 262], 2: [206, 0], 3: [0, 0], 4: [188, 250], 5: [0, 256], 6: [198, 264] }; // ağız içi: üst dişin alt kenarı, dilin tepesi (hücre pikseli)
export class Kovaru {
  constructor(T, gltf, { tex, linear = false } = {}) {
    this.T = T; this.root = gltf.scene; this.bones = {}; this.lin = linear; this.u = { uL: { value: new T.Vector3(0.45, 0.62, 0.64).normalize() }, uLC: { value: new T.Color(0.62, 0.62, 0.62) }, uAmb: { value: new T.Color(0.42, 0.42, 0.42) }, uRim: { value: new T.Color(0.9, 0.8, 0.8) }, uOut: { value: 0.0046 }, uAsp: { value: 1 }, uBias: { value: 1 }, uLin: { value: linear ? 1 : 0 } }; this.m = {}; this.ek = {}; const u = this.u;
    const mk = (n, kind, o = {}) => (this.m[n] = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...u, uC: { value: new T.Color(1, 1, 1) }, uS: { value: new T.Color(0.5, 0.4, 0.5) }, uH0: { value: new T.Color() }, uH1: { value: new T.Color() }, uH2: { value: new T.Color() }, uHS: { value: new T.Color() }, uOff: { value: new T.Vector2() }, uGeri: { value: 0 }, uKind: { value: kind }, uTone: { value: 0 }, uFab: { value: { orgu: 1, siyah: 2, sort: 2.1, kirmizi: 2.2, beyaz: 3 }[n] || 0 }, uSoft: { value: n === 'ten' ? 0.085 : n === 'hair' ? 0.06 : 0.045 }, uGlow: { value: 0 }, uIr: { value: 0 }, uAl: { value: 1 }, uI0: { value: new T.Color() }, uI1: { value: new T.Color() }, uMo: { value: new T.Vector4(0, 0, 0, n === 'agiz' ? 1 : 0) }, uMap: { value: null } }, side: T.DoubleSide, vertexColors: n === 'ten', ...o }));
    const add = []; this.root.traverse((o) => { if (o.isBone) this.bones[o.name] = o; if (!o.isMesh) return; const n = o.material.name, kind = n === 'goz' || n === 'agiz' ? 1 : n === 'hair' ? 2 : n === 'metal' ? 3 : 0; o.frustumCulled = false; o.material = this.m[n] || mk(n, kind, kind === 1 ? { transparent: true, depthWrite: false, side: T.FrontSide, defines: { DECAL: 1 } } : n === 'cam' ? { transparent: true, depthWrite: false } : {}); const mat = this.m[n]; if (kind === 1) { mat.uniforms.uMap.value = tex[n]; o.renderOrder = 2; } if (kind === 2) mat.uniforms.uMap.value = tex.sac; if (n === 'cam') { mat.uniforms.uAl.value = 0.42; mat.uniforms.uGlow.value = 0.35; mat.uniforms.uTone.value = 0.7; o.renderOrder = 3; } let g = o; while (g && !/^ek_/.test(g.name)) g = g.parent; if (g) (this.ek[g.name.slice(3).split('_')[0].replace(/[.\d]+$/, '')] ||= []).push(o); if (n === 'isik') mat.uniforms.uGlow.value = 0.9; if (n === 'siyah' || n === 'sort') mat.uniforms.uTone.value = 0.05; if (kind !== 1 && n !== 'isik' && n !== 'cam') add.push(o); });
    this.outs = add.map((o) => { const k = new T.SkinnedMesh(o.geometry, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: { OUTLINE: 1 }, uniforms: o.material.uniforms, side: T.BackSide })); k.bind(o.skeleton, o.bindMatrix); k.frustumCulled = false; k.position.copy(o.position); k.quaternion.copy(o.quaternion); k.scale.copy(o.scale); o.parent.add(k); for (const e in this.ek) if (this.ek[e].includes(o)) this.ek[e].push(k); return k; });
    this.rest = {}; for (const n in this.bones) this.rest[n] = this.bones[n].quaternion.clone(); this.setup(); this.style('sahne'); this.eyes('open'); this.mouth('smile');
  }
  // renkler ham sRGB tutulur; doğrusal çizim hattında (linear) gölgelendirici çıkışta çevirir
  col(h) { const n = parseInt(h.slice(1), 16); return new this.T.Color().setRGB((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, this.T.ColorManagement ? this.T.ColorManagement.workingColorSpace : undefined); }
  style(id) { const s = STYLES[id] || STYLES.sahne; this.sid = id; const sh = { ten: [0.89, 0.775, 0.77], beyaz: [0.72, 0.68, 0.80], siyah: [0.46, 0.42, 0.58], sort: [0.52, 0.49, 0.64], orgu: [0.74, 0.69, 0.76], kirmizi: [0.70, 0.46, 0.42], metal: [0.5, 0.5, 0.62], isik: [1, 0.7, 0.7] }; for (const n in this.m) { const U = this.m[n].uniforms; if (n === 'hair') { ['uH0', 'uH1', 'uH2', 'uHS'].forEach((k, i) => U[k].value.copy(this.col(s.hair[i]))); U.uS.value.copy(this.col(s.hair[0])).multiplyScalar(0.6); continue; } if (n === 'goz') { U.uIr.value = s.iris ? 1 : 0; if (s.iris) { U.uI0.value.copy(this.col(s.iris[0])); U.uI1.value.copy(this.col(s.iris[1])); } } const h = n === 'ten' ? s.skin : n === 'cam' ? s.isik : s[n]; if (!h) continue; U.uC.value.copy(this.col(h)); const q = sh[n] || [0.6, 0.55, 0.65]; U.uS.value.setRGB(U.uC.value.r * q[0], U.uC.value.g * q[1], U.uC.value.b * q[2]); } for (const e in this.ek) for (const o of this.ek[e]) o.visible = s.ek.includes(e); }
  cell(n, i) { const m = this.m[n]; if (m) m.uniforms.uOff.value.set((i % 4) * 0.25, (i >> 2) * 0.25); if (n === 'agiz' && m) { const y = (p) => (p ? (384 - p) * 0.000140625 : 0), a = IC[i] || [0, 0]; m.uniforms.uMo.value.set(y(a[0]), y(a[1]), 0, 1); } }
  eyes(k) { this.cell('goz', EYE[k] ?? k); } mouth(k) { this.cell('agiz', MOUTH[k] ?? k); }
  // ---- iskelet: açılar derece, modelin kendi eksenlerinde (x: kendi solu, y: yukarı, z: ön) ve üst kemiğe göre
  setup() {
    const T = this.T; this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert(), R = {}; for (const n in this.bones) { const b = this.bones[n], m = inv.clone().multiply(b.matrixWorld), p = new T.Vector3(), q = new T.Quaternion(); m.decompose(p, q, new T.Vector3()); R[n] = { p, q, l: b.quaternion.clone(), lp: b.position.clone(), par: b.parent && b.parent.isBone ? b.parent.name : null }; }
    this.R = R; this._e = new T.Euler(); this._q = new T.Quaternion(); this._q2 = new T.Quaternion(); this._v = Array.from({ length: 10 }, () => new T.Vector3()); this.base = { ...{ hips: [0, 0, 0] } };
    // yaylı zincirler
    const ch = (names, o) => names.map((n, i) => { const nx = names[i + 1]; const tip = nx ? R[nx].p.clone() : R[n].p.clone().add(R[n].p.clone().sub(R[names[i - 1] || n].p).multiplyScalar(0.9)); return { n, rest: tip.clone().sub(R[n].p), len: Math.max(0.02, tip.distanceTo(R[n].p)), cur: null, prev: null, ...o, k: o.k * (1 - 0.55 * i / names.length) }; }); const seq = (p, n) => Array.from({ length: n }, (_, i) => p + (i + 1));
    this.springs = [...Array.from({ length: 8 }, (_, i) => ch([`etek${i + 1}a`, `etek${i + 1}b`], { k: 62, d: 15, g: 4, skirt: 1 }))];
  }
  rot(n, x = 0, y = 0, z = 0) { const r = this.R[n]; if (!r) return; const P = r.par ? this.R[r.par].q : null, k = Math.PI / 180; this._q.setFromEuler(this._e.set(x * k, y * k, z * k, 'YZX')); const b = this.bones[n]; if (P) b.quaternion.copy(this._q2.copy(P).invert()).multiply(this._q).multiply(P).multiply(r.l); else b.quaternion.copy(this._q).multiply(r.l); }
  // p: { kemik: [x, y, z], hip: [x, y, z] (metre), footL/footR: [x, y, z, yön], parmak: {L, R: 0 açık - 1 yumruk} }
  apply(p) {
    for (const n in this.R) if (!/^(kuyruk|sacYan|etek)/.test(n)) this.rot(n, ...(p[n] || [0, 0, 0])); const h = p.hip || [0, 0, 0], H = this.bones.hips; H.position.copy(this.R.hips.lp); if (H.parent) { const v = this._v[0].set(h[0], h[1], h[2]); H.position.add(v); }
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
  // saç ve etek yayları
  physics(dt) {
    const T = this.T; dt = Math.min(dt, 0.05); const n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n, A = new T.Vector3(), q = new T.Quaternion(), t = new T.Vector3(), v = new T.Vector3(), P = (b, x, y, z) => this.bones[b].localToWorld(new T.Vector3(x, y, z)); this.root.updateMatrixWorld(true); const s = this.root.getWorldScale(new T.Vector3()).x, C = this.colliders(s);
    const E = this.springs.filter((c) => c[0].skirt), D = this._d ||= E.map(() => new T.Vector3());
    for (let i = 0; i < n; i++) { if (E[0][0].t) for (let l = 0; l < 2; l++) { E.forEach((c, m) => D[m].copy(c[l].cur).sub(c[l].t)); E.forEach((c, m) => { const a = D[(m + E.length - 1) % E.length], b = D[(m + 1) % E.length]; c[l].cur.addScaledVector(D[m], -0.3).addScaledVector(a, 0.15).addScaledVector(b, 0.15); }); } for (const c of this.springs) for (const j of c) { const b = this.bones[j.n], r = this.R[j.n]; b.getWorldPosition(A); b.parent.getWorldQuaternion(q); const pr = this.R[r.par].q; const dir = j.rest.clone().normalize().applyQuaternion(pr.clone().invert()).applyQuaternion(q); t.copy(A).addScaledVector(dir, j.len * s); j.t = (j.t || new T.Vector3()).copy(t); if (!j.cur || j.cur.distanceTo(t) > 0.9 * s) { j.cur = t.clone(); j.prev = t.clone(); } v.copy(j.cur).sub(j.prev).multiplyScalar(Math.exp(-j.d * h)); j.prev.copy(j.cur); j.cur.add(v).addScaledVector(t.sub(j.cur), Math.min(1, j.k * h * h * 9)); j.cur.y -= j.g * h * h * s; const fix = () => { v.copy(j.cur).sub(A).normalize(); j.cur.copy(A).addScaledVector(v, j.len * s); }; fix(); const L = j.skirt ? C.skirt : j.col ? C.hair : null; if (L) { for (const [p0, p1, r0] of L) { const rad = j.skirt && j.n.endsWith('b') ? r0 * 1.24 : r0; const ab = v.copy(p1).sub(p0), u = Math.max(0, Math.min(1, j.cur.clone().sub(p0).dot(ab) / (ab.lengthSq() + 1e-9))), cp = p0.clone().addScaledVector(ab, u), e = j.cur.clone().sub(cp), l = e.length(); if (l < rad) j.cur.copy(cp).addScaledVector(e.multiplyScalar(1 / (l + 1e-6)), rad); } fix(); }
      const nd = v.copy(j.cur).sub(A).normalize(), dq = new T.Quaternion().setFromUnitVectors(dir, nd); this.wq(j.n, dq.multiply(q).multiply(pr.clone().invert()).multiply(r.q)); } }
  }
  colliders(s) { const T = this.T, w = (n) => this.bones[n].getWorldPosition(new T.Vector3()); const kL = w('lowerLegL'), kR = w('lowerLegR'), hL = w('upperLegL'), hR = w('upperLegR'), N = w('neck'), S = w('spine'), H = w('head'); return { skirt: [[hL, kL, 0.100 * s], [hR, kR, 0.100 * s]], hair: [[S, N, 0.150 * s], [w('upperArmL'), w('lowerArmL'), 0.055 * s], [H.clone(), H.clone().add(new T.Vector3(0, 0.09 * s, 0)), 0.115 * s]] }; }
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
  reset() { for (const c of this.springs) for (const j of c) { j.cur = null; j.t = null; } }
}
// ---- hareketler: b vuruş sayacı (kesirli), e enerji 0-1. Her biri duruş döndürür.
const sn = Math.sin, cs = Math.cos, PI2 = Math.PI * 2, ease = (x) => x * x * (3 - 2 * x), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), pulse = (b) => Math.pow(0.5 + 0.5 * cs(PI2 * b), 1.6);
const YUM = { index: 0.70, middle: 0.95, ring: 1.12, little: 1.26 }; // gevşek el: serçeye doğru daha kıvrık
export const MOVES = {
  // sakin bekleme: ağırlık bir bacakta, sol el rahat
  idle: (b, t) => { const s = sn(t * 0.6), br = sn(t * 1.7); return { hip: [0.012 * s, -0.008, 0], hips: [0, 3 * s, 1.2 * s], spine: [1 + br * 0.8, -2 * s, -1.4 * s], chest: [-2 - br, -1.5 * s, -0.8 * s], neck: [2, 2 * s, 1 * s], head: [1 + sn(t * 0.8) * 1.6, 6 * sn(t * 0.41), -1.2 * s], shoulderL: [0, 0, br], shoulderR: [0, 0, -br], upperArmL: [6, 0, -19 + br], upperArmR: [2, 0, 19 - br], lowerArmL: [-20, 0, 4], lowerArmR: [-26, 0, -4], footLAt: [0.035, 0, 0.012, 16], footRAt: [-0.030, 0, -0.010, -18], fist: { L: 0.34, R: 0.34 } }; },
  // şarkı söyleme: sağ el öne açılır, gövde vuruşa ağırlık verir
  sing: (b, t, e = 0.7) => { const p = pulse(b), s = sn(Math.PI * b), o = 0.5 + 0.5 * sn(PI2 * b / 8 - 0.6); return { hip: [0.018 * s, -0.014 - 0.016 * p * e, 0], hips: [1, 5 * s, 2 * s], spine: [3 * p, -3 * s, -2 * s], chest: [-3 - 4 * o, -8 * o + 3 * s, -1.5 * s], neck: [1, 2 * s, 1 * s], head: [-2 - 4 * o + 3 * p, 5 * sn(PI2 * b / 8), 3 * s], shoulderR: [0, 0, -4 * o], upperArmR: [-40 - 24 * o, -10 - 16 * o, 8 - 18 * o], lowerArmR: [-84 + 50 * o, 26 - 26 * o, 0], handR: [-10 + 8 * p, 0, -6], upperArmL: [-4 - 6 * p, 0, -17], lowerArmL: [-44 - 8 * p, -10, 0], handL: [0, 0, 4], footLAt: [0.050, 0, 0.02, 18], footRAt: [-0.045, 0, -0.02, -18], fist: { R: 0.14 + 0.2 * (1 - o), L: 0.55 } }; },
  // adım: geniş duruşta sağa sola, kollar bükülü
  step: (b, t, e = 1) => { const c = b / 2, f = c - Math.floor(c), d = Math.floor(c) % 2 ? -1 : 1, x = -cs(Math.PI * c), p = pulse(b), up = Math.max(0, sn(PI2 * f)) * 0.07 * e, a = sn(Math.PI * b); return { hip: [0.075 * x * e, -0.030 - 0.030 * p, 0.01], hips: [3, 7 * a, 3 * x], spine: [4, -5 * a, -3 * x], chest: [3 - 6 * p, -8 * a, -2 * x], neck: [0, 4 * a, 1 * x], head: [-3 + 7 * p, 6 * a, 3 * x], shoulderL: [0, 0, 5 * p], shoulderR: [0, 0, -5 * p], upperArmL: [-20 - 26 * a, 0, -8 + 8 * p], lowerArmL: [-82 + 14 * a, -8, 0], upperArmR: [-20 + 26 * a, 0, 8 - 8 * p], lowerArmR: [-82 - 14 * a, 8, 0], footLAt: [0.055, d > 0 ? up * 0.5 : 0, 0, 18, d > 0 ? up * 120 : 0], footRAt: [-0.055, d < 0 ? up * 0.5 : 0, 0, -18, d < 0 ? up * 120 : 0], fist: { L: 0.62, R: 0.62 } }; },
  // tek yumruk havada, öbürü göğüste
  hype: (b, t, e = 1) => { const p = pulse(b), s = sn(Math.PI * b); return { hip: [0.02 * s, -0.026 - 0.036 * p * e, 0], hips: [0, 5 * s, 3 * s], spine: [-1, -3 * s, -4 * s], chest: [-7 + 7 * p, 8, -3], neck: [-2, 0, 1], head: [-9 + 10 * p, 4 * s, 3 * s], shoulderR: [0, 0, -18], upperArmR: [-24, 0, -104 + 12 * p], lowerArmR: [-34 - 22 * p, 0, -8], shoulderL: [0, 0, 4], upperArmL: [-30 - 10 * p, 0, -14], lowerArmL: [-100 + 14 * p, -34, 0], footLAt: [0.070, 0, 0.02, 20, 8 * p], footRAt: [-0.065, 0, -0.02, -20, 8 * p], fist: { L: 0.95, R: 0.98 } }; },
  // seyirciyi gösterme: sol kol yana ve yukarı, sağ kol rahat
  point: (b, t, e = 1) => { const p = pulse(b), s = sn(Math.PI * b / 2); return { hip: [-0.025, -0.016 - 0.012 * p, 0], hips: [0, 8, -4], spine: [2, -5, 5], chest: [-4, -10, 2], neck: [0, 4, -2], head: [-2 + 3 * p, 8 + 3 * s, -5], shoulderL: [0, -4, 6], upperArmL: [-52 - 4 * p, 4, 44 - 4 * s], lowerArmL: [-8 - 6 * p, 0, 0], upperArmR: [12, 0, 14], lowerArmR: [-38 - 5 * p, 0, -6], footLAt: [0.075, 0, 0.05, 26], footRAt: [-0.040, 0, -0.01, -16], fist: { L: 0.6, R: 0.45 }, point: { L: 1 } }; },
  // iki parmakla selam: sağ el alnın yanında
  peace: (b, t) => { const p = pulse(b), s = sn(PI2 * b / 4); return { hip: [0.022, -0.012 - 0.01 * p, 0], hips: [0, -7, 3], spine: [1, 4, -4], chest: [-3, 5, -3], neck: [0, -3, 3], head: [2 * p, -5, 7 + 2 * s], shoulderR: [0, 0, -9], upperArmR: [-46, -18, -34], lowerArmR: [-118, 20, -24], handR: [-4, 0, -6], upperArmL: [8, 0, -15], lowerArmL: [-34, 0, 5], footLAt: [0.030, 0, 0, 14], footRAt: [-0.055, 0, 0.05, -24, 8], fist: { R: 0.3, L: 0.4 }, peace: { R: 1 } }; }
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
// base: kovaru.glb ve dokuların klasörü. light: hafif geometri. linear: renderer doğrusal HDR hedefe çiziyorsa ışık katsayısı
export async function load(T, base, { light = false, linear = 0 } = {}) {
  const img = async (f) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = base + f; await im.decode(); const t = new T.CanvasTexture(im); t.flipY = false; t.anisotropy = 8; return t; }, glb = async () => { const r = await fetch(base + (light ? 'kovaru-hafif.glb' : 'kovaru.glb')); if (!r.ok) throw new Error('kovaru ' + r.status); return r.arrayBuffer(); };
  const [b, goz, agiz, sac] = await Promise.all([glb(), img('goz.png'), img('agiz.png'), img('sac-veri.png')]); return new Kovaru(T, parse(T, b), { tex: { goz, agiz, sac }, linear });
}
