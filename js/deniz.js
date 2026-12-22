// Ali Deniz'in denizi. Dalgalar her karede ekran kartında hesaplanır, hazır video ya da resim yok.
import * as T from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10) };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// ------------------------------------------------------------------ dalgalar
// Rüzgâr yönüne dağılmış sinüs dalgaları. Hız, gerçek su dalgası bağıntısından gelir: w = kök(g k)
function dalgalar(L, n, k0, k1, egim, us) {
  const w = []; let s2 = 0;
  while (w.length < n) {
    const kr = k0 * Math.pow(k1 / k0, (w.length + rnd() * .7) / n), a = .55 + (rnd() + rnd() + rnd() - 1.5) * 1.35, x = Math.round(Math.cos(a) * kr), z = Math.round(Math.sin(a) * kr); if (!x && !z) continue;
    const kx = x * TAU / L, kz = z * TAU / L, k = Math.hypot(kx, kz), amp = Math.pow(k, -us) * (.6 + .8 * rnd()); w.push({ kx, kz, k, amp, w: Math.sqrt(9.81 * k), p: rnd() * TAU }); s2 += amp * amp * k * k / 2;
  }
  const f = egim / Math.sqrt(s2); w.forEach(o => o.amp *= f); return w;
}
const LA = 72, LB = 13.7, NA = 30, NB = 38;
const WA = dalgalar(LA, NA, 1, 11, .105, 1.75), WB = dalgalar(LB, NB, 2, 20, .125, 1.35);
const TOHUM = seed;
export function yukseklik(x, z, t, amp) { let h = 0, sx = 0, sz = 0; for (const o of WA) { const f = o.kx * x + o.kz * z - o.w * t + o.p, s = Math.sin(f); h += o.amp * Math.cos(f); sx -= o.amp * o.kx * s; sz -= o.amp * o.kz * s } return [h * amp, sx * amp, sz * amp] }

const HESAP = n => `precision highp float; precision highp int;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec2 vUv; uniform vec4 uW[${n}]; uniform vec2 uP[${n}]; uniform float uL, uT;
void main(){ vec2 p=vUv*uL; float h=0.,dx=0.,dz=0.,sx=0.,sz=0.,xx=0.,zz=0.,xz=0.;
for(int i=0;i<${n};i++){ vec4 w=uW[i]; float k=length(w.xy), f=dot(w.xy,p)-w.w*uT+uP[i].x, c=cos(f)*w.z, s=sin(f)*w.z; h+=c; dx-=w.x/k*s; dz-=w.y/k*s; sx-=w.x*s; sz-=w.y*s; xx-=w.x*w.x/k*c; zz-=w.y*w.y/k*c; xz-=w.x*w.y/k*c; }
float J=(1.+1.5*xx)*(1.+1.5*zz)-2.25*xz*xz; o0=vec4(dx,h,dz,1.); o1=vec4(sx,sz,J,sx*sx+sz*sz); }`;

// ------------------------------------------------------------------ ortak GLSL
const ORTAK = `
uniform vec3 uZen,uHor,uSunC,uSun,uDeep,uScat,uCam; uniform float uGrad,uGlow,uStar,uCloud,uT,uDisc,uUnder; uniform sampler2D uBulut;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return texture2D(uBulut,p*.125).r; }
vec3 gok(vec3 d){ float y=max(d.y,0.), mu=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,1.-exp(-y*uGrad));
 c+=uSunC*uGlow*(pow(mu,6.)*.16+pow(mu,42.)*.3+pow(mu,300.)*.5)*(1.-.4*smoothstep(0.,.5,y)); return c; }
vec3 suUstu(vec3 d){ vec3 c=gok(d);
 if(uCloud>.01&&d.y>.015){ vec2 p=d.xz/(d.y+.16); float n=fbm(p*1.15+vec2(uT*.006,0.)), e=fbm(p*1.15+uSun.xz*.22+vec2(uT*.006,0.)); float m=smoothstep(.47,.74,n)*uCloud*smoothstep(.015,.16,d.y); vec3 cc=mix(uHor*.94,vec3(1.)*max(max(uHor.r,uHor.g),uHor.b)*1.06,clamp(.55+(n-e)*3.2,0.,1.))+uSunC*uGlow*.1; c=mix(c,cc,m); }
 if(uStar>.01){ vec3 q=d*150.; vec2 g=vec2(atan(d.z,d.x)*95.,d.y*150.), i=floor(g), f=fract(g)-.5; float r=h21(i); if(r>.962){ vec2 o=(vec2(h21(i+7.),h21(i+13.))-.5)*.6; float tw=.65+.35*sin(uT*(1.+3.*r)+r*90.); c+=vec3(.85,.92,1.)*smoothstep(.13,0.,length((f-o)*vec2(max(.35,sqrt(1.-d.y*d.y)),1.)))*tw*uStar*(.35+(r-.962)*34.)*smoothstep(.0,.25,d.y); } }
 float mu=dot(d,uSun), disc=smoothstep(cos(uDisc),cos(uDisc*.86),mu); if(disc>0.){ float ay=1.; if(uStar>.5){ vec3 a=normalize(cross(uSun,vec3(0,1,0))),b=cross(a,uSun); vec2 u=vec2(dot(d,a),dot(d,b))/uDisc; ay=.72+.42*fbm(u*2.6+4.)-.22*smoothstep(.45,.62,fbm(u*1.7+9.)); } c=mix(c,mix(uSunC,vec3(1.,.97,.9),uStar>.5?0.:.55)*(uStar>.5?1.25:2.6)*ay,disc); } return c; }
vec3 derin(vec3 d){ return mix(uDeep*.6,uScat*1.05,pow(clamp(d.y*.62+.52,0.,1.),2.)); }
float kostik(vec2 p){ float t=uT*.035; vec2 w=.05*sin(p.yx*1.3+uT*.9); return min(texture2D(uBulut,p*.13+w+t).g,texture2D(uBulut,p.yx*.11-w+vec2(t*.7,-t)).g)*1.5; }
`;
const SON = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;

const SU_V = `${ORTAK} uniform sampler2D A0,B0; uniform vec4 uRip[8]; uniform float uAmp,uOzu; varying vec3 vP; varying vec2 vQ; varying float vH;
void main(){ vec3 p=position; float r=length(p.xz); p.xz+=uOzu>0.?floor(uCam.xz):vec2(0.); vQ=p.xz; float fa=1.-smoothstep(260.,900.,r), fb=1.-smoothstep(18.,60.,r);
 float lod=max(0.,log2(max(r,1.)*.02/${(LA / 256).toFixed(4)})); vec3 a=textureLod(A0,p.xz/${LA.toFixed(1)},lod).xyz*fa, b=textureLod(B0,p.xz/${LB.toFixed(1)},1.).xyz*fb;
 vec3 d=(a*vec3(1.35,1.,1.35)+b*vec3(1.,1.,1.))*uAmp; p+=d; for(int i=0;i<8;i++){ float w=uT-uRip[i].z; if(w<0.||w>5.||uRip[i].w<=0.)continue; float q=distance(vQ,uRip[i].xy); p.y+=uRip[i].w*.09*sin((q-w*2.1)*5.)*exp(-abs(q-w*2.1)*1.6)*exp(-w*.9); }
 vH=d.y; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const SU_F = `${ORTAK} uniform sampler2D A1,B1,uNoise; uniform float uAmp,uFoam,uHaze; uniform vec4 uRip[8]; uniform vec4 uTek; uniform vec2 uTekB; varying vec3 vP; varying vec2 vQ; varying float vH;
