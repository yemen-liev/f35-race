// A car of the race: its shape from cars/models, its paint the flag of its country, its wheels turning on the road, and the light of the place on all of it.
import * as THREE from '../assets/three.module.min.js';
import { fit, place } from './lights.js';

const asked = new Map(), FLAG = 2.9;      // metres of the car the flag is long, its middle on the middle of the roof; beyond it its edge goes on
const breath = () => new Promise(go => setTimeout(go));      // lets the race draw a picture before the next piece of work
/** A shape is fetched once, however many countries drive it. */
export function shape(id, asset) {
  if (!asked.has(id)) asked.set(id, (async () => {
    const head = await (await fetch(asset(`cars/models/${id}.json`))).json(), data = Uint8Array.from(atob(head.data), c => c.charCodeAt(0)).buffer; delete head.data;
    const { n, si, at, lo, size, axles } = head, i = head.i + 36, m = n + 8, g = new THREE.BufferGeometry();      // eight corners more: a dark box between the wheels, for whoever looks through the arches of a hollow model
    const p = new Float32Array(m * 3), q = new Uint16Array(data, at[0], n * 10); for (let k = 0; k < n; k++) for (let a = 0; a < 3; a++) p[k * 3 + a] = q[k * 10 + a] / 65535 * size + lo[a];
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const bytes = (Kind, from, size, norm) => { const b = new Kind(m * 4), s = new Kind(data, at[0], n * 20); for (let k = 0; k < n; k++) for (let a = 0; a < size; a++) b[k * 4 + a] = s[k * 20 + from + a]; return new THREE.BufferAttribute(b, 4, norm); };
    g.setAttribute('normal', bytes(Int8Array, 8, 3, true)); g.setAttribute('tint', bytes(Uint8Array, 12, 3, true)); g.setAttribute('finish', bytes(Uint8Array, 16, 4, true));
    const part = new Uint8Array(m * 4), s = new Uint8Array(data, at[0], n * 20); for (let k = 0; k < n; k++) { part[k * 4] = s[k * 20 + 11]; part[k * 4 + 1] = s[k * 20 + 15]; } g.setAttribute('part', new THREE.BufferAttribute(part, 4));
    if (head.uv) { const uv = new Uint16Array(m * 2); uv.set(new Uint16Array(data, head.uv, n * 2)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); }
    const all = m > 65535 ? new Uint32Array(i + si) : new Uint16Array(i + si), told = head.wide ? new Uint32Array(data, at[1], head.i + si) : new Uint16Array(data, at[1], head.i + si); all.set(told.subarray(0, head.i)); all.set(told.subarray(head.i), i); g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, i); g.userData.car = { i, si };      // behind its own triangles lie a few that stand for them in the shadow
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), size);
    await breath(); whole(p, part, all, head.i, axles);
    let sum = 0, many = 0; for (let k = 0; k < n; k++) if (part[k * 4 + 1] === 1) { sum += Math.abs(p[k * 3]); many++; } const track = many ? sum / many : .76; for (let k = 0; k < n; k++) if (part[k * 4] === 1 && part[k * 4 + 1] && Math.abs(p[k * 3]) > track + .16) p.set([0, axles[part[k * 4 + 1] - 1][1], axles[part[k * 4 + 1] - 1][0]], k * 3);      // splinters of the body that a model left on its wheels
    if (head.map) for (let k = 0; k < n; k++) if (part[k * 4 + 1]) { const o = k * 3, [z, r] = axles[part[k * 4 + 1] - 1], f = Math.min(1, r * 1.005 / Math.max(.01, Math.hypot(p[o + 1] - r, p[o + 2] - z))); if (Math.abs(p[o]) < track - .15) { p[o] = Math.sign(p[o]) * (track - .15); g.attributes.finish.array[k * 4 + 2] = 70; } p[o + 1] = r + (p[o + 1] - r) * f; p[o + 2] = z + (p[o + 2] - z) * f; }      // a scanned wheel has shreds of the arch and the axle hanging on it: pressed flat against its inner side they cannot whirl about
    for (let k = 0; k < n; k++) if (!part[k * 4 + 1] && (part[k * 4] < 2 || part[k * 4] === 4) && Math.abs(p[k * 3]) < track + .03 && Math.abs(p[k * 3]) > track - .4) for (const [z, r] of axles) if (Math.hypot(p[k * 3 + 1] - r, p[k * 3 + 2] - z) < r * 1.22) g.attributes.finish.array[k * 4 + 2] = 6;      // what lies inside an arch is dark: neither the sun nor the sky reaches it
    let sill = .6; for (let k = 0; k < n; k++) if ((part[k * 4] === 1 || part[k * 4] === 4) && !part[k * 4 + 1] && Math.abs(p[k * 3 + 2]) < .5 && Math.abs(p[k * 3]) > track - .12) sill = Math.min(sill, p[k * 3 + 1] + .07);
    const lid = [axles[0][0] - .41, axles[1][0] + .41].map((z, e) => { let y = 0; for (let k = 0; k < n; k++) if (!part[k * 4 + 1] && Math.abs(p[k * 3 + 2] - z) < .16 && Math.abs(p[k * 3]) < track - .2) y = Math.max(y, p[k * 3 + 1]); return Math.min(y - .05, axles[e][1] * 2 + .13); });
    for (let k = 0; k < 8; k++) { const o = n + k, x = k & 1 ? 1 : -1, y = k & 2, z = k & 4; p.set([x * (track - .24), y ? lid[z ? 1 : 0] : sill, z ? axles[1][0] + .41 : axles[0][0] - .41], o * 3); for (const [name, v] of [['normal', [x * 127, 0, 0, 0]], ['tint', [5, 5, 5, 0]], ['finish', [150, 0, 12, 0]]]) g.attributes[name].array.set(v, o * 4); }
    all.set([0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5, 0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 2, 6, 3, 3, 6, 7, 0, 1, 4, 1, 5, 4].map(k => n + k), head.i)
    const made = { id, head, geo: g, track, map: head.map ? asset(`cars/models/${id}.webp`) : null }; await breath(); made.fit = fit(id, made); await breath(); whirled(made); return made;
  })());
  asked.get(id).catch(() => asked.delete(id));
  return asked.get(id);
}

