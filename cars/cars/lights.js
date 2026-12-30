// What gives light on a car and what takes it away: where its lamps and pipes are, the light they throw on the road, the dark under it, and the flame of its exhaust.
import * as THREE from '../assets/three.module.min.js';

const K = 3.3;                            // units of the course in a metre of a car
/** What all cars share: the sky they mirror, how far dusk has fallen (0..1), where the sun stands, the light of the sun and of the air, and what evens out the colour of each, so that a flag stays its own and rubber black under a red sun. */
export const place = { sky: { value: null }, night: { value: 0 }, sunAt: { value: new THREE.Vector3(-.57, .735, .367) }, sunny: { value: new THREE.Color(3, 2.6, 2.1) }, airy: { value: new THREE.Color(1.35, 1.3, 1.5) }, fair: { value: new THREE.Color(1, 1, 1) }, cool: { value: new THREE.Color(1, 1, 1) } };
const NOON = [new THREE.Color('#fff0d8'), new THREE.Color('#f3f0ff')], even = (out, c, noon) => { const r = c.r / noon.r, g = c.g / noon.g, b = c.b / noon.b, l = .3 * r + .6 * g + .1 * b; return out.setRGB(l / Math.max(.05, r), l / Math.max(.05, g), l / Math.max(.05, b)); };      // measured against the light of the race
let sun = null, air = null;
/** Once a frame: the light of the scene as it is now. */
export function light(scene) {
  sun ??= scene.children.find(o => o.isDirectionalLight); air ??= scene.children.find(o => o.isHemisphereLight); if (!sun) return;
  if (scene.environment?.mapping === THREE.EquirectangularReflectionMapping) place.sky.value = scene.environment;
  place.night.value = Math.max(0, Math.min(1, (1 - scene.backgroundIntensity) / .58)); place.sunAt.value.copy(sun.position).sub(sun.target.position).normalize(); 
  place.sunny.value.copy(sun.color).multiplyScalar(sun.intensity); even(place.fair.value, sun.color, NOON[0]); if (air) { place.airy.value.copy(air.color).multiplyScalar(air.intensity); even(place.cool.value, air.color, NOON[1]); }
}