void main(){ vec3 E=uCam-vP; float dist=length(E); vec3 V=E/dist; vec2 q=vQ; mat2 R=mat2(.86,.51,-.51,.86);
 vec4 a=texture2D(A1,q/${LA.toFixed(1)}), b=texture2D(B1,q/${LB.toFixed(1)}), c=texture2D(B1,R*q/3.31+.37), e=texture2D(A1,R*q/211.+.13);
 float nr=exp(-dist*.02), n2=exp(-dist*.075); vec2 s=(a.xy*1.15+e.xy*.7*smoothstep(20.,160.,dist)+b.xy*(.55+.65*nr)+(c.xy*R)*(.18+.8*exp(-dist*.05)))*uAmp;
 for(int i=0;i<8;i++){ float w=uT-uRip[i].z; if(w<0.||w>5.||uRip[i].w<=0.)continue; vec2 g=q-uRip[i].xy; float l=length(g)+1e-3,z=l-w*2.1; s+=g/l*uRip[i].w*.42*cos(z*5.)*exp(-abs(z)*1.6)*exp(-w*.9); }
 // tekne: suyun içine girmesin, çevresinde köpük olsun
 vec2 tu=q-uTek.xy, tl=vec2(dot(tu,uTek.zw),dot(tu,vec2(-uTek.w,uTek.z)))/uTekB; float te=length(tl);  float iz=0.; { vec2 u=(q-uTek.xy); vec2 f=vec2(dot(u,uTek.zw),dot(u,vec2(-uTek.w,uTek.z))); float arka=-f.x; iz=smoothstep(0.,2.,arka)*exp(-arka*.13)*exp(-pow((abs(f.y)-.28-arka*.13)*2.6,2.))*.85; }
 vec3 N=normalize(vec3(-s.x,1.,-s.y)); vec3 col;
 if(uUnder>.5){ vec3 M=-N, I=-V; float ci=clamp(dot(I,N),0.,1.); vec3 T=refract(I,M,1.333); vec3 dc=derin(vec3(I.x,-abs(I.y),I.z)); if(dot(T,T)>.001){ float F=.02+.98*pow(1.-clamp(T.y,0.,1.),5.); vec3 g=gok(normalize(vec3(T.x,abs(T.y),T.z))); g+=uSunC*pow(max(dot(normalize(T),uSun),0.),90.)*3.5; col=mix(g*vec3(.72,.98,1.),dc,F); } else col=mix(dc,uScat*1.1,clamp(.3+.35*smoothstep(-.2,.35,vH)+(s.x-s.y)*1.1,0.,1.));
  float te2=smoothstep(1.,.82,te); col=mix(col,uDeep*.18,te2*.0); col=mix(derin(-V),col,exp(-dist*.034)); }
 else { if(dot(N,V)<0.03)N=normalize(N+V*(.03-dot(N,V))); float rough=mix(.1,.3,1.-exp(-dist*.014)), cv=max(dot(N,V),0.); float F=.02+.98*pow(1.-cv,5.*exp(-2.69*rough))/(1.+22.7*pow(rough,1.5));
  vec3 Rf=reflect(-V,N); Rf.y=abs(Rf.y); Rf=normalize(Rf+vec3(0.,rough*.16,0.)); vec3 refl=gok(Rf);
  float tepe=smoothstep(-.25,.75,vH/max(uAmp,.2)); vec3 L=uSun; float arkaI=pow(max(dot(V,-normalize(vec3(L.x,L.y*.25,L.z))),0.),3.);
  vec3 body=uDeep+uScat*(.17+.5*tepe*(.35+.65*cv)+arkaI*tepe*.75+.14*max(dot(N,L),0.));
  vec3 Hh=normalize(V+L); float al=rough*rough*.62, nh=max(dot(N,Hh),0.), dn=nh*nh*(al*al-1.)+1., D=al*al/(3.1416*dn*dn), spec=min(D*F*1.5,40.)*step(0.,L.y+.03);
  col=mix(body,refl,F)+uSunC*uGlow*spec*.8;
  float J=mix(1.,a.z,min(1.,uAmp))-.32*(1.-b.z)*nr; float n=texture2D(uNoise,q*.11).r*.6+texture2D(uNoise,R*q*.37+uT*.004).r*.4; float kp=smoothstep(.72,.42,J+(n-.5)*.62)*uFoam*(1.-smoothstep(120.,420.,dist)); kp=max(kp,smoothstep(1.3,.86,te)*smoothstep(.3,.72,n)*.7); kp=max(kp,iz*smoothstep(.35,.62,n+iz*.22));
  col=mix(col,(uHor*.55+uSunC*uGlow*.32*max(L.y+.25,0.)+.22*uZen)*(.86+.3*n),clamp(kp,0.,.92));
  vec3 ufuk=gok(normalize(vec3(-V.x,.012,-V.z))); col=mix(col,ufuk,1.-exp(-pow(dist*uHaze,1.6))); }
 gl_FragColor=vec4(col,1.); ${SON} }`;

// su altındaki her şey: ışık yukarıdan, kostik desenleri, uzaklıkla suya karışma
const ALT = (o = {}) => ({ vertexShader: `${ORTAK} uniform float uBal; varying vec3 vP,vN,vC; attribute vec3 renk;
void main(){ vec3 p=position,n=normal; vC=renk; ${o.v || ''}
#ifdef USE_INSTANCING
 mat4 m=modelMatrix*instanceMatrix;
#else
 mat4 m=modelMatrix;
#endif
 vec4 w=m*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(m)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `${ORTAK} varying vec3 vP,vN,vC; void main(){ vec3 E=uCam-vP; float d=length(E); vec3 V=E/d,N=normalize(vN); if(dot(N,V)<0.&&${o.iki ? 'true' : 'false'})N=-N; float up=N.y*.5+.5; vec3 l=mix(uDeep*1.1,vec3(.72,.98,1.02),up)*1.05; l+=vec3(.75,.95,.9)*kostik(vP.xz*.55+vP.y*.12)*max(N.y+.15,0.)*1.5; vec3 c=vC*l; ${o.f || ''} c=mix(derin(-V),c,exp(-d*.075)); gl_FragColor=vec4(c,1.); ${SON} }` });

