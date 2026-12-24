// engine.js: turns a small recipe into seamless PBR textures on the GPU, using three.js.
//
//   import { MaterialEngine } from './engine.js';
//   const engine = new MaterialEngine(renderer);
//   const oak = engine.create({ id: 'planks', look: 'Smoked oak' }, 1024);
//   engine.fit(oak, 4, 3);      // a surface 4 m by 3 m whose UVs run 0-1
//   floor.material = oak;
//
// A recipe is { id, look?, params?, scale?, relief?, bump?, shine?, wear?, turn?, seed? }.
// relief scales the pattern's own depth; bump adds fine surface grain; wear varies roughness (smudges, dust, polish).
import * as THREE from 'three';
import { MATERIALS, GROUPS } from './materials.js';
export { MATERIALS, GROUPS };
export const byId = Object.fromEntries(MATERIALS.map(m => [m.id, m]));

const NOISE = `precision highp float;precision highp int;
uniform float seed;uniform int uMode;in vec2 vUv;layout(location=0) out vec4 outC;
#define PI 3.14159265
#define TAU 6.2831853
#define ss smoothstep
struct M{vec3 c;float h;float r;float m;float a;};
vec2 h2(vec2 p){uvec2 v=uvec2(ivec2(floor(p))+ivec2(int(seed)*1013+5000,int(seed)*577+9000));v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return vec2(v)/4294967295.;}
float h1(vec2 p){return h2(p).x;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
vec2 gr(vec2 i){float a=h1(i)*TAU;return vec2(cos(a),sin(a));}
float gn(vec2 p,vec2 per){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);
 return 1.4*mix(mix(dot(gr(a),f),dot(gr(vec2(b.x,a.y)),f-vec2(1,0)),u.x),mix(dot(gr(vec2(a.x,b.y)),f-vec2(0,1)),dot(gr(b),f-1.),u.x),u.y);}
float fb(vec2 p,vec2 per,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*gn(p+float(i)*13.,per);p*=2.;per*=2.;a*=.5;}return s;}
vec4 vo(vec2 p,vec2 per,float j){vec2 ip=floor(p);float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=ip+vec2(x,y),w=mod(c,per),d=c+.5+(h2(w)-.5)*j-p;float l=dot(d,d);if(l<a){b=a;a=l;id=w;}else b=min(b,l);}return vec4(sqrt(a),sqrt(b),id);}
vec3 ve(vec2 p,vec2 per,float j){vec2 ip=floor(p),mc,mr,id;float md=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=ip+vec2(x,y),w=mod(c,per),d=c+.5+(h2(w)-.5)*j-p;float l=dot(d,d);if(l<md){md=l;mr=d;mc=c;id=w;}}
 md=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=mc+vec2(x,y),d=c+.5+(h2(mod(c,per))-.5)*j-p;vec2 e=d-mr;if(dot(e,e)>1e-5)md=min(md,dot(.5*(mr+d),normalize(e)));}return vec3(md,id);}
float rd(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
// Raindrops on an upright surface: x is height of water, y how wet. Beads sit still, runs trail downwards.
vec2 drops(vec2 uv,float n,float amt,float runs){float h=0.;for(int i=0;i<3;i++){float fi=float(i),k=floor(n*(1.+fi*1.35));vec4 v=vo(uv*k+fi*3.1,vec2(k),.9);vec2 r=h2(v.zw+fi*30.+3.);float R=mix(.1,.42,r.x*r.x)*step(r.y,amt);h=max(h,sqrt(max(0.,R*R-v.x*v.x))/(.42*(1.+fi*1.1)));}
 float c=floor(n*.8),x=uv.x*c,id=floor(x);for(int j=-1;j<=1;j++){float q=mod(id+float(j),c);vec2 r=h2(vec2(q,71.));if(r.x>runs)continue;float y=fract(uv.y+r.y),wx=(gn(vec2(uv.y*5.+.5,q+.5),vec2(5.,c+9.))*.32+.5)+id+float(j),dx=x-wx;float head=length(vec2(dx*1.0,(y-.12)*c*(y<.12?1.:.55)));float R=.2+.16*r.x/max(runs,.01);h=max(h,sqrt(max(0.,R*R-head*head))/.42);
  float tr=ss(.9,.12,y)*step(.12,y),w=R*.38*(.7+.5*vn(vec2(uv.y*60.,q),vec2(60.,c+9.)))*tr;h=max(h,sqrt(max(0.,w*w-dx*dx))/.42*.8);}
 return vec2(h,ss(0.,.12,h));}
// Boards cut from a log: u 0-1 along the board, v metres across, L board length. Returns latewood, tone, fibre, pores.
vec4 wood(float u,float v,float L,vec2 rn,float ring,float knot){vec2 o=floor(rn*900.);float k=max(1.,floor(L*1.6+.5)),B=4096.;
 float w1=gn(vec2(u*k+rn.x*9.,v*2.5+o.y),vec2(k,B)),w2=gn(vec2(u*k*4.+rn.y*7.,v*16.+o.x),vec2(k*4.,B)),w3=gn(vec2(u*k+rn.y*5.,o.x+.5),vec2(k,B));
 float vv=v+(rn.x-.5)*.13+w1*.022+w2*.0035,dp=.02+.05*rn.y+.05*w3;float ks=0.;
 if(knot>0.){float kn=max(1.,floor(L*2.));float ku=u*kn,ki=floor(ku);vec2 kr=h2(vec2(ki,o.x+o.y));if(kr.x<knot*.8){vec2 d=vec2((ku-ki-.5)*L/kn*.55,v-(kr.y-.5)*.07);float r=length(d),z=.005+.007*h1(vec2(ki,o.y));ks=ss(z*1.2,z*.5,r);vv+=.028*exp(-r*r/(z*z*7.))*sign(d.y+.0001);}}
 float t=length(vec2(vv,dp))*ring+.25*w2,f=fract(t),late=ss(.05,.8,f)*(1.-ss(.86,1.,f));late*=.65+.35*h1(vec2(floor(t),o.x));
 float kf=max(2.,floor(L*22.));float fib=vn(vec2(u*kf,v*620.+o.y),vec2(kf,B*4.))*.6+vn(vec2(u*kf*2.,v*1300.+o.x),vec2(kf*2.,B*4.))*.4;
 float po=ss(.76,.92,vn(vec2(u*kf*2.+3.,v*900.+o.x),vec2(kf*2.,B*4.)))*(1.-late*.6);
 return vec4(max(late,ks),w1+.5*w2-ks*1.2,fib,po);}
void paintWood(inout M o,vec4 w,vec3 light,vec3 dark,float grain,float vary,vec2 rn){float k=w.x*.62+w.w*.55+(w.z-.5)*.35-w.y*.18;o.c=mix(light,dark,clamp(k*grain*1.15+.08,0.,1.));o.c*=1.+(rn.y-.5)*.75*vary;o.c=mix(o.c,o.c*vec3(1.08,.97,.86),rn.x*vary);o.h=.75-.35*w.w-.18*w.x*grain+.12*(w.z-.5);o.r=.6-.08*w.x+.1*w.w;}
`;
const VERT = `in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;

// Normal (mode 0), then ambient occlusion, roughness and metalness packed the glTF way (mode 1), then height (mode 2).
const DERIVE = `precision highp float;in vec2 vUv;layout(location=0) out vec4 outC;uniform sampler2D src;uniform vec2 px;uniform float depth;uniform int uMode;
float H(vec2 o){return texture(src,vUv+o*px).r;}
void main(){if(uMode==2){outC=vec4(vec3(clamp(H(vec2(0)),0.,1.)),1.);return;}
if(uMode==0){float dx=(H(vec2(1,0))-H(vec2(-1,0)))*2.+H(vec2(1,1))-H(vec2(-1,1))+H(vec2(1,-1))-H(vec2(-1,-1)),dy=(H(vec2(0,1))-H(vec2(0,-1)))*2.+H(vec2(1,1))-H(vec2(1,-1))+H(vec2(-1,1))-H(vec2(-1,-1));
 outC=vec4(normalize(vec3(-dx*depth/(8.*px.x),-dy*depth/(8.*px.y),1.))*.5+.5,1.);return;}
vec4 t=texture(src,vUv);float ao=0.;for(int i=0;i<16;i++){float a=float(i)*2.39996,r=(2.+float(i)*1.7)*(1./px.x)/1024.;vec2 d=vec2(cos(a),sin(a))*r;ao+=clamp((H(d)-t.r)*depth/(r*px.x)-.04,0.,1.2);}
outC=vec4(clamp(1.-ao/16.*1.5,.12,1.),t.g,t.b,1.);}`;

// Fine surface grain per group: [cells across a tile, slope]. A material can override it with `micro`.
const MICRO = { Wood: [150, .16], Stone: [120, .1], Mineral: [150, .26], Ceramic: [18, .06], Textile: [170, .3], Metal: [90, .06], Other: [110, .16] };
export function normalise(rec) {
  const def = byId[rec.id]; if (!def) return null;
  const params = {}, given = { ...(def.looks[rec.look] || {}), ...(rec.params || {}) };
  for (const p of def.params) {
    let v = given[p.key];
    if (p.type === 'color') v = /^#[0-9a-f]{6}$/i.test(v) ? v : p.def;
    else { v = Number.isFinite(+v) && v !== '' && v != null ? +v : p.def; v = p.type === 'select' ? Math.min(p.options.length - 1, Math.max(0, Math.round(v))) : Math.min(p.max, Math.max(p.min, v)); if (p.type === 'range' && p.step >= 1) v = p.min + Math.round((v - p.min) / p.step) * p.step; }
    params[p.key] = v;
  }
  const n = (v, d, a, b) => Number.isFinite(+v) && v != null ? Math.min(b, Math.max(a, +v)) : d;
  return { id: def.id, look: def.looks[rec.look] ? rec.look : undefined, params, scale: n(rec.scale, 1, .1, 5), relief: n(rec.relief, 1, 0, 3), shine: n(rec.shine, 0, -1, 1), turn: n(rec.turn, 0, 0, 1), bump: n(rec.bump, .5, 0, 1), wear: n(rec.wear, .5, 0, 1), seed: Math.round(n(rec.seed, 1, 0, 9999)) };
}

export class MaterialEngine {
  constructor(renderer) {
    this.r = renderer; this.programs = {};
    this.cam = new THREE.Camera(); this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri);
    this.derive = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: DERIVE, depthTest: false, depthWrite: false, uniforms: { src: { value: null }, px: { value: new THREE.Vector2() }, depth: { value: 0 }, uMode: { value: 0 } } });
    this.scratch = {}; this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  }
  program(def) {
    if (this.programs[def.id]) return this.programs[def.id];
    const uniforms = { seed: { value: 1 }, uMode: { value: 0 }, uShine: { value: 0 }, uBump: { value: 0 }, uWear: { value: 0 }, uMicro: { value: new THREE.Vector3() } }; let decl = 'uniform float uShine,uBump,uWear;uniform vec3 uMicro;';
    for (const p of def.params) { const n = p.key === 'char' ? 'char_' : p.key; decl += `uniform ${p.type === 'color' ? 'vec3' : 'float'} ${n};`; uniforms[n] = { value: p.type === 'color' ? new THREE.Color() : 0 }; }
    const fragmentShader = NOISE + decl + `void mat(vec2 uv,inout M o){${def.glsl}}