/** Rims, nuts and hub caps that a model has as pieces of its body would stand still in a turning tyre: whatever lies wholly inside the round of a wheel, as far out as its rim, belongs to that wheel. */
function whole(p, part, ix, end, axles) {
  const up = new Map(), top = k => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; }, out = new Set(), near = new Map(), n = part.length / 4 - 8;
  for (let k = 0; k < n; k++) if (!part[k * 4 + 1] && Math.abs(p[k * 3]) > .62) for (const [z, r] of axles) if (Math.hypot(p[k * 3 + 1] - r, p[k * 3 + 2] - z) < r * 1.03) { up.set(k, k); const c = [0, 1, 2].map(a => Math.round(p[k * 3 + a] / .001)).join(); if (near.has(c)) up.set(k, top(near.get(c))); else near.set(c, k); }
  for (let t = 0; t < end; t += 3) for (let e = 0; e < 3; e++) { const a = ix[t + e], b = ix[t + (e + 1) % 3]; if (up.has(a) && up.has(b)) up.set(top(a), top(b)); else if (up.has(a)) out.add(a); else if (up.has(b)) out.add(b); }
  const body = new Set([...out].map(top)), far = new Map(); for (const k of up.keys()) far.set(top(k), Math.max(far.get(top(k)) ?? 0, Math.abs(p[k * 3])));
  for (const k of up.keys()) { const t = top(k); if (!body.has(t) && far.get(t) > .78) part[k * 4 + 1] = p[k * 3 + 2] < 0 ? 1 : 2; }
}