/** How far out the rim of each car reaches, as a share of the whole wheel: what lies beyond is rubber. */
export const RIM = { accord0: .80, bmwm1: .835, camaro3: .825, corvette0: .765, defender0: .62, eclass0: .83, ferrari2: .735, gclass2: .70, gtr3: .75, lc710: .60, p9110: .84, pajero1: .575, rollsroyce0: .765, rr0: .80, sclass0: .835, tucson1: .795, wrangler0: .575 };
// In metres from the middle of the car, the same on both sides. eyes: the lenses of its headlamps, across, up and how large. pipes: across and up. tail: a red lamp the model has only as a dark shape: its middle and half its size. rings: the colours of a scanned car's wheels from the axle outwards, front and back. open: how much air reaches the paint at the least, for a model of few large faces. lens: round lamps that are not red: from where to where across and up, its kind and its colour. stray: the scanned car was red and its picture kept some of it beside the lamps: that is paint too. bare, plate: in front of a scanned car, what its picture wrongly has as paint: how far to each side, from where up to where. rim: the metal of its wheels where the model has none: colour, how rough, how much of a metal.
const PLACES = {
  lc710: { eyes: [[.514, .958, .078]], pipes: [[.56, .40]] },
  gclass2: { bare: [.80, .735, 1.075], plate: [.25, .575, .685], eyes: [[.604, .932, .062]], pipes: [[-.62, .43], [.62, .43]], rings: ['7d8a937d899369737b6971777079804b52573f44483c41453b3f433b3f4342474b545d6459636a3e464d343c42323a4032393f3b4044262a2c', '94a0a788939a7a838a71787e7c838952575c43484c42464a4045493e4246474d5160686f60686e454c5240474d3f464c3c434843484b292d2f'] },
  rr0: { eyes: [[.70, .932, .043], [.556, .893, .040]], pipes: [[-.50, .473], [.50, .473]], tail: [.76, 1.105, .125, .085] },
  defender0: { eyes: [[.622, .99, .062]], pipes: [[-.60, .42]], open: 215, lens: [[.74, .86, 1.05, 1.17, 3, 214, 104, 10], [.58, .738, .74, .90, 5, 226, 228, 230], [.77, .90, .66, .74, 0, 88, 9, 7]] },
  wrangler0: { eyes: [[.488, 1.037, .075]], pipes: [[.62, .42]] },
  pajero1: { stray: 1, eyes: [[.655, 1.0, .066]], pipes: [[-.38, .446]], tail: [.80, 1.02, .085, .17], rings: ['83827f6f6a66554e49453e38645d57342e27443c364e4b493f3a364d453e544d4756504b2b262134302a34302a332e29312c27302b27332d27', '83827f6f6a66554e49453e38645d57342e27443d364e4b48413c384d453e544d4756504b2b262134302a34302a332e29312c27302b27332c26'] },
  sclass0: { eyes: [[.735, .722, .044], [.60, .69, .034]], pipes: [[-.54, .373], [.54, .373]] },
  eclass0: { eyes: [[.756, .683, .042], [.617, .645, .034]], pipes: [[-.575, .323], [.575, .323]] },
  bmwm1: { eyes: [[.709, .643, .037], [.564, .638, .037]], pipes: [[-.375, .315], [-.286, .315], [.286, .315], [.375, .315]] },
  rollsroyce0: { rim: [150, 151, 156, 60, 235], eyes: [[.70, .81, .030], [.60, .81, .030]], pipes: [[-.507, .35], [.507, .35]] },
  p9110: { eyes: [[.703, .722, .048]], pipes: [[-.517, .26], [-.428, .26], [.428, .26], [.517, .26]], tail: [.68, .70, .15, .036] },
  ferrari2: { eyes: [[.62, .42, .042], [.51, .42, .036]], pipes: [[-.446, .347], [-.36, .347], [.36, .347], [.446, .347]] },
  camaro3: { eyes: [[.677, .693, .042]], pipes: [[-.60, .397], [.60, .397]] },
  corvette0: { eyes: [[.661, .662, .034]], pipes: [[-.173, .326], [-.058, .326], [.058, .326], [.173, .326]] },
  gtr3: { eyes: [[.68, .688, .034], [.766, .709, .024]], pipes: [[-.719, .41], [-.585, .41], [.585, .41], [.719, .41]] },
  accord0: { eyes: [[.70, .665, .026], [.60, .655, .026]], pipes: [[-.617, .333], [.617, .333]], rings: ['4141412f2f2f3636363c3c3c4040404141413c3c3c3b3b3b3535353737373939394343433b3b3b3535353737372424241111110b0b0b272727', '2626262727272b2b2b3535354040404242423e3e3e2f2f2f3434343232323333333939394747473e3e3e4141412f2f2f1414140c0c0c060606'] },
  tucson1: { eyes: [[.722, .898, .026], [.795, .906, .022]], pipes: [[.41, .339], [.517, .339]] },
};
/** Reads from a shape where its cabin, lamps and pipes are, and tells every corner of a coloured lamp where on that lamp it lies. */
export function fit(id, { head, geo }) {
  const { box } = head, at = PLACES[id] ?? { eyes: [[.65, .7, .04]], pipes: [[-.5, .35], [.5, .35]] }, p = geo.attributes.position.array, w = geo.attributes.part.array, ix = geo.index.array, end = geo.userData.car.i, n = p.length / 3;
  if (at.rim) { const t = geo.attributes.tint.array, f = geo.attributes.finish.array; for (let k = 0; k < n; k++) if (w[k * 4 + 1] && t[k * 4] > 90) { t.set(at.rim.slice(0, 3), k * 4); f.set(at.rim.slice(3), k * 4); } }
  if (at.open) { const sum = new Float32Array(n * 3), f = geo.attributes.normal.array;      // its few large faces were smoothed into the small ones round the lamps and hinges, which drew black folds: the larger face now has the say
    for (let t = 0; t < end; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], u = [0, 1, 2].map(e => p[b + e] - p[a + e]), v = [0, 1, 2].map(e => p[c + e] - p[a + e]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const out = m[0] * p[a] + m[1] * (p[a + 1] - .9) + m[2] * p[a + 2] * .8 < 0 ? -1 : 1; for (const o of [a, b, c]) for (let e = 0; e < 3; e++) sum[o + e] += m[e] * out; }
    for (let k = 0; k < n; k++) if (w[k * 4] === 1) { const o = k * 3, l = Math.hypot(sum[o], sum[o + 1], sum[o + 2]); if (l > 1e-7) for (let e = 0; e < 3; e++) f[k * 4 + e] = 127 * sum[o + e] / l; } }
  const tint = geo.attributes.tint.array, fin = geo.attributes.finish.array, face = geo.attributes.normal.array;
  for (let k = 0; k < n; k++) { const x = Math.abs(p[k * 3]), y = p[k * 3 + 1], z = p[k * 3 + 2];
    if (at.open && w[k * 4] === 1 && fin[k * 4 + 2] !== 6) fin[k * 4 + 2] = Math.max(at.open, fin[k * 4 + 2]);
    if (w[k * 4] === 3 && z > 1.9) for (const [a, b, c, d, kind, ...dye] of at.lens ?? []) if (x > a && x < b && y > c && y < d) { w[k * 4] = kind; tint.set(dye, k * 4); }
    if (!w[k * 4] && x < .3 && Math.abs(z) > 1.9 && tint[k * 4] > 222 && tint[k * 4 + 1] > 222 && Math.abs(face[k * 4 + 2]) > 120) p[k * 3 + 2] += Math.sign(z) * .009; }      // a number plate stands a finger's breadth off the paint
  // the glass tells how large the cabin is; a scanned car has only its picture
  const g = [[], [], []]; let sum = 0; for (let t = 0; t < end; t += 3) { const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]].map(k => k * 3); if (w[a / 3 * 4] !== 2 || p[a + 1] < .6) continue; const e = [0, 1, 2].map(k => p[b + k] - p[a + k]), f = [0, 1, 2].map(k => p[c + k] - p[a + k]), area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]); sum += area; for (const k of [a, b, c]) { g[0].push([Math.abs(p[k]), area]); g[1].push([p[k + 1], area]); g[2].push([p[k + 2], area]); } }
  const cabin = new THREE.Box3(), q = (l, s) => { let k = s * sum * 3; for (const [x, a] of l) if ((k -= a) <= 0) return x; return l.at(-1)[0]; }; if (g[0].length > 30) { g.forEach(l => l.sort((a, b) => a[0] - b[0])); const wide = q(g[0], .93); cabin.min.set(-wide, q(g[1], .04), q(g[2], .03)); cabin.max.set(wide, q(g[1], .97), q(g[2], .98)); } else { cabin.min.set(-.72, head.glass ?? 1.2, -.95); cabin.max.set(.72, box[1][1] - .13, box[1][2] - (box[1][1] > 1.6 ? .2 : .75)); }
  // corners of one lamp hang together by triangles or lie close to each other
  const up = new Map(), top = k => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; }, near = new Map();
  for (let k = 0; k < n; k++) if (w[k * 4] === 3 || w[k * 4] === 5) up.set(k, k);
  for (let t = 0; t < end; t += 3) if (up.has(ix[t])) for (const a of [1, 2]) if (up.has(ix[t + a])) up.set(top(ix[t]), top(ix[t + a]));
  for (const k of up.keys()) { const c = [0, 1, 2].map(a => Math.round(p[k * 3 + a] / .03)).join() + w[k * 4]; if (near.has(c)) up.set(top(k), top(near.get(c))); else near.set(c, k); }
  const lamps = new Map(); for (const k of up.keys()) { const t = top(k); if (!lamps.has(t)) lamps.set(t, { box: new THREE.Box3(), all: [], red: w[k * 4] === 3 }); const l = lamps.get(t); l.all.push(k); l.box.expandByPoint(new THREE.Vector3().fromArray(p, k * 3)); }
  let tail = null, most = 0; for (const l of lamps.values()) { const c = l.box.getCenter(new THREE.Vector3()), s = l.box.getSize(new THREE.Vector3()).multiplyScalar(.5).addScalar(.004), round = Math.abs(s.x - s.y) < .2 * s.x && s.x < .1 ? 255 : 0; for (const k of l.all) { fin[k * 4 + 3] = round; w[k * 4 + 2] = 127.5 + 127 * (p[k * 3] - c.x) / s.x; w[k * 4 + 3] = 127.5 + 127 * (p[k * 3 + 1] - c.y) / s.y; } if (l.red && c.z > 0 && c.x > .25 && c.y > .55 && s.x * s.y > most) { most = s.x * s.y; tail = [c.x, c.y, c.z + .3 * s.z]; } }
  // how far out the car reaches at a spot of its front or back
  const reach = (x, y, dir, r = .07) => { let far = -9; for (let k = 0; k < n; k++) if (Math.abs(p[k * 3] - x) < r && Math.abs(p[k * 3 + 1] - y) < r) far = Math.max(far, p[k * 3 + 2] * dir); return far > 0 ? far * dir : (dir > 0 ? box[1][2] - .15 : box[0][2] + .3); };
  const eyes = at.eyes.map(e => new THREE.Vector3(...e)); while (eyes.length < 2) eyes.push(new THREE.Vector3()); const redAt = tail ?? (at.tail ? [at.tail[0], at.tail[1], reach(at.tail[0], at.tail[1], 1) - .14] : id === 'eclass0' || id === 'accord0' ? [.72, .83, reach(.72, .83, 1)] : id === 'gclass2' ? [.645, .785, reach(.645, .785, 1)] : [.8, 1, reach(.8, 1, 1)]);
  const pipes = at.pipes.map(([x, y]) => { const z = reach(x, y, 1); return new THREE.Vector3(x, y, z < box[1][2] - .6 ? box[1][2] - .32 : z + .01); });
  const front = reach(eyes[0].x, eyes[0].y, -1);
  return { rings: at.rings, stray: at.stray ?? 0, bare: new THREE.Vector3(...at.bare ?? [0, 9, 9]), plate: new THREE.Vector3(...at.plate ?? [0, 9, 9]), cabin, eyes, nose: front + .38, front, tail: new THREE.Vector4(...at.tail ?? [0, -9, .1, .1]), red: new THREE.Vector3(...redAt), pipes, pipe: new THREE.Vector4(pipes.at(-1).x, pipes[0].y, pipes[0].z, pipes[0].x * pipes.at(-1).x < 0 ? 1 : 0) };
}

