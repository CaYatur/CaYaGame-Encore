/* Görüntü hattı: HDR çizim, temas gölgesi (AO), ışıma (bloom), renk ayarı. Hepsi tek dosyada, dış geçiş yok. */
const T = window.THREE;
  const VS = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  const AO = `varying vec2 u;uniform sampler2D d;uniform mat4 pi;uniform mat4 pm;uniform vec2 px;uniform float rad;
vec3 vp(vec2 c){float z=textureLod(d,c,0.).r;vec4 p=pi*vec4(vec3(c,z)*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float z=texture2D(d,u).r;if(z>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=vp(u);
vec3 r=vp(u+vec2(px.x,0.))-p,l=p-vp(u-vec2(px.x,0.)),t=vp(u+vec2(0.,px.y))-p,b=p-vp(u-vec2(0.,px.y));
vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b;vec3 n=normalize(cross(dx,dy));
float a=ign(gl_FragCoord.xy)*6.2831,o=0.;float sr=rad*pm[1][1]*.5/-p.z;sr=clamp(sr,px.y*2.,.14);float asp=px.x/px.y;
for(int i=0;i<14;i++){float f=(float(i)+.5)/14.;float an=a+float(i)*2.39996;vec2 q=u+vec2(cos(an)*asp,sin(an))*sr*sqrt(f)*1.;vec3 v=vp(q)-p;float vv=dot(v,v),vn=dot(v,n)-.012*-p.z*.12;float w=max(0.,1.-vv/(rad*rad));o+=w*max(0.,vn/sqrt(vv+1e-4));}
float ao=clamp(1.-o/14.*2.3,0.,1.);float fd=smoothstep(140.,60.,-p.z);gl_FragColor=vec4(mix(1.,ao,fd),0.,0.,1.);}`;
  const BLUR = `varying vec2 u;uniform sampler2D s;uniform sampler2D d;uniform vec2 dir;uniform vec2 nf;float lz(vec2 c){float z=textureLod(d,c,0.).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
void main(){float c=lz(u),w=0.,o=0.;for(int i=-3;i<=3;i++){vec2 q=u+dir*float(i);float k=exp(-float(i*i)*.12)*max(0.,1.-abs(lz(q)-c)/(c*.03+.05));o+=textureLod(s,q,0.).r*k;w+=k;}gl_FragColor=vec4(o/max(w,1e-4),0.,0.,1.);}`;
  const DOWN = `varying vec2 u;uniform sampler2D s;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);float W=0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));float w=(x==0?2.:1.)*(y==0?2.:1.);vec3 t=texture2D(s,u+o*px*1.2).rgb;if(any(greaterThan(floatBitsToUint(t)&uvec3(0x7fffffffu),uvec3(0x7f7fffffu))))t=vec3(0.);t=min(t,vec3(24.));if(th>0.)w/=1.+max(t.r,max(t.g,t.b));c+=t*w;W+=w;}c/=W;
if(th>0.){float m=max(c.r,max(c.g,c.b));float k=clamp(m-th+.35,0.,.7);c*=max(k*k/1.4,m-th)/max(m,1e-4);}gl_FragColor=vec4(c,1.);}`;
  const UP = `varying vec2 u;uniform sampler2D s;uniform sampler2D b;uniform vec2 px;void main(){vec3 c=texture2D(s,u).rgb*4.;c+=(texture2D(s,u+px*vec2(1.,0.)).rgb+texture2D(s,u-px*vec2(1.,0.)).rgb+texture2D(s,u+px*vec2(0.,1.)).rgb+texture2D(s,u-px*vec2(0.,1.)).rgb)*2.;
c+=texture2D(s,u+px).rgb+texture2D(s,u-px).rgb+texture2D(s,u+px*vec2(1.,-1.)).rgb+texture2D(s,u+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(texture2D(b,u).rgb+c/16.*.85,1.);}`;
  const OUT = `varying vec2 u;uniform sampler2D s;uniform sampler2D ao;uniform sampler2D bl;uniform vec3 aoT;uniform float aoK;uniform float bk;uniform float ex;uniform float sat;uniform float con;uniform float vig;uniform vec3 lift;uniform vec3 gain;uniform float fade;uniform vec2 px;uniform float sharp;
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float d=1.-.72;float np=1.-d*d/(p+d-.72);c*=np/p;float g=1.-1./(.15*(p-np)+1.);return mix(c,vec3(np),g);}
void main(){vec3 c=texture2D(s,u).rgb;if(sharp>0.){vec3 n=texture2D(s,u+vec2(px.x,0.)).rgb+texture2D(s,u-vec2(px.x,0.)).rgb+texture2D(s,u+vec2(0.,px.y)).rgb+texture2D(s,u-vec2(0.,px.y)).rgb;vec3 e=c*4.-n;c=max(vec3(0.),c+clamp(e*sharp,-.08,.08));}
if(aoK>0.){float a=mix(1.,texture2D(ao,u).r,aoK);c*=mix(aoT,vec3(1.),a);}if(bk>0.)c+=texture2D(bl,u).rgb*bk;
vec2 q=u-.5;c*=1.-vig*smoothstep(.25,.95,dot(q,q)*2.);c*=ex*gain;c=neutral(c);c=pow(max(c,0.),vec3(1./2.2));
c=mix(c,c*c*(3.-2.*c),con);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c+=lift*(1.-l)*(1.-l);c*=fade;
c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}`;

  export class Post {
    constructor(r) {
      this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene();
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      this.q = new T.Mesh(g, null); this.q.frustumCulled = false; this.sc.add(this.q);
      const m = (fs, un) => { const uniforms = {}; for (const k in un) uniforms[k] = { value: un[k] }; return new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending }); };
      const v2 = () => new T.Vector2(), v3 = (x) => new T.Vector3(x, x, x);
      this.mAo = m(AO, { d: null, pi: new T.Matrix4(), pm: new T.Matrix4(), px: v2(), rad: 0.8 }); this.mBl = m(BLUR, { s: null, d: null, dir: v2(), nf: v2() });
      this.mDn = m(DOWN, { s: null, px: v2(), th: 0 }); this.mUp = m(UP, { s: null, b: null, px: v2() });
      this.mOut = m(OUT, { s: null, ao: null, bl: null, aoT: new T.Vector3(0.1, 0.12, 0.2), aoK: 0.9, bk: 0.3, ex: 1, sat: 1.1, con: 0.22, vig: 0.28, lift: v3(0), gain: v3(1), fade: 1, px: v2(), sharp: 0.12 });
      this.look = this.mOut.uniforms; this.down = []; this.up = [];
    }
    size(w, h, o) {
      this.free(); this.o = o; const t = (a, b, x) => new T.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), Object.assign({ type: T.HalfFloatType, depthBuffer: false }, x));
      this.main = t(w, h, { depthBuffer: true, samples: o.msaa }); if (o.ao) { this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); const k = { type: T.UnsignedByteType, format: T.RedFormat }; this.a1 = t(w / 2, h / 2, k); this.a2 = t(w / 2, h / 2, k); }
      if (o.bloom) { let a = w / 2, b = h / 2; for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { this.down.push(t(a, b)); if (i) this.up.push(t(a * 2, b * 2)); a /= 2; b /= 2; } }
      this.w = w; this.h = h;
    }
    free() { [this.main, this.a1, this.a2, ...this.down, ...this.up].forEach((x) => { if (x) { if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); } }); this.main = this.a1 = this.a2 = null; this.down = []; this.up = []; }
    pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
    render(scene, cam, rect, H) {
      const r = this.r, { w, h, o } = this; r.setRenderTarget(this.main); r.render(scene, cam);
      const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      if (o.ao) {
        const a = this.mAo.uniforms, b = this.mBl.uniforms; a.d.value = b.d.value = this.main.depthTexture; a.pi.value.copy(cam.projectionMatrixInverse); a.pm.value.copy(cam.projectionMatrix); a.px.value.set(1 / w, 1 / h); this.pass(this.mAo, this.a1);
        b.nf.value.set(cam.near, cam.far); b.s.value = this.a1.texture; b.dir.value.set(2 / w, 0); this.pass(this.mBl, this.a2); b.s.value = this.a2.texture; b.dir.value.set(0, 2 / h); this.pass(this.mBl, this.a1);
      }
      if (o.bloom) {
        const d = this.mDn.uniforms, p = this.mUp.uniforms; let src = this.main;
        this.down.forEach((t, i) => { d.s.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.th.value = i ? 0 : 1.05; this.pass(this.mDn, t); src = t; });
        for (let i = this.down.length - 2; i >= 0; i--) { p.s.value = src.texture; p.b.value = this.down[i].texture; p.px.value.set(1 / src.width, 1 / src.height); this.pass(this.mUp, this.up[i]); src = this.up[i]; }
        this.look.bl.value = src.texture;
      }
      const l = this.look, bk = l.bk.value, ak = l.aoK.value; l.s.value = this.main.texture; l.ao.value = o.ao ? this.a1.texture : null; if (!o.bloom) l.bk.value = 0; if (!o.ao) l.aoK.value = 0; l.px.value.set(1 / w, 1 / h);
      if (rect) { r.setViewport(rect.x, H - rect.y - rect.h, rect.w, rect.h); r.setScissor(rect.x, H - rect.y - rect.h, rect.w, rect.h); r.setScissorTest(true); } this.pass(this.mOut, null); if (rect) { r.setScissorTest(false); const z = r.getSize(new T.Vector2()); r.setViewport(0, 0, z.x, z.y); } l.bk.value = bk; l.aoK.value = ak; r.shadowMap.autoUpdate = auto;
    }
  }