// What stands round a car, as its lacquer mirrors it. The sky is the picture of the place; hills, sand and road are reckoned, so that the road lies under the car and not a wall of sand.
const WORLD = `uniform sampler2D sky; uniform float night; uniform vec3 sunAt,sunny,airy,fair,cool;
  vec3 seen(vec3 p,vec3 d,float blur){
    float a=atan(d.x,-d.z), soft=.006+.12*blur+.6*blur*blur; vec3 E=sunny*sunAt.y*.318+airy*.318+.12, F=sunny*.19+airy*.2;      // on what lies flat, on what stands up
    vec3 c=textureLod(sky,vec2(a*.159155+.5,asin(clamp(d.y,0.,1.))*.31831+.5),2.+blur*7.).rgb; c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.5); c*=(1.+1.9*max(c.r,c.b))*mix(1.2,1.,night);
    float ridge=.055+smoothstep(.10,.85,abs(d.x))*.085+.025*sin(a*7.+1.)+.014*sin(a*17.)+.007*sin(a*41.); vec3 rock=vec3(.36,.215,.15)*F*(.80+.30*sin(a*11.+d.y*9.)*sin(a*5.-d.y*23.+2.))*mix(1.1,.7,smoothstep(0.,.3,d.y));
    c=mix(c,mix(rock,c,.12),smoothstep(-soft,soft,ridge-d.y)*step(.02,ridge));
    float t=p.y/max(-d.y,.004), out_=t*length(d.xz)/3.3; vec2 h=p.xz+d.xz*t; vec3 low=mix(vec3(.105,.103,.104),vec3(.40,.25,.14),smoothstep(44.,50.,abs(h.x)))*E;
    float side=dot(normalize(d.xz+1e-4),-normalize(sunAt.xz)), long_=1.5*length(sunAt.xz)/max(.2,sunAt.y); low*=mix(vec3(1.),(airy*.318+.12)/E,.95*smoothstep(long_+.5,long_-.4,out_)*smoothstep(-.1,.3,side)); low*=1.-.8*exp(-out_*2.2);      // the car's own shade on the road beside it, the longer the lower the sun
    low=mix(low,vec3(.50,.27,.13)*E,smoothstep(150.,700.,t)*.8);
    return mix(low,c,smoothstep(-soft,soft,d.y)); }
  // the same, from all sides at once, for what does not shine
  vec3 around(vec3 n){ vec3 E=sunny*sunAt.y*.318*(1.-.85*smoothstep(.15,-.45,dot(n.xz,normalize(sunAt.xz))))+airy*.318+.12; vec3 up=vec3(.27,.20,.33), low=vec3(.15,.125,.105)*E, glow=vec3(.85,.42,.17)*pow(max(0.,.5-.5*n.z),2.); return (mix(low,up,n.y*.5+.5)+glow*(.75+.25*n.y))*mix(1.,.8,night); }`;
// Through a window: the seats inside, and the world again behind the windows of the other side.
const CABIN = `uniform vec3 cabLo,cabHi;
  vec3 through(vec3 p,vec3 d){ p=clamp(p,cabLo+.015,cabHi-.015); vec3 q=1./(d+vec3(1e-5)), f=max((cabLo-p)*q,(cabHi-p)*q); float t=min(f.x,min(f.y,f.z)); vec3 E=sunny*.2+airy*.318, e=p+d*t, c=vec3(.010,.010,.011)*E;
    float k=(e.y-cabLo.y)/(cabHi.y-cabLo.y), l=(e.z-cabLo.z)/(cabHi.z-cabLo.z), open_=smoothstep(.10,.18,k)*smoothstep(.97,.86,k);
    open_*=f.x<=t?smoothstep(.10,.16,l)*smoothstep(.97,.92,l)*smoothstep(.018,.034,abs(l-.52)):f.z<=t?smoothstep(.98,.90,abs(e.x)/cabHi.x):0.;
    c+=seen(vWorld,normalize(vWorld-cameraPosition),.12)*open_*vec3(.062,.076,.073);
    for(int i=0;i<2;i++){ float s=mix(cabLo.z,cabHi.z,i==0?.47:.80), g=(s-p.z)*q.z; if(g>0.&&g<t){ vec3 h=p+d*g; h.x=abs(h.x)-cabHi.x*.48; h.y-=cabLo.y; vec2 a=abs(vec2(h.x,h.y-.16))-vec2(.07,.05), b=abs(vec2(h.x,h.y+.22))-vec2(.17,.24); float r=min(length(max(a,0.))-.05,length(max(b,0.))-.06); c=mix(c,vec3(.022,.021,.021)*E,smoothstep(.012,-.012,r)); } }
    return c; }`;