void main(){M o=M(vec3(.5),.5,.5,0.,1.);mat(vUv,o);
 if(uMode==1){float F=uMicro.x,g=fb(vUv*F+3.,vec2(F),3);o.h+=g*uBump*2.*uMicro.y/(F*3.)/max(uMicro.z,1e-5);
  float big=fb(vUv*3.+fb(vUv*5.+2.,vec2(5.),3)*.9,vec2(3.),5),mid=fb(vUv*22.+9.,vec2(22.),4),dust=ss(.12,.5,fb(vUv*60.+5.,vec2(60.),3));
  float w=big*.42+mid*.22+dust*.18+g*.16+(.55-clamp(o.h,0.,1.))*.16;o.r=clamp(o.r*(1.+uWear*w*1.7)+uWear*w*.14,.03,1.);}
 outC=uMode==0?vec4(clamp(o.c,0.,1.),o.a):vec4(o.h,clamp(o.r-uShine*.5,.03,1.),clamp(o.m,0.,1.),1.);}`;
    return this.programs[def.id] = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  }
  target(size, srgb) {
    const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: this.aniso, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
    t.texture.center.set(.5, .5); return t;
  }
  draw(mat, target) { this.tri.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  // Bakes one recipe into { map, normal, orm, height? } render targets. Pass the previous result back in to reuse it.
  bake(recipe, size = 1024, into = null, withHeight = false) {
    const rec = normalise(recipe), def = byId[rec.id], prog = this.program(def), u = prog.uniforms;
    for (const p of def.params) { const n = p.key === 'char' ? 'char_' : p.key; p.type === 'color' ? u[n].value.set(rec.params[p.key]) : u[n].value = rec.params[p.key]; }
    u.seed.value = rec.seed; u.uShine.value = rec.shine; u.uBump.value = rec.bump; u.uWear.value = def.noDirt ? 0 : rec.wear; const mi = def.micro || MICRO[def.group]; u.uMicro.value.set(mi[0], mi[1], def.depth * Math.max(.05, rec.relief));
    const s = this.scratch[size] ||= new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const out = into || { map: this.target(size, true), normal: this.target(size), orm: this.target(size) };
    if (withHeight && !out.height) out.height = this.target(size);
    const prev = this.r.getRenderTarget(), auto = this.r.autoClear; this.r.autoClear = false;
    for (const k of ['map', 'normal', 'orm']) if (out[k].width !== size) out[k].setSize(size, size);
    u.uMode.value = 0; prog.uniformsNeedUpdate = true; this.draw(prog, out.map);
    u.uMode.value = 1; prog.uniformsNeedUpdate = true; this.draw(prog, s);
    const d = this.derive.uniforms; d.src.value = s.texture; d.px.value.set(1 / size, 1 / size); d.depth.value = def.depth * rec.relief;
    ['normal', 'orm', 'height'].forEach((k, i) => { if (!out[k]) return; d.uMode.value = i; this.derive.uniformsNeedUpdate = true; this.draw(this.derive, out[k]); });
    this.r.setRenderTarget(prev); this.r.autoClear = auto;
    out.dispose ||= () => ['map', 'normal', 'orm', 'height'].forEach(k => out[k]?.dispose());
    return out;
  }
  // A ready three.js material. update() rebakes it in place, so meshes keep their reference.
  create(recipe, size = 1024) { const m = new THREE.MeshPhysicalMaterial(); m.addEventListener('dispose', () => m.userData.baked?.dispose()); return this.update(m, recipe, size); }
  update(m, recipe, size = 1024) {
    const rec = normalise(recipe), def = byId[rec.id]; const b = m.userData.baked = this.bake(rec, size, m.userData.baked);
    m.map = b.map.texture; m.normalMap = b.normal.texture; m.aoMap = m.roughnessMap = m.metalnessMap = b.orm.texture; m.roughness = m.metalness = 1; m.aoMapIntensity = 1.25;
    const ph = { clearcoat: 0, clearcoatRoughness: 0, sheen: 0, sheenRoughness: 1, transmission: 0, thickness: 0, ior: 1.5, anisotropy: 0, attenuationColor: '#ffffff', attenuationDistance: Infinity, ...(def.physical?.(rec.params) || {}) };
    ph.clearcoat = Math.max(0, Math.min(1, ph.clearcoat + Math.min(0, rec.shine)));
    const cc = ph.clearcoat > 0; m.clearcoatRoughnessMap = cc ? b.orm.texture : null; m.clearcoatNormalMap = cc ? b.normal.texture : null; m.clearcoatNormalScale.setScalar(def.group === 'Ceramic' ? 1 : .45); ph.clearcoatRoughness = Math.min(1, ph.clearcoatRoughness * 2.4 + (def.group === 'Ceramic' ? .12 : .06));
    for (const k in ph) if (k !== 'glow') k === 'attenuationColor' ? m.attenuationColor.set(ph[k]) : m[k] = ph[k];
    if (def.glow) { m.emissive.set('#ffffff'); m.emissiveMap = b.map.texture; m.emissiveIntensity = ph.glow; }
    if (ph.sheen) m.sheenColor.set(rec.params[def.params[0].key]).lerp(new THREE.Color(1, 1, 1), .25);
    const cut = !!def.cut; if ((m.alphaTest > 0) !== cut) { m.alphaTest = cut ? .5 : 0; } m.transparent = !!def.sheer; m.side = cut || def.sheer ? THREE.DoubleSide : THREE.FrontSide; m.needsUpdate = true;
    m.userData.recipe = rec; m.userData.tile = def.tile * rec.scale; return m;
  }
  repeat(m, x, y) { const a = m.userData.recipe.turn ? Math.PI / 2 : 0, b = m.userData.baked; for (const k of ['map', 'normal', 'orm']) { const t = b[k].texture; t.rotation = 0; t.center.set(0, 0); t.matrixAutoUpdate = false; const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); t.matrix.set(c * x, s * y, 0, -s * x, c * y, 0, 0, 0, 1); } return m; }
  // Sets real-world size for a surface measured in metres whose UVs run 0-1.
  fit(m, width, height) { return this.repeat(m, width / m.userData.tile, height / m.userData.tile); }
  // Reads the maps back as canvases, ready to save as PNG. Slow: use it for export only.
  readMaps(recipe, size = 2048) {
    const b = this.bake(recipe, size, null, true), out = {};
    for (const [k, name] of [['map', 'basecolor'], ['normal', 'normal'], ['orm', 'orm'], ['height', 'height']]) {
      const buf = new Uint8Array(size * size * 4); this.r.readRenderTargetPixels(b[k], 0, 0, size, size, buf);
      const c = document.createElement('canvas'); c.width = c.height = size; const img = new ImageData(size, size), row = size * 4;
      for (let y = 0; y < size; y++) img.data.set(buf.subarray(y * row, y * row + row), (size - 1 - y) * row);
      if (name !== 'basecolor' || !(byId[recipe.id].cut || byId[recipe.id].sheer)) for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
      c.getContext('2d').putImageData(img, 0, 0); out[name] = c;
      if (name === 'orm') { const q = document.createElement('canvas'); q.width = q.height = size; for (let i = 0; i < img.data.length; i += 4) img.data[i] = img.data[i + 2] = img.data[i + 1]; q.getContext('2d').putImageData(img, 0, 0); out.roughness = q; }
    }
    b.dispose(); return out;
  }
}