// bolum: [{ ad: sahne adı, el: bölüm, cv: o bölümün tuvali }]
export function createDeniz({ bolum, yavas = () => { }, koptu = () => { }, zorla = false, dongu = 0 }) {
  // video çıkarırken: dalga hızları, döngü tam kapansın diye en yakın kata yuvarlanır
  if (dongu) for (const o of [...WA, ...WB]) o.w = Math.max(1, Math.round(o.w * dongu / TAU)) * TAU / dongu;
  const canvas = document.createElement('canvas'); seed = TOHUM;
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !zorla }); if (!R.capabilities.isWebGL2) throw Error('WebGL2 yok');
  { const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), ad = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); if (!zorla && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(ad)) { R.dispose(); throw Error('ekran kartı kullanılmıyor') } }
  R.toneMapping = T.NeutralToneMapping; R.autoClear = true; const gl = R.getContext(); gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const S = new T.Scene(), C = new T.PerspectiveCamera(38, 1, .12, 9000), kucuk = Math.min(screen.width, screen.height) < 700;

  // dalga dokuları
  const res = kucuk ? 128 : 256, qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const qm = new T.Mesh(tri); qm.frustumCulled = false; qs.add(qm);
  const kat = (w, L) => { const rt = new T.WebGLRenderTarget(res, res, { count: 2, type: T.HalfFloatType, format: T.RGBAFormat, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.textures.forEach(t => t.anisotropy = 8);
    return { rt, m: new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uW: { value: w.map(o => new T.Vector4(o.kx, o.kz, o.amp, o.w)) }, uP: { value: w.map(o => new T.Vector2(o.p, 0)) }, uL: { value: L }, uT: { value: 0 } }, vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: HESAP(w.length) }) } };
  const kA = kat(WA, LA), kB = kat(WB, LB);
  // köpük dokusu: baloncuk dokusu gibi hücreli gürültü
  const nz = (() => { const n = 256, d = new Uint8Array(n * n * 4), pts = [[26, .55], [58, .45]].map(([g, w]) => ({ g, w, p: Array.from({ length: g * g }, () => [rnd(), rnd()]) })); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (const { g, w, p } of pts) { const fx = x / n * g, fy = y / n * g, ix = fx | 0, iy = fy | 0; let m = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = p[((iy + j + g) % g) * g + (ix + i + g) % g], dx = ix + i + o[0] - fx, dy = iy + j + o[1] - fy; m = Math.min(m, dx * dx + dy * dy) } v += w * Math.min(1, Math.sqrt(m) * 1.15) } d.fill(v * 255, (y * n + x) * 4, (y * n + x) * 4 + 3); d[(y * n + x) * 4 + 3] = 255 } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t })();

  // bulut (kırmızı) ve su altı ışık deseni (yeşil): bir kez hesaplanır, sonra sadece okunur
  const bulut = (() => { const n = 256, d = new Uint8Array(n * n * 4), gr = o => { const g = 8 << o; return { g, v: Float32Array.from({ length: g * g }, rnd) } }, K = [0, 1, 2, 3, 4].map(gr), gp = 11, P = Array.from({ length: gp * gp }, () => [rnd(), rnd()]), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, a = .5; for (const { g, v } of K) { const X = x / n * g, Y = y / n * g, i = X | 0, j = Y | 0, u = f(X - i), w = f(Y - j), i1 = (i + 1) % g, j1 = (j + 1) % g; s += a * mix(mix(v[j * g + i], v[j * g + i1], u), mix(v[j1 * g + i], v[j1 * g + i1], u), w); a *= .5 }
      const X = x / n * gp, Y = y / n * gp, i = X | 0, j = Y | 0; let m1 = 9, m2 = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const o = P[((j + q + gp) % gp) * gp + (i + r + gp) % gp], D = Math.hypot(i + r + o[0] - X, j + q + o[1] - Y); if (D < m1) { m2 = m1; m1 = D } else if (D < m2) m2 = D }
      const k = (y * n + x) * 4; d[k] = s * 255; d[k + 1] = Math.pow(1 - Math.min(1, (m2 - m1) * 1.5), 5) * 255; d[k + 3] = 255 }
    const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t })();
  const col = () => ({ value: new T.Color() }), U = { uZen: col(), uHor: col(), uSunC: col(), uDeep: col(), uScat: col(), uSun: { value: new T.Vector3(0, 1, 0) }, uCam: { value: new T.Vector3() }, uGrad: { value: 3 }, uGlow: { value: 1 }, uStar: { value: 0 }, uCloud: { value: 0 }, uT: { value: 0 }, uDisc: { value: .03 }, uUnder: { value: 0 }, uAmp: { value: 1 }, uFoam: { value: 1 }, uHaze: { value: .001 }, uDag: { value: 0 }, uBulut: { value: bulut } };

  // ---- gökyüzü ----
  const sky = new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', fragmentShader: `${ORTAK} varying vec3 vD; void main(){ vec3 d=normalize(vD); gl_FragColor=vec4(uUnder>.5?derin(d):suUstu(vec3(d.x,max(d.y,0.),d.z)),1.); ${SON} }` })); sky.frustumCulled = false; sky.renderOrder = 10; S.add(sky);

  // ---- deniz yüzeyi: kameradan uzaklaştıkça seyrelen halkalar ----
  const su = (() => { const A = kucuk ? 170 : 256, B = kucuk ? 130 : 190, p = [0, 0, 0], ix = []; for (let j = 0; j < B; j++) { const t = j / (B - 1), r = .12 * Math.exp(t * Math.log(5200 / .12) * (.62 + .38 * t)) + t * 9; for (let i = 0; i < A; i++) { const a = (i + (j % 2) * .5) / A * TAU; p.push(Math.cos(a) * r, 0, Math.sin(a) * r) } } for (let i = 0; i < A; i++) ix.push(0, 1 + (i + 1) % A, 1 + i); for (let j = 0; j < B - 1; j++) for (let i = 0; i < A; i++) { const a = 1 + j * A + i, b = 1 + j * A + (i + 1) % A, c = a + A, d = b + A; ix.push(a, b, c, b, d, c) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const rip = Array.from({ length: 8 }, () => new T.Vector4(0, 0, -9, 0)); const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, A0: { value: kA.rt.textures[0] }, A1: { value: kA.rt.textures[1] }, B0: { value: kB.rt.textures[0] }, B1: { value: kB.rt.textures[1] }, uNoise: { value: nz }, uRip: { value: rip }, uTek: { value: new T.Vector4(0, 0, 1, 0) }, uTekB: { value: new T.Vector2(1.72, .72) }, uOzu: { value: 1 } }, vertexShader: SU_V, fragmentShader: SU_F })); m.frustumCulled = false; m.renderOrder = 5; S.add(m); m.userData.rip = rip; return m })();

  // ---- Hatay'ın dağları: denize inen sırtlar ----
  const daglar = [[2300, 520, 1.7, .66], [1750, 320, 5.2, .4], [1350, 165, 9.4, .14]].map(([r, h, s, p], k) => { const n = 420, v = [], y = [], ix = []; const f = x => { let a = 0, w = 1, t = 0; for (let o = 0; o < 6; o++) { a += w * (1 - Math.abs(Math.sin(x * (1.1 + o * .13) * 2 ** o + s * (o + 1)))); t += w; w *= .47 } return a / t };
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n - .5) * 2.7, u = (i / n - .5) * 2, en = Math.pow(clamp(Math.abs(u + [.06, .1, -.02][k]) * [1.9, 2.1, 2.3][k] - .16), .8), H = h * en * (.35 + .95 * f(i / n * 5 + s)); for (const q of [0, 1]) { v.push(Math.cos(a) * r, q ? H : -14, Math.sin(a) * r); y.push(q ? H / h : 0) } if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('ay', new T.Float32BufferAttribute(y, 1)); g.setIndex(ix);
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, uPus: { value: p } }, vertexShader: 'attribute float ay; varying vec3 vD; varying float vY; uniform float uDag; void main(){ vec3 p=position; vY=ay; vD=p; gl_Position=projectionMatrix*viewMatrix*vec4(p*vec3(1.,p.y>0.?uDag:1.,1.),1.); }', fragmentShader: `${ORTAK} uniform float uPus,uDag; varying vec3 vD; varying float vY; void main(){ vec3 h=gok(normalize(vec3(vD.x,40.,vD.z))); vec3 c=mix(uDeep*.8,h,clamp(uPus+(1.-vY)*.24+(1.-uDag),0.,1.)); gl_FragColor=vec4(c,1.); ${SON} }` })); m.renderOrder = 6 - k; m.frustumCulled = false; S.add(m); return m });

  // ---- tekne ve robot ----
  const amb = new T.HemisphereLight(0xffffff, 0x3a86b0, 1.6), gun = new T.DirectionalLight(0xffffff, 2.4); S.add(amb, gun, gun.target); S.fog = new T.FogExp2(0xffffff, .0004);
  const M = (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .5, clearcoat: .3, clearcoatRoughness: .3, ...o });
  { const e = new T.Scene(), b = (x, y, z, w, h, v) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m) }; e.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ color: 0x9fb4c4, side: 1 }))); b(0, 10, 3, 14, 8, 3); b(-9, 5, 6, 4, 8, 3); b(9, 4, -4, 4, 8, 2); b(0, -9, 0, 18, 18, .35); const p = new T.PMREMGenerator(R); S.environment = p.fromScene(e, .04).texture; p.dispose() }
  const tekne = new T.Group(); S.add(tekne); const ekle = (g, m, p = tekne, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o };
  const kutu = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, TAU / 4); s.absarc(-a, b, r, TAU / 4, TAU / 2); s.absarc(-a, -b, r, TAU / 2, TAU * .75); s.absarc(a, -b, r, TAU * .75, TAU); const v = Math.min(r * .8, d * .45), g = new T.ExtrudeGeometry(s, { depth: d - 2 * v, bevelEnabled: true, bevelThickness: v, bevelSize: v * .6, bevelOffset: -v * .6, bevelSegments: 6, curveSegments: 10 }); g.translate(0, 0, -(d - 2 * v) / 2); return g };
  { // gövde: kıçı küt, burnu sivri; x ileri
    const kesit = (t, ic) => { const s = 1 - Math.pow(clamp((t - .28) / .72), 2.1), w = (.74 - .1 * (1 - clamp(t / .35))) * Math.pow(Math.max(0, s), .72) - ic, ust = .5 + .34 * Math.pow(clamp((t - .3) / .7), 2) + .05 * Math.pow(1 - t, 3), alt = -.34 + .52 * Math.pow(clamp((t - .55) / .45), 2.4) + ic * 1.3; return { x: -1.72 + 3.5 * t - (ic && t > .9 ? ic * (t - .9) * 14 : 0), w: Math.max(0, w), ust, alt } };
    const kabuk = (ic, bas = 0) => { const p = [], ix = [], a = 44, b = 44; for (let i = 0; i <= a; i++) { const k = kesit(i / a, ic); for (let j = 0; j <= b; j++) { const f = (j / b - .5) * 2, s = Math.sign(f), u = Math.abs(f), yy = mix(k.alt, k.ust, Math.pow(u, 2.1)), ww = k.w * Math.pow(u, .62) * (1 + .07 * u); p.push(k.x + .1 * u * i / a, yy, s * ww) } } for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const q = i * (b + 1) + j, r = q + b + 1; ix.push(q, q + 1, r, q + 1, r + 1, r) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g };
    const dis = kabuk(0), uv = []; for (let i = 0; i <= 44; i++) for (let j = 0; j <= 44; j++) uv.push(i / 44, Math.abs(j / 44 - .5) * 2); dis.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const bc = document.createElement('canvas'); bc.width = 4; bc.height = 512; const bx = bc.getContext('2d'); for (const [k, y0, y1] of [['#fbfcff', 0, 1], ['#e8503a', 0, .64], ['#1559e6', .83, .94]]) { bx.fillStyle = k; bx.fillRect(0, (1 - y1) * 512, 4, (y1 - y0) * 512) } const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8; ekle(dis, M(0xffffff, { map: bt, side: 2, roughness: .32, clearcoat: .8 })); ekle(kabuk(.055), M(0xc98d52, { side: 2, roughness: .7, clearcoat: .1 }));
    const ah = M(0xa9672f, { roughness: .55 }); for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 40; i++) { const k = kesit(i / 40, .02); pts.push(new T.Vector3(k.x + .1 * i / 40, k.ust + .012, s * k.w * 1.07)) } ekle(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .035, 10), ah) }
    { const k = kesit(0, 0), s = new T.Shape(); for (let j = 0; j <= 22; j++) { const f = (j / 22 - .5) * 2, u = Math.abs(f), y = mix(k.alt, k.ust, Math.pow(u, 2.1)), z = Math.sign(f) * k.w * Math.pow(u, .62) * (1 + .07 * u); j ? s.lineTo(z, y) : s.moveTo(z, y) } const g = new T.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }); ekle(g, ah, tekne, k.x + .02, 0, 0, 0, -Math.PI / 2) }
    { const p = [], ix = []; for (let i = 0; i <= 44; i++) { const k = kesit(i / 44, .01); for (const f of [-1, 1]) p.push(k.x + .1 * i / 44, k.ust, f * k.w * 1.07); if (i < 44) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); ekle(g, new T.MeshBasicMaterial({ colorWrite: false, side: 2 })).renderOrder = 4 }
    ekle(kutu(.34, .05, 1.36, .02), ah, tekne, -.62, .3, 0); ekle(kutu(1.9, .04, .62, .02), M(0xb87a42, { roughness: .8 }), tekne, -.35, -.1, 0);
    // direk + yelken
    ekle(new T.CylinderGeometry(.026, .036, 2.9, 20), ah, tekne, .5, 1.5, 0); ekle(new T.CylinderGeometry(.02, .02, 1.5, 14), ah, tekne, -.2, .92, -.12, 0, .16, Math.PI / 2);
    const yk = (a, b, c, si) => { const g = new T.BufferGeometry(), p = [], ix = [], n = 22; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, v = j / n, x = mix(mix(a[0], b[0], v), c[0], u), y = mix(mix(a[1], b[1], v), c[1], u), z = mix(mix(a[2], b[2], v), c[2], u) + si * Math.sin(Math.PI * v) * Math.pow(Math.sin(Math.PI * Math.min(1, u * .9 + .1)), .8); p.push(x, y, z) } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = i * (n + 1) + j, r = q + n + 1; ix.push(q, q + 1, r, q + 1, r + 1, r) } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g };
    const bez = M(0xffffff, { side: 2, roughness: .85, clearcoat: 0, emissive: 0xffffff, emissiveIntensity: .1 }); tekne.userData.bez = bez; ekle(yk([.46, .98, 0], [-1, 1, -.24], [.47, 2.86, 0], -.2), bez); ekle(yk([1.72, .88, 0], [.62, .92, -.06], [.52, 2.5, 0], -.13), M(0x1559e6, { side: 2, roughness: .8, clearcoat: 0 }));
  }
  const robot = new T.Group(), kafa = new T.Group(), kol = new T.Group(); robot.position.set(-.62, .33, .08); robot.rotation.y = .12; robot.scale.setScalar(.54); tekne.add(robot);
  const gozM = new T.MeshBasicMaterial({ color: 0x86ecff }); { const w = M(0xf7f8fb, { roughness: .28, clearcoat: .9 }), d = M(0x14161f, { roughness: .12, clearcoat: 1 }), a = M(0x1559e6, { roughness: .3 });
    ekle(kutu(.82, .74, .62, .24), w, robot, 0, .42, 0); ekle(new T.CylinderGeometry(.1, .1, .06, 32), a, robot, 0, .5, .31, Math.PI / 2); ekle(new T.CylinderGeometry(.13, .16, .14, 32), d, robot, 0, .85, 0);
    kafa.position.set(0, .9, 0); robot.add(kafa); ekle(kutu(1.12, .82, .8, .27), w, kafa, 0, .42, 0); ekle(kutu(.88, .5, .16, .18), d, kafa, 0, .43, .36); for (const s of [-1, 1]) { ekle(new T.SphereGeometry(.085, 24, 20), gozM, kafa, s * .19, .45, .42).scale.z = .4; ekle(new T.CylinderGeometry(.13, .13, .1, 32), a, kafa, s * .6, .42, 0, 0, 0, Math.PI / 2) } ekle(new T.CylinderGeometry(.022, .022, .26, 12), d, kafa, 0, .94, 0); ekle(new T.SphereGeometry(.075, 24, 20), a, kafa, 0, 1.1, 0);
    ekle(new T.CapsuleGeometry(.095, .32, 8, 20), w, robot, -.53, .4, .06, 0, 0, -.35); kol.position.set(.44, .62, .04); robot.add(kol); ekle(new T.CapsuleGeometry(.095, .34, 8, 20), w, kol, 0, .24, 0); for (const s of [-1, 1]) ekle(new T.CapsuleGeometry(.11, .22, 8, 20), w, robot, s * .2, .06, .36, Math.PI / 2) }

  // ---- su altı ----
  const alt = new T.Group(); S.add(alt); const boya = (g, f) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new T.Color(); for (let i = 0; i < n; i++) { f(k, i, g.attributes.position); c.set([k.r, k.g, k.b], i * 3) } g.setAttribute('renk', new T.BufferAttribute(c, 3)); return g }, amat = o => new T.ShaderMaterial({ uniforms: U, side: o && o.iki ? 2 : 0, ...ALT(o) });
  const tepe = (x, z) => -11.5 + Math.sin(x * .16 + 1) * .7 + Math.sin(z * .21 + x * .07) * .8 + Math.sin(x * .9 + z * .55 + Math.sin(z * .4)) * .09 + Math.sin(x * 2.1 + z * 1.2 + Math.sin(z * .7) * 1.4) * .045;
  { const g = new T.PlaneGeometry(130, 130, 260, 260); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++)p.setY(i, tepe(p.getX(i), p.getZ(i))); g.computeVertexNormals(); alt.add(new T.Mesh(boya(g, k => k.set('#e9d3a4').multiplyScalar(.9 + rnd() * .1)), amat())) }
  const kayalar = new T.InstancedMesh(boya((() => { const g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = 1 + .22 * Math.sin(v.x * 3 + 1) * Math.sin(v.y * 2.6) + .1 * Math.sin(v.z * 6 + v.x * 4) + .04 * Math.sin(v.y * 15 + v.z * 11); p.setXYZ(i, v.x * s, v.y * s * .72, v.z * s) } g.computeVertexNormals(); return g })(), (k, i, p) => k.set('#6d7c86').lerp(new T.Color('#7fa07a'), clamp(p.getY(i) * .9))), amat(), 26), O = new T.Object3D();
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 6 + (i * 37 % 30), x = Math.cos(a) * r, z = Math.sin(a) * r - 6, s = .5 + (i * 13 % 10) * .17; O.position.set(x, tepe(x, z) + s * .15, z); O.rotation.set(rnd(), rnd() * 6, rnd() * .6); O.scale.set(s * 1.3, s, s); O.updateMatrix(); kayalar.setMatrixAt(i, O.matrix) } alt.add(kayalar);
  { // deniz çayırı
    const g = new T.PlaneGeometry(.13, 1.7, 1, 10); g.translate(0, .85, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++)p.setX(i, p.getX(i) * (1 - .85 * Math.pow(p.getY(i) / 1.7, 2))); g.computeVertexNormals(); const n = 900, c = new T.InstancedMesh(boya(g, (k, i, p) => k.set('#0f5a3a').lerp(new T.Color('#9bd860'), p.getY(i) / 1.7)), amat({ iki: 1, v: 'float yy=p.y/1.7; float fz=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; p.x+=sin(uT*1.1+fz+yy*2.)*.28*yy*yy; p.z+=cos(uT*.8+fz)*.16*yy*yy;' }), n);
    for (let i = 0; i < n; i++) { const o = i % 15, a = o * 2.4 + .8, r = 5 + o * 1.9, x = Math.cos(a) * r + (rnd() + rnd() - 1) * 2.1, z = Math.sin(a) * r - 7 + (rnd() + rnd() - 1) * 2.1, s = .55 + rnd() * .9; O.position.set(x, tepe(x, z) - .05, z); O.rotation.set(0, rnd() * 6, 0); O.scale.set(1, s, 1); O.updateMatrix(); c.setMatrixAt(i, O.matrix) } c.frustumCulled = false; alt.add(c) }
  // balık sürüsü
  const NF = kucuk ? 60 : 96, balik = (() => { const p = [], ix = [], a = 26, b = 16; for (let i = 0; i <= a; i++) { const u = i / a, x = .5 - u, h = .17 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, .62) * .93 + .03)), .9) + .012, w = h * .42; for (let j = 0; j <= b; j++) { const f = j / b * TAU; p.push(x, Math.cos(f) * h, Math.sin(f) * w) } } for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const q = i * (b + 1) + j, r = q + b + 1; ix.push(q, q + 1, r, q + 1, r + 1, r) }
    const yuzgec = q => { const o = p.length / 3; q.forEach(v => p.push(...v)); for (let i = 1; i < q.length - 1; i++) ix.push(o, o + i, o + i + 1) }; yuzgec([[-.44, 0, 0], [-.6, .1, 0], [-.74, .2, 0], [-.64, 0, 0]]); yuzgec([[-.44, 0, 0], [-.64, 0, 0], [-.74, -.2, 0], [-.6, -.1, 0]]); yuzgec([[.16, .13, 0], [.02, .27, 0], [-.18, .2, 0], [-.2, .1, 0]]); yuzgec([[0, -.14, 0], [-.12, -.24, 0], [-.18, -.1, 0]]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    boya(g, (k, i, q) => { const x = q.getX(i), y = q.getY(i); if (x < -.44 || Math.abs(y) > .172) k.set('#ff9a2e'); else if (y > .085) k.set('#1c6fd0'); else if (y > .035) k.set('#ffc63d'); else k.set('#eef6ff'); if (x > .33 && y > .02 && y < .07) k.set('#0b1020') });
    const m = new T.InstancedMesh(g, amat({ iki: 1, v: 'float fz=float(gl_InstanceID)*1.7; p.z+=sin(uT*9.+fz-p.x*5.)*.085*smoothstep(.35,-.7,p.x);', f: 'c+=vC*pow(max(dot(reflect(-vec3(.1,.95,.2),N),V),0.),12.)*.9;' }), NF); m.frustumCulled = false; alt.add(m); return { m, d: Array.from({ length: NF }, (_, i) => ({ f: i / NF * TAU * .42 + rnd() * .22, r: (rnd() - .5) * 2.6, y: (rnd() - .5) * 2.4, s: .5 + rnd() * .45, k: rnd() * 6 })) } })();
  // ışık huzmeleri
  const huzme = (() => { const g = new T.PlaneGeometry(1, 1, 1, 1); g.translate(0, -.5, 0); const m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: T.AdditiveBlending, uniforms: U, vertexShader: `${ORTAK} varying vec2 vU; varying float vI,vZ; void main(){ vU=uv; vI=float(gl_InstanceID); vec4 w=instanceMatrix*vec4(position*vec3(1.+1.6*(1.-uv.y),1.,1.),1.); vZ=distance(w.xyz,uCam); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `${ORTAK} varying vec2 vU; varying float vI,vZ; void main(){ float x=vU.x-.5; float a=exp(-x*x*26.)*smoothstep(0.,.7,vU.y)*smoothstep(1.,.72,vU.y)*(.4+.6*vn(vec2(vI*7.3+vU.x*2.,uT*.32+vI))); gl_FragColor=vec4(uScat*1.4+.12,a*.2*exp(-vZ*.03)); ${SON} }` }), 16); for (let i = 0; i < 16; i++) { const x = -15 + i * 2.1 + rnd() * 1.6, z = -4 - rnd() * 12; O.position.set(x, .3, z); O.rotation.set(0, 0, .3 + (rnd() - .5) * .1); O.scale.set(.5 + rnd() * 1.4, 15, 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix) } m.frustumCulled = false; alt.add(m); return m })();
  // baloncuklar
  { const n = 150, p = new Float32Array(n * 3); for (let i = 0; i < n; i++)p.set([(rnd() - .5) * 13, rnd() * 12, (rnd() - .5) * 12], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uPx: { value: 1 } }, vertexShader: `${ORTAK} uniform float uPx; varying float vA; void main(){ vec3 p=position; float s=.35+.65*fract(p.x*13.7); p.y=mod(p.y+uT*(.35+.5*s),11.5)-11.5; p.x+=sin(uT*1.3+p.z*3.)*.14; vec4 v=viewMatrix*vec4(p,1.); vA=smoothstep(0.,-1.4,p.y)*exp(v.z*.07); gl_PointSize=uPx*s*.085/max(.4,-v.z); gl_Position=projectionMatrix*v; }`, fragmentShader: `${ORTAK} varying float vA; void main(){ vec2 u=gl_PointCoord*2.-1.; float r=length(u); if(r>1.)discard; float a=smoothstep(.6,.98,r)*.7+.1+smoothstep(.34,0.,length(u-vec2(-.35,-.4))); gl_FragColor=vec4(vec3(.85,.98,1.),a*vA*.75*smoothstep(1.,.93,r)); ${SON} }` })); m.frustumCulled = false; alt.add(m); alt.userData.bal = m }

  // ------------------------------------------------------------------ sahneler
  // gunes: [yön açısı, yükseklik]; kam: [x,y,z] bak: [x,y,z]; d: dik ekranda (telefon) değişenler
  const G = {
    gunduz: { zen: '#2f97f0', hor: '#eaf8ff', gun: '#fff3dd', deep: '#014a78', scat: '#0fc4cc', sun: [.42, .4], grad: 2.7, glow: .55, star: 0, cloud: .85, disc: .012, amp: 1.15, foam: 1, haze: .0011, dag: 0, isik: 2.9, ort: 1.5, kam: [-3.6, 1.6, 12.4], bak: [.3, 3.75, 0], fov: 39, d: { kam: [-3.6, 2.2, 15], bak: [.1, 3.6, 0], fov: 50 } },
    hatay: { zen: '#5a62b8', hor: '#ffb385', gun: '#ff8a45', deep: '#12294f', scat: '#b5596b', sun: [.1, .085], grad: 3.4, glow: 1.25, star: 0, cloud: .6, disc: .042, amp: .85, foam: .5, haze: .00055, dag: 1, isik: 3.2, ort: .75, kam: [2.6, 1.4, 13.6], bak: [.7, 3.85, 0], fov: 40, d: { kam: [1.5, 1.8, 16], bak: [.35, 3.6, 0], fov: 52 } },
    robot: { zen: '#1c7fe0', hor: '#bfe6fd', gun: '#fff0d2', deep: '#014a78', scat: '#0fc4cc', sun: [.75, .62], grad: 5, glow: .4, star: 0, cloud: .7, disc: .012, amp: .85, foam: .8, haze: .0012, dag: 0, isik: 3.1, ort: 1.7, kam: [-.1, 2.75, 5.2], bak: [-1.75, 1.22, 0], fov: 37, d: { kam: [.7, 2, 5.6], bak: [-.42, 1.95, 0], fov: 48 } },
    derin: { zen: '#8fd6ff', hor: '#e9fbff', gun: '#fff6dc', deep: '#03406b', scat: '#22b6cf', sun: [-.35, .95], grad: 2, glow: .9, star: 0, cloud: .2, disc: .03, amp: .85, foam: 0, haze: .001, dag: 0, isik: 1.1, ort: .7, kam: [2.4, -6.9, 8.8], bak: [-.1, -5, -2], fov: 58, alt: 1, d: { kam: [1.4, -7.4, 9.6], bak: [0, -6.55, -2], fov: 66 } },
    gece: { zen: '#050a1c', hor: '#1d3566', gun: '#cfe0ff', deep: '#030b1c', scat: '#12365c', sun: [.7, .2], grad: 3, glow: .5, star: 1, cloud: .1, disc: .05, amp: .75, foam: .35, haze: .0008, dag: 0, isik: .9, ort: .32, kam: [-2.8, 1.5, 14.4], bak: [1.15, 4.4, 0], fov: 41, d: { kam: [-1.2, 1.9, 17], bak: [1.15, 4.9, 0], sun: [.25, .09], fov: 52 } },
    yildiz: { zen: '#060c20', hor: '#24407a', gun: '#cfe0ff', deep: '#040d20', scat: '#143a62', sun: [.56, .2], grad: 2.6, glow: .3, star: 1, cloud: .12, disc: .05, amp: .75, foam: .35, haze: .0008, dag: 0, isik: .9, ort: .32, kam: [-2.8, 1.9, 15], bak: [-1.2, 6.4, 0], fov: 46, d: { kam: [-1.2, 2.2, 19], bak: [-.4, 9.2, 0], sun: [.25, .1], fov: 56 } },
    safak: { zen: '#a7b9f5', hor: '#ffe4d3', gun: '#ffc79a', deep: '#1f5479', scat: '#5fb0b5', sun: [.06, .12], grad: 2.6, glow: .8, star: 0, cloud: .55, disc: .03, amp: .6, foam: .5, haze: .001, dag: .8, isik: 2.6, ort: 1.2, kam: [3.6, 2.1, 17.5], bak: [.2, 5.1, 0], fov: 39, d: { kam: [2.2, 2.4, 21], bak: [.2, 5.1, 0], fov: 52 } }
  };
  const c1 = new T.Color(), c2 = new T.Color(), hazir = k => { const o = { ...k }; for (const x of ['zen', 'hor', 'gun', 'deep', 'scat']) o[x] = new T.Color(k[x]); return o }; for (const k in G) G[k] = hazir(G[k]);

  // Tek bir ekran kartı tuvali var; sıradaki sahneyi çizip bölümün kendi tuvaline kopyalar.
  // Bölüm tuvalleri sayfanın parçası olduğu için arka plan, yazıyla birebir aynı hızda kayar.
  let W = 0, H = 0, dpr = 0, kal = 1, top = 0, say = 0, son = 0, last = performance.now(), zaman = 40, tavan = 1, rahat = 0, agir = 0, bas = last, tur = 0, yel = 0;
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 }, pos = new T.Vector3(), bak = new T.Vector3(), ray = new T.Raycaster(), v2 = new T.Vector2(), yer = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(); let ri = 0, sonR = 0;
  bolum.forEach(b => { b.g = b.cv.getContext('2d'); b.cizildi = 0 });
  function olc() {
    H = document.documentElement.clientHeight; const pr = bolum[0].ekran?.(); if (pr) H = pr; W = document.documentElement.clientWidth; let en = 0; for (const b of bolum) { const q = b.el.getBoundingClientRect(); b.y = q.top + scrollY; b.h = Math.ceil(q.height); en = Math.max(en, b.h) }
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt((kucuk ? 1.6e6 : 3.6e6) / (W * H * 1.2))) * kal; dpr = d; R.setPixelRatio(1); R.setSize(Math.round(W * d), Math.round(en * d), false);
  }
  function kamera(A) {
    C.aspect = W / H; const dik = C.aspect < 1.05, q = k => dik && A.d && A.d[k] !== undefined ? A.d[k] : A[k]; pos.set(...q('kam')); bak.set(...q('bak'));
    pos.x += ptr.sx * .55; pos.y += (pos.y > 0 ? -1 : 1) * ptr.sy * .22 + Math.sin(zaman * .5) * .05; const kh = yukseklik(pos.x, pos.z, zaman, A.amp)[0]; if (!A.alt) pos.y = Math.max(pos.y, kh + .55);
    C.position.copy(pos); C.lookAt(bak); C.rotation.z += Math.sin(zaman * .33) * .004; C.fov = q('fov'); return { q, under: pos.y < kh };
  }
  function sahneCiz(b) {
    const A = G[b.ad], { q, under } = kamera(A); C.setViewOffset(W, H, 0, 0, W, b.h); C.updateMatrixWorld();
    for (const [u, k] of [['uZen', 'zen'], ['uHor', 'hor'], ['uSunC', 'gun'], ['uDeep', 'deep'], ['uScat', 'scat']]) U[u].value.copy(A[k]);
    for (const [u, k] of [['uGrad', 'grad'], ['uGlow', 'glow'], ['uStar', 'star'], ['uCloud', 'cloud'], ['uDisc', 'disc'], ['uAmp', 'amp'], ['uFoam', 'foam'], ['uHaze', 'haze'], ['uDag', 'dag']]) U[u].value = A[k];
    const [sa, se] = q('sun'), amp = A.amp; U.uSun.value.set(Math.sin(sa) * Math.cos(se), Math.sin(se), -Math.cos(sa) * Math.cos(se)); U.uT.value = zaman; U.uUnder.value = under ? 1 : 0; U.uCam.value.copy(pos);
    // tekne dalgaya oturur
    const [h, sx, sz] = yukseklik(0, 0, zaman, amp), yon = .28 + Math.sin(zaman * .13) * .08; tekne.position.set(0, h * .92 + .1, 0); const n = v3.set(-sx * .75, 1, -sz * .75).normalize(); qt.setFromUnitVectors(yukari, n); qy.setFromAxisAngle(yukari, yon); tekne.quaternion.copy(qt).multiply(qy); su.material.uniforms.uTek.value.set(0, 0, Math.cos(yon), -Math.sin(yon));
    kafa.rotation.set(ptr.sy * .22, ptr.sx * .55 + Math.sin(zaman * .6) * .08, Math.sin(zaman * .8) * .03); const gb = zaman % 4.2 < .13 ? .1 : 1; kafa.children.forEach(o => { if (o.material === gozM) o.scale.y = gb });
    kol.rotation.z = b.ad === 'gunduz' || b.ad === 'safak' ? -.55 + Math.sin(zaman * (dongu ? 6 * TAU / dongu : 7.5)) * .32 : 2.75;
    gun.position.copy(U.uSun.value).multiplyScalar(20); if (se < .2) gun.position.y += 3; gun.position.z += 9 * (1 - A.dag * .6); gun.color.copy(A.gun); gun.intensity = A.isik; amb.intensity = A.ort; tekne.userData.bez.emissiveIntensity = A.ort * .16; amb.color.copy(A.hor); amb.groundColor.copy(A.hor).lerp(A.scat, .45).multiplyScalar(.7); S.environmentIntensity = A.ort * .42; S.fog.color.copy(under ? A.scat : A.hor); S.fog.density = under ? .055 : .0004;
    gozM.color.setRGB(.24 + A.star * .3, .84 + A.star * .6, 1 + A.star * .8); alt.visible = under; daglar.forEach(m => m.visible = !under && A.dag > .01);
    if (under) { alt.userData.bal.material.uniforms.uPx.value = H * dpr / Math.tan(C.fov * Math.PI / 360) * .5; const t = zaman * .17; balik.d.forEach((o, i) => { const f = t + o.f, r = 4.7 + o.r * .55 + Math.sin(f * 2.3) * .7, x = Math.cos(f) * r * 1.5 - .4, z = Math.sin(f) * r * .8 - 3.2, y = -7.15 + o.y * .6 + Math.sin(f * 1.7 + o.k * .2) * .7, f2 = f + .03, r2 = 4.7 + o.r * .55 + Math.sin(f2 * 2.3) * .7; O.position.set(x, y, z); O.rotation.set(0, Math.atan2(-(Math.sin(f2) * r2 * .8 - 3.2 - z), Math.cos(f2) * r2 * 1.5 - .4 - x), 0); O.scale.setScalar(o.s); O.updateMatrix(); balik.m.setMatrixAt(i, O.matrix) }); balik.m.instanceMatrix.needsUpdate = true }
    const w = Math.min(canvas.width, Math.round(W * dpr)), hh = Math.min(canvas.height, Math.round(b.h * dpr)); R.setViewport(0, canvas.height - hh, w, hh); R.render(S, C); if (gl.isContextLost()) return;
    if (b.cv.width !== w || b.cv.height !== hh) { b.cv.width = w; b.cv.height = hh } b.g.drawImage(canvas, 0, 0, w, hh, 0, 0, w, hh); b.cizildi = 1;
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!W) olc(); if (!W) return; zaman += calm ? 0 : dt; tur++;
    ptr.sx = mix(ptr.sx, ptr.x, 1 - Math.exp(-dt * 3)); ptr.sy = mix(ptr.sy, ptr.y, 1 - Math.exp(-dt * 3));
    // görünenler: ikisi birden görünüyorsa sırayla çizilir; henüz çizilmemiş sahneler önceden hazırlanır
    const y = scrollY, gor = bolum.filter(b => b.y < y + H && b.y + b.h > y), yakin = b => b.y < y + H * 2.3 && b.y + b.h > y - H * 1.3, hazir = gor.find(b => !b.cizildi) || bolum.find(b => !b.cizildi && yakin(b)); if (kucuk && tur % 30 === 0) for (const b of bolum) if (b.cizildi && !yakin(b)) { b.cv.width = b.cv.height = 1; b.cizildi = 0 } let is = gor.length > 1 ? [gor[tur % gor.length]] : gor; if (hazir) is = [hazir]; else if (calm) is = [];
    if (is.length) { for (const k of [kA, kB]) { k.m.uniforms.uT.value = zaman; qm.material = k.m; R.setRenderTarget(k.rt); R.render(qs, qc) } R.setRenderTarget(null); is.forEach(sahneCiz) }
    // kalite: ilk 1,5 saniye (hazırlık) sayılmaz; yavaşsa kademeli düşer, rahatladıkça geri çıkar
    if (zorla) return; const gec = now - son; son = now; if (now - bas < 1500 && gec < 250) return; if (gec < 1000) { top += gec; say++ }
    if (say >= 40 || top > 700) { const o = top / say, eski = kal; top = say = 0;
      if (o > 23) { rahat = 0; if (kal <= .56) { if (o > 50 && ++agir > 3) { run(false); yavas(); return } } else { tavan = Math.max(.55, kal * .97); kal = Math.max(.55, kal * (o > 60 ? .6 : o > 34 ? .78 : .88)) } }
      else { agir = 0; if (o < 18.5 && ++rahat >= 2 && kal < tavan) { rahat = 0; kal = Math.min(tavan, kal * 1.12) } else if (rahat > 12) tavan = 1 }
      if (kal !== eski) olc() }
  }
  const halka = (e, g) => { const y = e.clientY + scrollY, b = bolum.find(b => b.y <= y && b.y + b.h > y); if (!b || !W) return; if (kamera(G[b.ad]).under) return; C.setViewOffset(W, H, 0, 0, W, b.h); C.updateMatrixWorld(); v2.set(e.clientX / W * 2 - 1, -((y - b.y) / b.h) * 2 + 1); ray.setFromCamera(v2, C); if (!ray.ray.intersectPlane(yer, hit) || hit.distanceTo(C.position) > 60) return; su.userData.rip[ri = (ri + 1) % 8].set(hit.x, hit.z, zaman, g) };
  const dur = new AbortController(), dinle = { passive: true, signal: dur.signal }; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); run(false); dur.abort(); koptu() }, { signal: dur.signal });
  const v3 = new T.Vector3(), qt = new T.Quaternion(), qy = new T.Quaternion(), yukari = new T.Vector3(0, 1, 0);
  let raf = 0; const loop = n => { raf = requestAnimationFrame(loop); frame(n) }, run = on => { cancelAnimationFrame(raf); if (on) { son = last = bas = performance.now(); top = say = 0; raf = requestAnimationFrame(loop) } };
  document.addEventListener('visibilitychange', () => run(!document.hidden), dinle); run(true);
  addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; if (zaman - sonR > .16) { sonR = zaman; halka(e, .34) } }, dinle);
  addEventListener('pointerdown', e => { if (!e.target.closest?.('a,button,header')) halka(e, 1.15) }, dinle);
  return { olc, stop: () => { run(false); dur.abort() }, dene: { kalite: v => { kal = v; olc() }, kopar: () => gl.getExtension('WEBGL_lose_context').loseContext() }, step: ms => frame(last + ms), ciz: (i, ms = 45) => { zaman += ms / 1000; for (const k of [kA, kB]) { k.m.uniforms.uT.value = zaman; qm.material = k.m; R.setRenderTarget(k.rt); R.render(qs, qc) } R.setRenderTarget(null); if (!W) olc(); sahneCiz(bolum[i]) }, durum: () => ({ kal: +kal.toFixed(2), dpr: +dpr.toFixed(2) }) };
}