/* ---------- on the road: the dark under the car, and what its lamps and its flame throw there ---------- */
const plain = { transparent: true, depthWrite: false, fog: false };
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** One sheet lying under a car. It darkens what is already in the picture or makes it brighter, so the stones of the road show through both. `u`: the uniforms of the car's paint. */
export function under(car, u) {
  const { box, axles } = car.head, f = car.fit;
  const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...plain, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { night: place.night, lamps: u.lamps, burn: u.burn, turn: u.turn, size: { value: new THREE.Vector4(Math.min(1, box[1][0] - .08), box[0][2], box[1][2], car.track) }, axles: u.axles, eye: { value: new THREE.Vector3(f.eyes[0].x, f.front, f.red.x) }, pipe: u.pipe },
    vertexShader: `uniform float night,burn; uniform vec4 size; varying vec2 at; varying float off; void main(){ float ahead=.7+13.*night, behind=.7+2.4*max(night,burn), wide=size.x+.7+2.3*night; at=vec2(position.x*2.*wide,mix(size.y-ahead,size.z+behind,position.z+.5));
      vec4 w=modelMatrix*vec4(at.x*${K},0.,at.y*${K},1.); w.y=.15; off=abs(w.x); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float night,lamps,burn,turn; uniform vec4 size,axles,pipe; uniform vec3 eye; varying vec2 at; varying float off;
      void main(){ float mid=(size.y+size.z)*.5; vec2 d=abs(at-vec2(0.,mid))-vec2(size.x,(size.z-size.y)*.5)+vec2(.42,.5); float o=length(max(d,0.))+min(max(d.x,d.y),0.), lit=1.-.90*smoothstep(.62,-.02,o);
        for(int i=0;i<2;i++){ vec2 q=vec2(abs(at.x)-size.w,at.y-(i==0?axles.x:axles.z)); if(i==0){ float a=turn*sign(at.x); q=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a)); } q=max(abs(q)-vec2(.11,.15),0.); float e=dot(q,q); lit*=(1.-.90*exp(-e*55.))*(1.-.42*exp(-e*8.)); }      // black where the rubber stands, soft a hand's breadth round it
        vec3 c=vec3(0.);
        if(night>.01){ float z=eye.y-at.y; if(z>0.) for(int i=0;i<2;i++){ float x=at.x-(i==0?eye.x:-eye.x), k=x/(z+.55); c+=vec3(1.,.93,.78)*exp(-k*k*9.)*smoothstep(.1,4.2,z)*exp(-z*z*.009)*smoothstep(13.2,5.,z)*mix(.6,.26,smoothstep(43.,49.,off))*night; }
          vec2 r=vec2(abs(at.x)-eye.z,at.y-size.z-.35); c+=vec3(.75,.05,.03)*exp(-r.x*r.x*2.2-r.y*r.y*1.5)*(.12+.33*max(0.,lamps-1.))*night; }
        if(burn>.01){ vec2 r=vec2((pipe.w>.5?abs(at.x):at.x)-pipe.x,at.y-pipe.z-.6); r*=vec2(1.5,.95); float k=dot(r,r); c+=mix(vec3(1.,.55,.26),vec3(.72,.78,1.),exp(-k*5.))*exp(-k*1.3)*burn*.85; }
        gl_FragColor=vec4(c*lit,lit); }` }));
  m.frustumCulled = false; m.renderOrder = -1; return m;
}