/** The paint of one car: `flag` laid over it from above, nose first; `spin` turns the wheels, `turn` steers, `lamps` lights the red ones (2.6: it brakes). `disc`: the same for its blurred wheels. */
export function lacquer(car, flag, photo = null, disc = null) {
  const { axles, box, roof = 0, glass = 1.2 } = car.head, f = car.fit;
  const u = disc ?? { ...place, photo: { value: photo }, pane: { value: glass }, flag: { value: flag }, spin: { value: new THREE.Vector2() }, whirl: { value: new THREE.Vector2() }, turn: { value: 0 }, lean: { value: new THREE.Vector3() }, track: { value: car.track }, lamps: { value: 1 }, burn: { value: 0 }, worn: { value: 1 }, axles: { value: new THREE.Vector4(...axles[0], ...axles[1]) }, laid: { value: new THREE.Vector3(roof, 1 / FLAG, 1 / Math.min(2.1, box[1][0] - box[0][0])) },
    cabLo: { value: f.cabin.min }, cabHi: { value: f.cabin.max }, eyes: { value: f.eyes }, nose: { value: f.nose }, tail: { value: f.tail }, pipe: { value: f.pipe }, bare: { value: f.bare }, plate: { value: f.plate } };
  const mat = new THREE.MeshPhysicalMaterial({ defines: { ...photo ? { PHOTO: 1 } : {}, ...disc ? { DISC: 1 } : {} }, clearcoat: 1, clearcoatRoughness: .035, side: disc ? THREE.FrontSide : THREE.DoubleSide, transparent: !!disc, depthWrite: !disc });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `#ifdef PHOTO
      varying vec2 vPhoto;
      #endif
      uniform float turn,track; uniform vec2 spin,whirl; uniform vec3 lean; uniform vec4 axles; attribute vec4 tint,finish,part; varying vec4 vTint,vFinish; varying vec3 vPlace,vWorld,vRay; varying float vKind; varying vec3 vLamp;
      #ifdef DISC
      varying vec3 vAxle,vAcross;
      #endif
      // a wheel rolls about its axle and the front ones steer; the body leans on its springs: lean is roll to its right, nose up, and lift in metres
      vec3 ride(vec3 v,bool place){ float r=place?1.:0.;
        if(part.y<.5){ float k=cos(lean.x),l=sin(lean.x); v.y-=.35*r; v.xy=vec2(k*v.x+l*v.y,k*v.y-l*v.x); k=cos(lean.y);l=sin(lean.y); v.yz=vec2(k*v.y-l*v.z,k*v.z+l*v.y); v.y+=(.35+lean.z)*r; return v; }
        vec2 c=part.y<1.5?axles.xy:axles.zw; float a=part.y<1.5?spin.x:spin.y, k=cos(a), l=sin(a);
        #ifdef DISC
        k=1.; l=0.;
        #endif
        v.z-=c.x*r; v.y-=c.y*r; v.yz=vec2(k*v.y+l*v.z,k*v.z-l*v.y); if(part.y<1.5){ float s=sign(position.x)*track*r; k=cos(turn); l=sin(turn); v.x-=s; v.xz=vec2(k*v.x+l*v.z,k*v.z-l*v.x); v.x+=s; } v.z+=c.x*r; v.y+=c.y*r; return v; }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `float quick=part.y<.5?0.:part.y<1.5?whirl.x:whirl.y; vec3 own_=normal;
        #ifndef DISC
        if(quick>0.&&abs(normal.x)<.6){ vec2 c=position.zy-(part.y<1.5?axles.xy:axles.zw); own_=normalize(mix(normal,vec3(normal.x,normalize(c.yx+1e-4)),quick*.85)); }      // the tread of a wheel that turns fast is one smooth band
        #endif
        vec3 objectNormal=ride(own_,false);`)
      .replace('#include <begin_vertex>', `vec3 transformed=ride(position-vec3(part.y>.5&&part.x<5.5?sign(position.x)*.022*quick:0.,0.,0.),true); vTint=tint; vFinish=finish; vKind=part.x; vPlace=position; vLamp=vec3(part.zw/127.5-1.,quick);
        { vec3 e=cameraPosition-modelMatrix[3].xyz; vRay=position-vec3(dot(modelMatrix[0].xyz,e),dot(modelMatrix[1].xyz,e),dot(modelMatrix[2].xyz,e))/dot(modelMatrix[0].xyz,modelMatrix[0].xyz); vWorld=(modelMatrix*vec4(transformed,1.)).xyz; }
        #ifdef DISC
        { vec2 c=part.y<1.5?axles.yx:axles.wz; vAxle=(modelMatrix*vec4(position.x,c,1.)).xyz; vAcross=mat3(modelMatrix)*vec3(1.,0.,0.); }
        #endif
        #ifdef PHOTO
        vPhoto=vec2(uv.x,1.-uv.y);
        #endif`);
    s.fragmentShader = `#ifdef PHOTO
      uniform sampler2D photo; uniform float pane; uniform vec3 bare,plate; varying vec2 vPhoto;
      #endif
      uniform sampler2D flag; uniform vec3 laid,eyes[2]; uniform vec4 pipe; uniform float lamps,worn,nose,burn; uniform vec4 tail; varying vec4 vTint,vFinish; varying vec3 vPlace,vWorld,vRay; varying float vKind; varying vec3 vLamp;
      #ifdef DISC
      varying vec3 vAxle,vAcross;
      #endif
      float coat=0.,shut=1.,rough_=1.,metal_=0.; bool pane_=false,paint_=false; vec3 dye=vec3(0.);
      ${WORLD}\n${CABIN}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `int kind=int(vKind+.5); vec3 c=vTint.rgb; c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); shut=vFinish.z*vFinish.z; rough_=max(.045,vFinish.x); metal_=vFinish.y;
        vec3 own=texture2D(flag,vec2(.5+(vPlace.z-laid.x)*laid.y,.5-vPlace.x*laid.z)).rgb;
        { float m=max(own.r,max(own.g,own.b)), l=min(own.r,min(own.g,own.b)), k=own.r+own.g+own.b-m-l; k=(m-k)/max(m,.02); own*=1.-k*k*(.44+.5*own.g)*smoothstep(.12,.8,m); }      // no lacquer is as shrill as the colours of a screen
        if(kind==1){ coat=1.; c=mix(c,own,worn); paint_=true; dye=c; }
        #ifdef PHOTO
        else if(kind==4){ vec4 q=texture2D(photo,vPhoto); c=q.rgb; if(vPlace.z<nose){ float x=abs(vPlace.x), b=step(x,bare.x)*step(bare.y,vPlace.y)*step(vPlace.y,bare.z), n=step(x,plate.x)*step(plate.y,vPlace.y)*step(vPlace.y,plate.z); c=mix(mix(c,c*.09,b*q.a),vec3(.62,.62,.60),n); q.a*=(1.-b)*(1.-n)*smoothstep(1.55,1.9,length(vec2(abs(vPlace.x),vPlace.y)-eyes[0].xy)/eyes[0].z); } float l=max(q.r,max(q.g,q.b)), g=step(pane,vPlace.y)*smoothstep(.13,.07,l)*step(q.a,.5); c=mix(c,own*l*2.,q.a*worn); coat=max(q.a,g); pane_=g>.5; paint_=q.a>.5; dye=c*q.a; if(paint_) rough_=.34; }
        #endif
        else if(kind==2){ coat=1.; pane_=true; } else if(kind==3){ coat=.9; c*=1.-.62*smoothstep(.45,1.05,max(abs(vLamp.x),abs(vLamp.y))); } else if(kind==5){ coat=1.; c*=.42; metal_=.9; rough_=.24; }      // clear glass, a mirror bowl behind it
        if(pane_) c=vec3(0.);
        if(kind==0&&rough_>.7) c=max(c,vec3(.026,.027,.028));                       // rubber and rough plastic are dark grey in daylight, not black
        diffuseColor.rgb=c;
        #ifdef DISC
        coat=0.; float turning=vLamp.z, l=dot(c,vec3(.3,.6,.1)); diffuseColor.rgb=c*=mix(1.,.42,smoothstep(.06,.40,l));      // light spokes gone to a blur are half the dark between them
         diffuseColor.a=turning*smoothstep(1.,.93,abs(vLamp.x)); if(diffuseColor.a<.004) discard;
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough_;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal_;')
      .replace('#include <emissivemap_fragment>', `vec3 way=normalize(vRay);
        if(pane_) totalEmissiveRadiance+=through(vPlace,way);
        // a red lamp: a bulb deep behind its ribbed glass
        if(kind==3){ vec2 q=vLamp.xy-clamp(way.xy/max(.25,abs(way.z)),-1.,1.)*vec2(.22,.3); float r=dot(q,q), v=(max(0.,lamps-1.)+min(lamps,1.)*mix(.35,1.,night))*(.10+.62*exp(-r*3.2)+.10*exp(-r*.8)); totalEmissiveRadiance+=vec3(1.,.022,.012)*v+vec3(.25,.10,.05)*max(0.,v-.95); }
        #ifndef DISC
        if(vPlace.z>0.){ vec2 q=abs(vec2(abs(vPlace.x)-tail.x,vPlace.y-tail.y))/tail.zw; float m=smoothstep(1.05,.9,max(q.x,q.y))*(paint_?0.:1.)*smoothstep(-.2,.3,vPlace.z-1.6);
          if(m>0.){ float bar=exp(-pow((q.y-.45)*3.6,2.))*smoothstep(1.,.8,q.x)+.18; totalEmissiveRadiance+=vec3(1.,.022,.012)*bar*lamps*.55*m; }
          float red=(kind==0||kind==4)&&!paint_?smoothstep(1.8,3.5,c.r/max(.012,max(c.g,c.b)))*smoothstep(.04,.14,c.r)*step(1.5,vPlace.z)*step(.5,vPlace.y):0.; totalEmissiveRadiance+=vec3(1.,.03,.018)*red*lamps*(.05+.7*c.r*c.r); diffuseColor.rgb*=1.-.6*red;
          if(burn>0.){ vec3 g=vec3((pipe.w>.5?abs(vPlace.x):vPlace.x)-pipe.x,vPlace.y-pipe.y,vPlace.z-pipe.z-.12); totalEmissiveRadiance+=(diffuseColor.rgb*(.9-.65*metal_)+.012)*vec3(1.,.62,.42)*burn*2.2*exp(-dot(g,g)*7.); } }
        // a white lamp: its lens is the only thing that dazzles, the bowl round it only takes light from it
        else if(vPlace.z<nose&&!paint_){ float on=mix(.10,1.,night); vec2 at=vec2(abs(vPlace.x),vPlace.y)-vec2(sign(vPlace.x)*way.x,way.y)/max(.3,abs(way.z))*.022;
          for(int i=0;i<2;i++) if(eyes[i].z>0.){ float l=length(at-eyes[i].xy)/eyes[i].z; totalEmissiveRadiance+=vec3(1.,.965,.90)*on*(2.6*smoothstep(.95,.35,l)+.55*smoothstep(.12,.0,abs(l-1.25))+(kind==5?.30:.10)*exp(-l*l*.22))*(i==0?1.:.55); }
          if(kind==5) totalEmissiveRadiance+=vec3(.12,.118,.11)*night; }
        #endif`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat*=coat; if(pane_){ material.clearcoatF0=vec3(.065); material.clearcoatRoughness=min(1.,.018+geometryRoughness); material.specularColor=vec3(0.); material.specularF90=0.; }      // the sun in a window is a small spot and not the whole pane
        if(paint_) material.specularColor=.010+.30*pow(max(dye,vec3(0.)),vec3(.62));                                 // flakes under the lacquer shine in the flag's own colour, with no second grey mirror under the first
        if(kind==0&&rough_>.7||kind==6) material.specularF90=.22;                                 // rubber stays black however flat it is seen`)
      .replace('#include <lights_fragment_maps>', `vec3 N=inverseTransformDirection(geometryNormal,viewMatrix), D=normalize(vWorld-cameraPosition);
        iblIrradiance+=around(N)*2.4;
        #ifdef DISC
        { vec3 t=normalize(cross(vAcross,vWorld-vAxle)+1e-4)*.42; radiance+=.6*(around(reflect(D,normalize(N+t)))+around(reflect(D,normalize(N-t)))); material.specularColor=max(material.specularColor,vec3(.06)*smoothstep(.75,.45,rough_)+.02); }      // spokes gone to a blur still throw light to both sides: two fans that stand still
        #else
        radiance+=seen(vWorld,reflect(D,N),material.roughness);
        #endif
        if(material.clearcoat>0.){ vec3 M=inverseTransformDirection(geometryClearcoatNormal,viewMatrix); vec3 w=vWorld*2.1; if(paint_) M=normalize(M+.0045*vec3(sin(w.y*2.3+w.z),sin(w.z*1.7+w.x),sin(w.x*2.1+w.y))); clearcoatRadiance+=seen(vWorld,reflect(D,M),kind==4&&!pane_?.16:.03); }`)
      .replace('#include <aomap_fragment>', `{ float k=paint_?.8:kind==0||kind==4||kind==6?.85*(1.-metal_*.5):0.; vec3 f=mix(vec3(1.),fair,k), g=mix(vec3(1.),fair,k*.6); reflectedLight.directDiffuse*=f; reflectedLight.indirectDiffuse*=mix(vec3(1.),cool,k); reflectedLight.directSpecular*=g; reflectedLight.indirectSpecular*=g; if(paint_) clearcoatSpecularIndirect*=mix(vec3(1.),fair,.35); }
        reflectedLight.indirectDiffuse*=shut; reflectedLight.indirectSpecular*=smoothstep(.0,.5,shut); reflectedLight.directDiffuse*=mix(.35,1.,min(1.,shut*2.2)); clearcoatSpecularIndirect*=mix(shut,1.,.3);
        { float den=mix(.06,1.,smoothstep(.0,.02,shut)); reflectedLight.directDiffuse*=den; reflectedLight.indirectDiffuse*=den; reflectedLight.directSpecular*=den; reflectedLight.indirectSpecular*=den; clearcoatSpecularDirect*=den; clearcoatSpecularIndirect*=den; }`)
      .replace('#include <opaque_fragment>', `outgoingLight=mix(outgoingLight,.72+.33*(1.-exp(-(outgoingLight-.72)/.42)),step(.72,outgoingLight));      // bright spots roll off as on film instead of being cut
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'car' + (photo ? ' photo' : '') + (disc ? ' disc' : ''); mat.userData = u;
  return mat;
}

/** The wheels as they look when they turn fast: what is at each distance from the axle, all the way round, on one smooth dish over each rim. The rings of a scanned car are kept in lights.js, because its picture cannot be read here without losing what is transparent in it (`pic`: 512 x 512 spots without transparency, to read them once). */
export function whirled(car, pic = null) {
  if (car.discs && !pic) return car.discs;
  const { geo, head } = car, P = geo.attributes.position.array, Nn = geo.attributes.normal.array, T = geo.attributes.tint.array, F = geo.attributes.finish.array, W = geo.attributes.part.array, UV = geo.attributes.uv?.array, I = geo.index.array, end = geo.userData.car.i;
  const lin = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4), srgb = x => Math.round(255 * (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055));
  const M = 112, RINGS = 18, ROUND = 40, pos = [], nor = [], tint = [], fin = [], part = [], index = [];
  for (const axle of [1, 2]) for (const side of [1, -1]) {      // each side by itself: a scanned car does not stand quite in its middle
    const [cz, R] = head.axles[axle - 1], near = new Float32Array(M * M).fill(-9), what = new Int32Array(M * M).fill(-1);
    for (let t = 0; t < end; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2]; if (W[a * 4 + 1] !== axle || P[a * 3] * side < 0) continue;
      const h = M / 2 / R, ua = (P[a * 3 + 2] - cz) * h + M / 2, ub = (P[b * 3 + 2] - cz) * h + M / 2, uc = (P[c * 3 + 2] - cz) * h + M / 2, va = P[a * 3 + 1] * h, vb = P[b * 3 + 1] * h, vc = P[c * 3 + 1] * h, area = (ub - ua) * (vc - va) - (uc - ua) * (vb - va); if (Math.abs(area) < 1e-6) continue;
      const xa = Math.abs(P[a * 3]), xb = Math.abs(P[b * 3]) - xa, xc = Math.abs(P[c * 3]) - xa, left = Math.max(0, Math.ceil(Math.min(ua, ub, uc) - .5)), right = Math.min(M - 1, Math.max(ua, ub, uc) - .5), top = Math.min(M - 1, Math.max(va, vb, vc) - .5);
      for (let j = Math.max(0, Math.ceil(Math.min(va, vb, vc) - .5)); j <= top; j++) for (let i = left; i <= right; i++) {
        const du = i + .5 - ua, dv = j + .5 - va, k = (du * (vc - va) - (uc - ua) * dv) / area, l = ((ub - ua) * dv - du * (vb - va)) / area; if (k < 0 || l < 0 || k + l > 1) continue;
        const d = xa + k * xb + l * xc, o = j * M + i; if (d > near[o]) { near[o] = d; what[o] = k + l < .5 ? a : k > l ? b : c; }
      }
    }
    const ringOf = (i, j) => { const r = Math.hypot(i + .5 - M / 2, j + .5 - M / 2) / (M / 2) / .985; return r > 1 ? -1 : Math.round(r * RINGS); }, face = new Float32Array(RINGS + 1).fill(-9);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const r = ringOf(i, j); if (r >= 0) face[r] = Math.max(face[r], near[j * M + i]); }
    const ring = Array.from({ length: RINGS + 1 }, () => ({ n: 0, c: [0, 0, 0], r: 0, m: 0, s: 0, x: [] }));
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const r = ringOf(i, j); if (r < 0) continue; const g = ring[r], k = what[j * M + i]; g.n++; if (k < 0) { g.r += .6; continue; }
      let c = [0, 1, 2].map(a => lin[T[k * 4 + a]]); if (pic) { const x = Math.min(511, UV[k * 2] / 65535 * 511 | 0), y = Math.min(511, UV[k * 2 + 1] / 65535 * 511 | 0), o = (y * 512 + x) * 4; c = [0, 1, 2].map(a => lin[pic[o + a]]); }
      const shut = (F[k * 4 + 2] / 255) ** 2 * (.12 + .88 * Math.exp(-Math.max(0, face[r] - near[j * M + i] - .015) / .035));      // what lies deep between the spokes is in their shade
      for (let a = 0; a < 3; a++) g.c[a] += c[a] * (.25 + .75 * shut); g.r += F[k * 4] / 255; g.m += F[k * 4 + 1] / 255; g.s += shut; g.x.push(near[j * M + i]);
    }
    const deep = ring.map(g => g.x.sort((a, b) => a - b)[Math.floor(g.x.length * .99)] ?? null); for (let k = 0; k <= RINGS; k++) deep[k] ??= deep[k - 1] ?? deep.find(x => x !== null) ?? car.track;
    const kept = !pic && car.fit.rings ? car.fit.rings[axle - 1].match(/../g).map(x => parseInt(x, 16)) : null;
    for (let k = 0; k <= RINGS; k++) {
      const g = ring[k], n = Math.max(1, g.n), r = k / RINGS * R * .985, x = Math.max(deep[k], (deep[Math.max(0, k - 1)] + deep[Math.min(RINGS, k + 1)]) / 2) + .008, slope = (deep[Math.min(RINGS, k + 1)] - deep[Math.max(0, k - 1)]) / (2 * R / RINGS), l = Math.hypot(1, slope), base = pos.length / 3, dye = kept ? kept.slice(k * 3, k * 3 + 3).map(c => c * (k > 12 ? .78 : 1)) : g.c.map(c => srgb(c / n));
      for (let i = 0; i <= ROUND; i++) {
        const a = i / ROUND * 2 * Math.PI, z = Math.sin(a), y = Math.cos(a); pos.push(side * x, R + y * r, cz + z * r); nor.push(side / l * 127, -slope / l * y * 127, -slope / l * z * 127, 0);
        tint.push(dye[0], dye[1], dye[2], 255); fin.push(Math.min(255, Math.max(.34, g.r / n) * 255), g.m / n * 255 * .8, Math.sqrt(Math.min(1, .35 + .65 * g.s / n)) * 255, 0); part.push(6, axle, 127.5 + 127.5 * k / RINGS, i * 6 % 256);
        if (k < RINGS && i < ROUND) { const p = base + i, q = p + ROUND + 1; index.push(...side > 0 ? [p, q, p + 1, p + 1, q, q + 1] : [p, p + 1, q, p + 1, q + 1, q]); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor), 4, true));
  for (const [k, v, norm] of [['tint', tint, true], ['finish', fin, true], ['part', part, false]]) g.setAttribute(k, new THREE.BufferAttribute(Uint8Array.from(v), 4, norm));
  g.setIndex(index); g.boundingSphere = geo.boundingSphere; return car.discs = g;
}