/* ---------- a tight glow in front of a lamp that shines at the camera; lens and film make it, so it is small ---------- */
// lamps and pipes go with the body as it leans on its springs (the same turn as in the paint)
const LEANT = `uniform vec3 lean; vec3 leant(vec3 v){ float r=${K}, k=cos(lean.x), l=sin(lean.x); v.y-=.35*r; v.xy=vec2(k*v.x+l*v.y,k*v.y-l*v.x); k=cos(lean.y); l=sin(lean.y); v.yz=vec2(k*v.y-l*v.z,k*v.z+l*v.y); v.y+=(.35+lean.z)*r; return v; }\n`;
const cross = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
export function glow(car, u) {
  const f = car.fit, at = [], way = [], ix = [], put = (x, y, z, kind) => { const i = at.length / 3; for (const [a, b] of cross) { at.push(x * K, y * K, z * K); way.push(a, b, kind); } ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); };
  for (const s of [-1, 1]) { put(s * f.eyes[0].x, f.eyes[0].y, f.front, 0); put(s * f.red.x, f.red.y, f.red.z, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(way, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...plain, blending: THREE.AdditiveBlending, uniforms: { night: place.night, lamps: u.lamps, lean: u.lean },
    vertexShader: LEANT + `attribute vec3 way; uniform float night,lamps; varying vec2 p; varying vec3 c; void main(){ p=way.xy; vec4 m=modelViewMatrix*vec4(leant(position),1.); vec3 n=normalize((modelViewMatrix*vec4(0.,0.,way.z>.5?1.:-1.,0.)).xyz), e=normalize(-m.xyz); float s=length(modelMatrix[0].xyz)*${K}, f=dot(n,e), open_=smoothstep(.42,.80,dot(normalize((modelViewMatrix*vec4(sign(position.x)*.5,0.,way.z>.5?.87:-.87,0.)).xyz),e));      // a lamp looks out over its own corner: behind the nose or the tail it is not seen, nor is its glow
      c=way.z>.5?vec3(1.,.06,.03)*(.10+.30*max(0.,lamps-1.))*smoothstep(.05,.6,f):vec3(1.,.95,.85)*(.16+.5*smoothstep(.6,1.,f))*smoothstep(.0,.5,f); c*=night*open_; m.xyz+=e*.3*s; m.xy+=p*s*(way.z>.5?.20:.30); gl_Position=projectionMatrix*m; if(night<.02) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec2 p; varying vec3 c; void main(){ float r=dot(p,p); if(r>1.) discard; gl_FragColor=vec4(c*(exp(-r*5.)-.0067),1.); }' }));
  m.frustumCulled = false; m.renderOrder = 2; return m;
}

/* ---------- the flame ---------- */
/** What burns behind the pipes when it is pushed: hot and blue where it leaves them, orange where it goes out. `near` lends it a trace of the country's colour. */
export function flame() {
  const mat = new THREE.ShaderMaterial({ ...plain, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, on: { value: 0 }, near: { value: new THREE.Color() }, far: { value: new THREE.Color() }, reach: { value: 1 }, trace: { value: .22 }, seed: { value: 0 }, lean: { value: new THREE.Vector3() } },
    // one picture lies along the flame and turns to the camera; a round one stands in the mouth of the pipe for whoever looks straight into it
    vertexShader: LEANT + `attribute vec3 way; uniform float t,reach,seed; varying vec2 p; varying float kind,own; void main(){ p=way.xy; kind=way.z; own=seed+position.x; vec4 m=modelViewMatrix*vec4(leant(position),1.); float s=length(modelMatrix[0].xyz)*${K}; vec3 a=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz), e=normalize(-m.xyz); float end_=abs(dot(a,e));
      if(kind<.5){ float l=reach*(.86+.14*sin(t*5.1+own*9.)); m.xyz+=a*(p.y*l-.03)*s+normalize(cross(a,e)+vec3(1e-4))*p.x*.135*s*(.72+.32*reach); } else m.xyz+=vec3(p*.12*s*(.5+.5*end_)*(.8+.25*reach),0.)+a*.05*s;
      gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float t,on,seed,trace; uniform vec3 near; varying vec2 p; varying float kind,own;
      float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
      void main(){ vec3 blue=vec3(.38,.58,1.), fire=mix(vec3(1.,.47,.12),near,trace); float g=floor(t*1.5)*7.3+own*31.;
        if(kind>.5){ float r=length(p), k=exp(-r*r*4.)*smoothstep(1.,.7,r)*on; gl_FragColor=vec4(mix(blue,vec3(1.),exp(-r*r*9.))*k*1.1,k*.5); return; }
        float y=p.y, q=n(vec2(p.x*2.2+g,y*4.-t*2.6+g))*.6+n(vec2(p.x*5.+g,y*9.-t*5.+g))*.4, x=abs(p.x+(q-.5)*.55*y);
        float w=mix(.40,.62,smoothstep(0.,.25,y))*(1.-y*y*.75)+.02, edge=smoothstep(w,w*.25,x), tongue=smoothstep(1.,.30,y+(q-.5)*.75), k=edge*tongue*on;
        float core=smoothstep(w*.55,0.,x)*smoothstep(.62,.05,y+(q-.5)*.2), hot=smoothstep(w*.95,w*.2,x)*smoothstep(.85,.15,y);
        vec3 c=mix(fire*(.75+.6*q),blue*1.15,hot*.85); c=mix(c,vec3(.93,.97,1.),core);
        gl_FragColor=vec4(c*k,k*(.30+.45*core)); }` });
  const own = (near, far) => { const m = mat.clone(); m.uniforms = { t: mat.uniforms.t, on: { value: 0 }, near: { value: near }, far: { value: far }, reach: { value: 1 }, trace: { value: .22 }, seed: { value: Math.random() }, lean: { value: new THREE.Vector3() } }; return m; };
  return { mat, own };
}
/** Its shape for one kind of car, kept with it. */
export function flameOf(car) {                       // `long`: a car with one pipe burns longer, so that its support is seen from above as well as another's
  if (car.flame) return car.flame;
  const at = [], way = [], ix = []; for (const p of car.fit.pipes) for (const kind of [0, 1]) { const i = at.length / 3; for (const [a, b] of cross) { at.push(p.x * K, p.y * K, p.z * K); way.push(a, kind ? b : (b + 1) / 2, kind); } ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  const g = car.flame = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(way, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, car.fit.pipe.z * K), 9); g.userData.long = car.fit.pipes.length > 1 ? 1 : 1.35; return g;
}
/** In the show an engine only spits: a few short bangs when it is pushed hard or let go. `keep` belongs to the car; returns how much burns now, 0..1. */
export function spit(keep, push, dt) {
  const was = keep.pushed ?? push; keep.pushed = push; if ((was < .5) !== (push < .5)) { keep.spat = 0; keep.bangs = [[0, .09, .8], [.13, .07, .55], [.31 + .12 * Math.random(), .11, 1], [.62, .06, .5]]; }
  if (keep.spat === undefined) return 0; keep.spat += dt; let on = 0; for (const [a, l, k] of keep.bangs) { const t = (keep.spat - a) / l; if (t > 0 && t < 1) on = Math.max(on, k * (1 - t) ** .6); } if (keep.spat > 1) keep.spat = undefined; return on;
}
/** On the road the engine does not burn like a torch: it bangs. Support is answered at once by a volley of three, after that a flame of .1 to .3 s now and then for as long as it pushes. */
export function bursts(keep, push, dt) {
  if (push < .05) { keep.volley = undefined; return 0; }
  keep.volley ??= (keep.gap = keep.since = 0, keep.bang = 9, 0); keep.since += dt; keep.bang += dt;
  if (keep.bang >= (keep.last ?? 0) && (keep.gap -= dt) <= 0) { const n = keep.volley++; keep.bang = 0; keep.last = n ? .11 + .16 * Math.random() : .30; keep.gap = n < 3 ? .07 + .05 * Math.random() : .28 + .75 * Math.random() ** 2; keep.force = n < 3 ? 1 : .62 + .38 * Math.random(); }
  const t = keep.bang / keep.last; return t < 1 ? push * keep.force * Math.min(1, .55 + t * 6) * (1 - t ** 4) : 0;
}
// how far a wheel is blurred: from 9 radians a second on, wholly at 35; a leap in its angle is a new start and not speed
const blurred = (a, was, old, dt) => { const r = Math.abs(a - was) / dt, k = Math.max(0, Math.min(1, (r - 9) / 26)); return r > 500 ? old : old + (k * k * (3 - 2 * k) - old) * Math.min(1, dt * 14); };
/** Once a frame for each car: how far its wheels blur, how much its flame lights it, and which of its parts can be left out. `b` is what its body does, or null for a copy that shares its paint. */
export function tend(root, b, u, burning, dt) {
  const parts = root.children[1].children, discs = parts[1], halo = parts[2]; if (!discs || !u?.whirl) return;
  if (b) { const w = u.whirl.value, was = b.turned ??= { front: b.front, rear: b.rear };
    w.set(blurred(b.front, was.front, w.x, dt), blurred(b.rear, was.rear, w.y, dt)); was.front = b.front; was.rear = b.rear; u.burn.value = burning > .04 ? burning * (.75 + .25 * Math.random()) : 0; }
  discs.visible = u.whirl.value.x + u.whirl.value.y > .02; halo.visible = place.night.value > .02;
}
