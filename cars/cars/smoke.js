// What the tyres leave: smoke, and dark lines of rubber on the road.
import * as THREE from '../assets/three.module.min.js';

const { sqrt, exp, max, min, sin, cos, abs, hypot, random } = Math, ease = (a, b, x) => (x = max(0, min(1, (x - a) / (b - a)))) * x * (3 - 2 * x);

/* ---------- smoke ----------
   Balls of smoke that were simulated as a fluid (make/puff.py) and lit from every side (make/puffs.py): smoke.webp holds BALLS of them, each PICTURES long. Every ball that lives here is one flat picture turned to the eye,
   which rolls and swells by those pictures and is lit by the lights of the scene. It melts into the road and into the car, and one ball throws its shade on the next. */
const ROW = 8, PICTURES = 32, BALLS = 2, AIR = 2.7, LOAD = 3, SHADE = 1;      // AIR: how fast still air stops what is thrown into it; LOAD: how many times over the whole picture may be painted with smoke; beyond it fewer are born, and those nearest to the eye fade
const DAY = { sun: new THREE.Color(1, 1, .97), sky: new THREE.Color(1, .98, 1.02), land: new THREE.Color(.62, .56, .52), glow: new THREE.Color(1, .62, .36) };
export class Smoke {
  constructor(scene, most = 230) {
    const f = () => new Float32Array(most);
    Object.assign(this, { most, count: 0, seen: 0, wind: 0, load: 0, thin: 1, shy: 1, car: null, turnBy: 0, tau: f(), age: f(), life: f(), from: f(), grow: f(), strong: f(), turn: f(), roll: f(), ball: f(), long: f(), fresh: f(), lit: f().fill(1), open: f().fill(1), ahead: f(), gone: f(), of: f(), wane: f(), clear: 0, warm: [], spot: new THREE.Vector3(), size: f(), far: f(), order: Uint16Array.from({ length: most }, (_, i) => i) });
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) this[k] = f();
    this.age.fill(99); this.life.fill(1);
    // a ball's picture is cut to eight corners: a square's own corners would be painted for nothing
    const g = this.geo = new THREE.InstancedBufferGeometry(), c = [], t = 1 / cos(Math.PI / 8); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; c.push(cos(a) * t, sin(a) * t, 0); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 7, 7, 4, 5, 7, 5, 6]);
    const add = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 8), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = add('place'); this.b = add('how'); this.c = add('pull'); g.instanceCount = 0;
    const sheet = new THREE.Texture(), fetch = n => new THREE.ImageLoader().load('cars/smoke.webp', i => { sheet.image = i; sheet.needsUpdate = true; }, undefined, () => { if (n < 7) setTimeout(fetch, 1500 * n, n + 1); }); fetch(1);      // a weak network is asked again
    // how far the car is, seen from the eye: a small picture of its light shape alone, so that smoke thins softly where it meets the car
    this.near = new THREE.WebGLRenderTarget(320, 240, { samples: 4 }); this.near.texture.minFilter = this.near.texture.magFilter = THREE.LinearFilter;
    const cut = this.cut = { value: new THREE.Vector4(0, 0, 1, 1) }, deep = this.deep = { value: new THREE.Vector2(0, 0) };
    const dim = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { cut, deep, lean: this.lean = { value: new THREE.Vector3() } }, vertexShader: 'attribute vec4 part; uniform vec4 cut; uniform vec3 lean; varying float d; void main(){ vec3 v=position; if(part.y<.5){ v.y-=.35; float k=cos(lean.x),l=sin(lean.x); v.xy=vec2(k*v.x+l*v.y,k*v.y-l*v.x); k=cos(lean.y); l=sin(lean.y); v.yz=vec2(k*v.y-l*v.z,k*v.z+l*v.y); v.y+=.35+lean.z; } vec4 m=modelViewMatrix*vec4(v,1.); d=-m.z; gl_Position=projectionMatrix*m; gl_Position.xy=(gl_Position.xy-cut.xy*gl_Position.w)*cut.zw; }', fragmentShader: 'uniform vec2 deep; varying float d; void main(){ gl_FragColor=vec4(clamp(.5+(d-deep.x)/deep.y,0.,1.),0.,0.,1.); }' });
    // the light shape has fine gaps between its panels: two smaller ones inside it close them
    this.small = new THREE.Scene(); this.stands = [1, .95, .89].map(k => { const m = new THREE.Mesh(new THREE.BufferGeometry(), dim); m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.userData.in = new THREE.Matrix4().makeScale(k, k, k).setPosition(0, .8 * (1 - k), 0); this.small.add(m); return m; });
    const V = () => ({ value: new THREE.Vector3() }), u = this.u = { sheet: { value: sheet }, car: { value: this.near.texture }, cut, deep, stand: { value: new THREE.Vector4(1, 0, 1, 0) }, tall: { value: 6 }, side_: { value: 1 }, lift: { value: 1 }, sun: V(), sunIs: V(), skyIs: V(), landIs: V(), glowIs: V(), fogIs: V(), fogAt: { value: new THREE.Vector2(1e6, 2e6) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
      vertexShader: `attribute vec4 place,how,pull; uniform vec3 sun; uniform vec2 fogAt; uniform vec4 stand; uniform float lift; varying vec2 at,shade; varying vec3 one,two; varying vec4 sunBy,glowBy,where; varying vec3 skyBy; varying float slant,misty,lies,before,aged;
        vec4 by(vec3 l,mat2 t){ l.xy=l.xy*t; return vec4(l.x*abs(l.x),l.y*abs(l.y),dot(l.xy,l.xy),l.z); }      // a light as a ball's own picture knows it: from its right, its top, its sides, and from before or behind
        void main(){
          vec4 m=viewMatrix*vec4(place.xyz,1.); float d=max(1.,-m.z), r=place.w; lies=step(how.w,0.); float c=cos(how.x), s=sin(how.x); mat2 t=mat2(c,s,-s,c);
          vec2 o=t*position.xy; vec3 p=(viewMatrix*vec4(pull.xyz,0.)).xyz; float l=length(p.xy); if(l>.01){ vec2 e=p.xy/l; o+=e*dot(o,e)*l; }      // drawn out along the way it was thrown
          if(lies>.5) m+=viewMatrix*vec4((t*position.xy*r).x,0.,(t*position.xy*r).y,0.); else m.xy+=o*r; gl_Position=projectionMatrix*m; if(lies<.5){ vec4 near=projectionMatrix*vec4(m.xy,m.z+min(r*.95*lift,d*.6),1.); gl_Position.z=near.z/near.w*gl_Position.w; }
          at=position.xy; float n=floor(how.y), k=how.y-n, ball=floor(how.z)*${PICTURES}., last=min(n+1.,${PICTURES - 1}.); n+=ball; last+=ball;
          one=vec3(mod(n,${ROW}.),${ROW - 1}.-floor(n/${ROW}.),k); two=vec3(mod(last,${ROW}.),${ROW - 1}.-floor(last/${ROW}.),abs(how.w));
          vec3 v=(viewMatrix*vec4(sun,0.)).xyz; sunBy=by(v,t); v=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; skyBy=by(v,t).xyz; glowBy=by((viewMatrix*vec4(0.,.12,-.993,0.)).xyz,t); shade=vec2(fract(how.z)*2.,pull.w);
          vec3 w=(vec4(m.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz; where=vec4(gl_Position.xy/gl_Position.w,d,r); slant=(cameraPosition.y-w.y)/cameraPosition.y;
          misty=smoothstep(fogAt.x,fogAt.y,d); before=stand.w*smoothstep(0.,5.,stand.x-d); aged=smoothstep(3.,14.,how.y); }`,
      fragmentShader: `uniform sampler2D sheet,car; uniform vec4 cut; uniform vec2 deep; uniform vec4 stand; uniform float tall,side_; uniform vec3 sunIs,skyIs,landIs,glowIs,fogIs; varying vec2 at,shade; varying vec3 one,two; varying vec4 sunBy,glowBy,where; varying vec3 skyBy; varying float slant,misty,lies,before,aged;
        void main(){
          float q=dot(at,at); if(q>.98) discard; vec2 c=clamp(at*.5+.5,.004,.996); vec4 t=mix(texture2D(sheet,(one.xy+c)/${ROW}.),texture2D(sheet,(two.xy+c)/${ROW}.),one.z);
          if(lies>.5){ gl_FragColor=vec4(0.,0.,0.,t.a*two.z*(1.-misty)); return; }      // its shade on the road
          t.a*=1.-aged*.85*smoothstep(.12,.92,q);      // the older a ball is, the softer its edge: the air has worn it away from outside
          float half_=where.w*sqrt(1.-q)*.8, d=where.z, room=smoothstep(0.,1.,(d/max(slant,.2)-d+half_)/(2.*half_));      // how much of the ball stands before the road, and before the car (which is let through a little more than it would be)
          vec2 s=(where.xy-cut.xy)*cut.zw*.5+.5; if(deep.y>0.&&all(greaterThan(s,vec2(0.)))&&all(lessThan(s,vec2(1.)))){ vec4 n=texture2D(car,s); if(n.a>.01){ float far=deep.x+(n.r/n.a-.5)*deep.y; room*=mix(1.,.75*smoothstep(0.,1.,(far-d+half_)/(2.*half_)),n.a); } }
          // nothing hides the car: what lies between it and the eye stays as low as its sills. up: where on the near side of the car this line of sight ends, 1 is its roof; the thicker wisps reach a little higher, so that no straight edge shows
          if(before>0.){ float up=cameraPosition.y*(1.-slant*side_/where.z)/tall-(t.a-.45)*.36; room*=1.-before*.97*smoothstep(-.14,.24,up)*(1.-smoothstep(9.,21.,abs(where.x-stand.y)*stand.z)); }
          float clear=max(1.-t.a,.02), a=1.-pow(clear,two.z*room*(1.+.35*aged)); if(a<.003) discard;
          vec2 g=(t.rg-.5)*1.7; float side=t.b, back=mix(.87,.20,t.a);
          #define FROM(l) (l.z*side+l.x*g.x+l.y*g.y+l.w*l.w*(l.w>0.?.61:back))
          vec3 col=sunIs*max(0.,FROM(sunBy))*shade.x+skyIs*(.35*side+.75*max(0.,skyBy.z*side+skyBy.x*g.x+skyBy.y*g.y+(1.-skyBy.z)*.55))*shade.y+landIs*(.5*side)+glowIs*max(0.,FROM(glowBy))*(.3+.7*shade.x);
          col*=mix(.62,1.,smoothstep(0.,6.5,(1.-slant)*cameraPosition.y));      // low over the road it lies in the shade of all the rest
          col=mix(col,fogIs,misty); gl_FragColor=linearToOutputTexel(vec4(col,1.)); gl_FragColor=vec4(gl_FragColor.rgb*a,a); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; scene.add(this.mesh);
    const was = scene.onBeforeRender; scene.onBeforeRender = (renderer, s, camera, target) => { was.call(scene, renderer, s, camera, target); if (sheet.image && !this.sent) { this.sent = true; renderer.initTexture(sheet); } if (this.mesh.visible) this.look(renderer, scene, camera, target); };
  }
  /** One ball is born. Everything in units and seconds; `v` as seen from the road. */
  puff(x, y, z, vx, vy, vz, life, from, grow, strong, long, aged = 0, of = 0) {
    let i = -1, old = -1; for (let n = 0; n < this.most; n++) { const j = this.turnBy = (this.turnBy + 1) % this.most, k = this.age[j] / this.life[j]; if (k >= 1) { i = j; break; } if (k > old) { old = k; i = j; } }
    if (old > -1 && old < .9 && this.age[i] < this.life[i]) return;      // none is free: better one less than one that vanishes
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.age[i] = aged; this.life[i] = life; this.from[i] = from; this.grow[i] = grow; this.strong[i] = strong; this.long[i] = long;
    this.turn[i] = random() * 6.283; this.roll[i] = (random() - .5) * .5; this.ball[i] = Math.floor(random() * BALLS); this.lit[i] = this.open[i] = .8; this.fresh[i] = 1; this.ahead[i] = this.gone[i] = this.wane[i] = 0; this.of[i] = of;
  }
  /** One tyre sliding: `at` where it touches the road, `flow` how the car moves (units a second), `much` 0..1 how hard it burns. `keep` belongs to that tyre; `root` is the car, whose tail shows where the wheel throws.
      `whole`: billows as in a show; else, in the race seen from above, only a thin veil close behind the wheel. */
  tyre(keep, at, flow, much, dt, root, whole = true) {
    const w = this.wind, was = keep.was ??= at.clone(); if (keep.seen !== this.seen - 1 || hypot(at.x - was.x, at.z - was.z - w * dt) > 40) { was.copy(at); was.z -= w * dt; } keep.seen = this.seen;
    const fx = flow.x, fz = flow.z - w, speed = hypot(fx, fz); if (root && (!this.car || much >= this.hard)) { this.car = root; this.hard = much; this.show = whole; }
    let bx = 0, bz = 1, outer = 0, aslant = 0; if (root) { const q = root.quaternion, p = root.position; bx = 2 * (q.x * q.z + q.w * q.y); bz = 1 - 2 * (q.x * q.x + q.y * q.y);
      const side = (at.x - p.x) * bz - (at.z - p.z) * bx; aslant = fx * bz - fz * bx; outer = max(-1, min(1, aslant / 30)) * (side > 0 ? 1 : -1);      // 1: the weight of the slide lies on this tyre, -1: on the other one
      if (much > 0) { (keep.by ??= new THREE.Vector3()).set(side, 0, (at.x - p.x) * bx + (at.z - p.z) * bz); (keep.flow ??= new THREE.Vector3()).copy(flow); keep.root = root; keep.whole = whole; if (!keep.warm) { keep.warm = true; this.warm.push(keep); } } }
    // a tyre must grow hot before it smokes thickly: at first it leaves a thin low ribbon, after most of a second billows, the sooner the more it is dragged sideways; and once the slide is over it goes on for a moment, less and less
    const now = this.time ?? 0, rest = max(0, now - (keep.time ?? -9) - dt), goal = min(1, much * 1.5); keep.time = now; keep.heat = (keep.heat ?? 0) * exp(-rest * 1.4); keep.heat += (goal - keep.heat) * (1 - exp(-dt * (goal > keep.heat ? 1.3 + 2.4 * ease(46, 72, abs(aslant)) : 1.4)));
    // when the weight is thrown over and the slide breaks off, what was born last thins away most: the trail tapers to its end instead of standing there like a wall
    keep.id ??= this.ids = (this.ids ?? 0) % 9999 + 1; keep.high = max(much, (keep.high ?? 0) * exp(-dt * .8)); if (keep.high > .5 && much < keep.high * .5) { keep.high = much; for (let i = 0; i < this.most; i++) if (this.of[i] === keep.id && this.age[i] < .9) this.wane[i] = 1.8 * (1 - ease(.05, .9, this.age[i])); }
    const burn = max(much, .62 * keep.heat * keep.heat), hard = ease(0, .75, burn), hot = ease(.45, .85, keep.heat), fat = hot * hard, swift = ease(50, 130, speed), torn = whole ? ease(40, 95, speed) * fat : 0, mix = (a, b, k) => a + (b - a) * k;      // swift: at road speed the wind tears it thin before it can swell; torn: into thick and thin pieces, high and low ones
    // the more road goes by, the closer they follow each other; every other one stays a thread behind the wheel, and the rest grow into billows. In the race only the outer tyre smokes so that it can be seen, close behind the wheel and never as wide as a lane
    const rate = this.thin * (whole ? min(1, .4 + burn) * (22 + min(52, speed * .32)) * (1 + .5 * swift * (1 - fat)) : (6 + speed * .26) * min(1, burn * 3)), thick = whole ? hard * (.5 + .5 * burn) * mix(.62, 1, hot) * (1 - .3 * swift) : burn * (.24 + .66 * max(0, outer) - .16 * max(0, -outer)), as = whole ? 1 : .5 + .28 * (root?.scale.x ?? 1); keep.due = min(6, (keep.due ?? random()) + dt * rate);
    const n = Math.floor(keep.due); for (let i = 0; i < n; i++) {
      keep.due--; const k = random(), rag = random(), nth = keep.nth = (keep.nth ?? 0) + 1, big = whole && nth % 2 === 0, x = was.x + (at.x - was.x) * k, z = was.z + w * dt + (at.z - was.z - w * dt) * k, back = whole ? (big ? 13 : 26) * (.5 + burn * .5) * (.7 + .6 * random()) : 0, old = (1 - k) * dt, take = whole ? mix(.26, big ? .16 : .1, fat) : .4, wild = whole ? (big ? 5 : 3) * mix(.4, 1, fat) : 3;
      this.puff(x + bx * .6, whole ? mix(.25, .5, fat) + .4 * random() : .5 + .4 * random(), z + bz * .6, bx * back + fx * take + (random() - .5) * wild, (1.5 + 3 * random()) * (whole ? mix(.3, 1, fat) : .7), bz * back + fz * take + (random() - .5) * wild,
        big ? (mix(1.5, 3.4, fat) + mix(.6, 1.7, fat) * random()) * (1 - .38 * swift) : whole ? .55 + .35 * random() : .5 + .4 * random(), (big ? mix(.5, .9, fat) : whole ? .5 : 1) * as, (big ? mix(1.2, 3.5, fat) * (1 - torn * .35 * (1 - rag)) : whole ? mix(1.1, 2.6, fat) : 3.4) * (.85 + .3 * random()) * as * (whole ? 1 + min(.18, speed * .004) - .25 * swift : 1), (big ? 1 : whole ? .55 : 1) * thick * (1 - torn * .5 * rag), big ? mix(1.5, .5, fat) : 1.3, whole ? old : old + .16, keep.id);
    }
    was.copy(at);
  }
  tick(dt, run) {
    if (dt <= 0) return;
    // the tyres that have stopped sliding and are still hot; when all smoke has been taken away from outside, none is
    let none = this.warm.length > 0; for (let i = 0; none && i < this.most; i++) none = this.age[i] >= this.life[i];
    for (let i = this.warm.length - 1; i >= 0; i--) { const k = this.warm[i], c = k.root; if (none || k.heat < .15 || !c.visible) { k.warm = false; k.root = null; this.warm[i] = this.warm[this.warm.length - 1]; this.warm.length--; } else if (k.seen !== this.seen) { const q = c.quaternion, bx = 2 * (q.x * q.z + q.w * q.y), bz = 1 - 2 * (q.x * q.x + q.y * q.y); this.tyre(k, this.spot.set(c.position.x + k.by.x * bz + k.by.z * bx, .1, c.position.z - k.by.x * bx + k.by.z * bz), k.flow, 0, dt, c, k.whole); } }
    this.wind = run / dt; this.hard = 0; this.seen++; let live = 0; const front = this.front = (this.front ?? .7) + (.7 + min(1.5, .7 * max(0, this.load - 1.8)) - (this.front ?? .7)) * min(1, dt * 4), slow = exp(-dt * AIR), T = this.time = (this.time ?? 0) + dt, hurry = this.load > LOAD + 1.5 ? 1 + (this.load - LOAD - 1.5) * .4 : 1; this.road = ((this.road ?? 0) + run) % 6000;
    this.thin += (min(1, max(.4, (LOAD / max(.1, this.load)) ** 1.5)) - this.thin) * min(1, dt * 2);
    for (let i = 0; i < this.most; i++) {
      // gone: what lies before the car thins out sooner, without growing for it
      const born = this.fresh[i], a = this.age[i] += born ? 0 : dt * hurry, k = (a + (this.gone[i] += dt * front * this.ahead[i])) / this.life[i]; if (k >= 1) { this.tau[i] = 0; this.age[i] = 99; continue; } live++;
      if (this.wane[i]) this.strong[i] *= exp(-dt * this.wane[i]);
      // the air itself turns slowly over the road, the same whirl for all who are in it, and warm smoke rises a little
      const x = this.x[i], y = this.y[i], z = this.z[i] - this.road, on = min(1, a * 1.5), wx = 2.2 + 2.6 * sin(z * .16 + T * .5) * cos(y * .23 + 1.3) + 1.3 * sin(x * .31 - z * .11 + T * .8), wz = 1.0 + 2.6 * sin(x * .17 - T * .4) * cos(y * .21) + 1.2 * cos(z * .29 + x * .13 - T * .7), wy = 1.9 * exp(-a * .55) + 1.1 * sin(x * .21 + T * .6) * sin(z * .19 + 1.7);
      this.vx[i] = this.vx[i] * slow + wx * on * (1 - slow); this.vz[i] = this.vz[i] * slow + wz * on * (1 - slow); this.vy[i] = this.vy[i] * slow + wy * on * (1 - slow);
      const r = this.size[i] = this.from[i] + this.grow[i] * sqrt(a * (1 + .12 * a)); if (born) this.fresh[i] = 0; else { this.x[i] = x + this.vx[i] * dt; this.z[i] += this.vz[i] * dt + run; this.y[i] = y + this.vy[i] * dt; } this.y[i] = max(r * .40, this.y[i]);
      this.turn[i] += this.roll[i] * dt * exp(-a * .4); this.tau[i] = max(0, this.strong[i] * ease(-.12, .45, a) * (1.05 * (1 - k) ** 1.2 - .05));      // the last of it is too thin to be worth painting
    }
    this.count = live; this.mesh.visible = live > 0; if (!live) { this.load = 0; this.car = null; }
  }
  /** Just before the picture is drawn: the lights, who stands before whom, and how far the car is. */
  look(renderer, scene, camera, target) {
    const { u, x, y, z, tau, size, order, most } = this, e = camera.matrixWorldInverse.elements, P = camera.projectionMatrix.elements;
    if (!this.lamps) this.lamps = { sun: scene.children.find(o => o.isDirectionalLight), air: scene.children.find(o => o.isHemisphereLight), flash: scene.children.find(o => o.isPointLight) };
    const { sun, air, flash } = this.lamps, white = .30, set = (v, c, by, k, pure = .6) => { const y = (.2126 * c.r + .7152 * c.g + .0722 * c.b) * (1 - pure); v.value.set((y + c.r * pure) * by.r * k, (y + c.g * pure) * by.g * k, (y + c.b * pure) * by.b * k); };      // white smoke hands the light round within itself until much of its colour is gone
    u.sun.value.copy(sun.position).sub(sun.target.position).normalize(); const L = u.sun.value;
    set(u.sunIs, sun.color, DAY.sun, sun.intensity * white * 1.12); set(u.skyIs, air.color, DAY.sky, air.intensity * white * 1.08); if (flash?.intensity) { const k = flash.intensity * .15, c = flash.color; u.skyIs.value.x += c.r * k; u.skyIs.value.y += c.g * k; u.skyIs.value.z += c.b * k; }
    set(u.landIs, DAY.land, air.color, air.intensity * white * .6); set(u.glowIs, DAY.glow, sun.color, .05 * (3.6 - sun.intensity)); if (scene.fog) { u.fogIs.value.setFromColor(scene.fog.color); u.fogAt.value.set(scene.fog.near, scene.fog.far); }
    // how much smoke lies between a ball and the sun, and over it; a part of them each time, and slowly
    const nth = this.nth = ((this.nth ?? 0) + 1) % 4;
    for (let i = nth; i < most; i += 4) { if (!tau[i]) continue; let s = 0, o = 0; const X = x[i], Y = y[i], Z = z[i];
      for (let j = 0; j < most; j++) { const q = tau[j]; if (!q || j === i) continue; const a = x[j] - X, b = y[j] - Y, c = z[j] - Z, rr = size[j] * size[j] * .8, dd = a * a + b * b + c * c, on = a * L.x + b * L.y + c * L.z; if (on > 0) { const k = 1 - (dd - on * on) / rr; if (k > 0) s += q * k * min(1, on / size[j]); } if (b > 0) { const k = 1 - (dd - b * b) / rr; if (k > 0) o += q * k * min(1, b / size[j]); } }
      this.lit[i] += (.10 + .90 * exp(-s * .8) - this.lit[i]) * .3; this.open[i] += (.42 + .58 * exp(-o * .4) - this.open[i]) * .3; }
    // where the car stands, seen from the eye
    const body = this.car?.children[0], shape = body?.geometry, own = this.car?.visible && shape?.userData.car, c = this.middle ??= new THREE.Vector3(), wide = own ? 3.2 * body.matrixWorld.getMaxScaleOnAxis() : 0; if (own) { if (!shape.boundingBox) shape.computeBoundingBox(); u.tall.value = shape.boundingBox.max.y * wide / 3.2; c.set(0, .8, 0).applyMatrix4(body.matrixWorld).applyMatrix4(camera.matrixWorldInverse); } const D = own ? -c.z : 1;
    if (own) { const m = body.matrixWorld.elements, to = i => abs(e[2] * m[i] + e[6] * m[i + 1] + e[10] * m[i + 2]); u.side_.value = D - 1.7 * to(8) - .7 * to(0); }      // the side of it that is nearer to the eye
    this.clear += ((own && this.show ? 1 : 0) - this.clear) * .12; u.stand.value.set(D, c.x / D * P[0] - P[8], D / P[0], D > wide ? this.clear : 0);
    u.lift.value = this.show ? 1 : .35;      // drawn a little before its place, or the road would cut it off; in the race only as far as that needs, so that every car hides what is lower than itself
    // the farthest first
    let load = 0; const far = this.far, fx = P[0], fy = P[5]; for (let i = 0; i < most; i++) far[i] = tau[i] ? -(e[2] * x[i] + e[6] * y[i] + e[10] * z[i] + e[14]) : -1e9;
    for (let i = 1; i < most; i++) { const o = order[i], d = far[o]; let j = i - 1; while (j >= 0 && far[order[j]] < d) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    const A = this.a.array, B = this.b.array, C = this.c.array; let n = 0;
    // under all of them lies the shade they throw on the road
    for (let i = 0; i < most; i++) { const d = far[i], r = size[i]; if (d < r + 4 || r < 2) continue; const t = min(1, tau[i]) * .085 * SHADE; if (t < .004) continue; const k = n * 4, y0 = y[i] / L.y; A[k] = x[i] - L.x * y0; A[k + 1] = .16; A[k + 2] = z[i] - L.z * y0; A[k + 3] = r * 1.05; B[k] = this.turn[i]; B[k + 1] = 24; B[k + 2] = this.ball[i]; B[k + 3] = -t; n++; }
    for (let q = 0; q < most; q++) { const i = order[q], d = far[i]; if (d < 2) { if (d < -1e8) break; continue; } const r = size[i], sx = (e[0] * x[i] + e[4] * y[i] + e[8] * z[i] + e[12]) / d * fx - P[8], sy = (e[1] * x[i] + e[5] * y[i] + e[9] * z[i] + e[13]) / d * fy - P[9], hx = r / d * fx, hy = r / d * fy;
      const w = min(1, sx + hx) - max(-1, sx - hx), h = min(1, sy + hy) - max(-1, sy - hy); if (w <= 0 || h <= 0) continue;
      this.ahead[i] = this.clear * ease(3, 12, D - d); const near = ease((r * .5 + 3) * this.shy, (r * 1.6 + 12) * this.shy, d), t = tau[i] * near * 1.02 - .015; if (t <= 0) continue; load += w * h * .207; const k = n * 4, a = this.age[i], f = min(PICTURES - 1.001, (a / 4.6) ** .75 * (PICTURES - 1)), v = this.long[i] * exp(-a * 2.2) / (hypot(this.vx[i], this.vy[i], this.vz[i]) + 6);
      A[k] = x[i]; A[k + 1] = y[i]; A[k + 2] = z[i]; A[k + 3] = r; B[k] = this.turn[i]; B[k + 1] = f; B[k + 2] = this.ball[i] + this.lit[i] * .499; B[k + 3] = t; C[k] = this.vx[i] * v; C[k + 1] = this.vy[i] * v; C[k + 2] = this.vz[i] * v; C[k + 3] = this.open[i]; n++; }
    this.load = load; this.shy = max(1, min(2.5, this.shy + (load > LOAD + .5 ? .08 * min(1, load - LOAD - .5) : -.006))); this.geo.instanceCount = n; for (const b of [this.a, this.b, this.c]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
    // the car by itself, cut out of the picture as large as it goes
    u.deep.value.set(0, 0); if (!own || !n || D < wide * 1.1) return; const d = D;
    const k = 1.12 / d; u.cut.value.set(c.x / d * fx - P[8], c.y / d * fy - P[9], 1 / (wide * fx * k), 1 / (wide * fy * k)); u.deep.value.set(d, wide * 2.2);
    const lean = body.material.userData.lean; if (lean) this.lean.value.copy(lean.value); for (const m of this.stands) { m.geometry = shape; m.matrixWorld.multiplyMatrices(body.matrixWorld, m.userData.in); } const { start, count } = shape.drawRange, had = renderer.shadowMap.autoUpdate, tone = renderer.getClearColor(this.tone ??= new THREE.Color()), deep = renderer.getClearAlpha(); shape.setDrawRange(own.i, own.si); renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.near); renderer.setClearColor(0, 0); renderer.render(this.small, camera); renderer.setRenderTarget(target); renderer.setClearColor(tone, deep); renderer.shadowMap.autoUpdate = had; shape.setDrawRange(start, count);
  }
}

/* ---------- rubber on the road ----------
   One ribbon for each tyre, whose pieces share their edges, so that nothing lies over itself: how dark it is runs from edge to edge. The road carries them all by one number. */
export class Marks {
  constructor(scene, most = 700) {
    Object.assign(this, { most, next: 0, road: 0, moved: 0 }); const g = this.geo = new THREE.BufferGeometry(), add = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(most * 4 * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pos = add('position', 3); this.ink = add('ink', 4);
    const n = new Uint16Array(most * 6); for (let i = 0; i < most; i++) n.set([0, 1, 2, 1, 3, 2].map(k => i * 4 + k), i * 6); g.setIndex(new THREE.BufferAttribute(n, 1));
    this.by = { value: 0 }; this.sky = { value: new THREE.Vector3(.5, .3, .22) };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { by: this.by, sky: this.sky },
      // ink: across the line (-1..1), metres along it, how dark, which tyre
      vertexShader: 'attribute vec4 ink; uniform float by; varying vec4 i; varying vec3 e; void main(){ i=ink; vec4 p=vec4(position.x,position.y,position.z+by,1.); e=cameraPosition-p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec4 i; varying vec3 e; uniform vec3 sky; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float n(vec2 p){ vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(a),h(a+vec2(1.,0.)),f.x),mix(h(a+vec2(0.,1.)),h(a+vec2(1.,1.)),f.x),f.y); }
        void main(){ float x=abs(i.x), s=i.y, w=fwidth(i.x), fine=1.-smoothstep(.05,.45,w);
          float run=n(vec2(i.x*4.+i.w,s*.10))*.55+n(vec2(i.x*11.+i.w*3.,s*.22+7.))*.45, grain=n(vec2(i.x*15.,s*30.)+i.w);      // streaks along the way, and the stones between which the rubber does not reach
          float a=i.z*(1.-smoothstep(.80-.25*run,1.,x))*(.62+.38*smoothstep(.30,.80,x))*mix(.82,.45+.85*run,fine)*mix(1.,.72+.42*grain,fine)*(.86+.28*n(vec2(s*.35,i.w)));
          float low=1.-normalize(e).y; vec3 c=vec3(.085,.082,.086)+sky*.55*low*low*low*low; gl_FragColor=vec4(c,clamp(a,0.,.86)); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -2; scene.add(this.mesh);      // under the names that lie on the road
  }
  /** The line under one tyre as it moves on to `at`; `much` 0 lifts the pen. The road moves by `run` under everything. */
  tyre(keep, at, wide, much, run) {
    const x = at.x, z = at.z - this.road - run; let l = keep.line; if (l && l.moved !== this.moved) { const by = this.moved - l.moved; l.z += by; l.az += by; l.hz += by; l.moved = this.moved; } const gap = l ? hypot(x - l.hx, z - l.hz) : 0; if (l && (gap > 60 || abs(x - l.hx) > 9)) l = keep.line = null;
    if (!l) { if (much < .03) return; keep.line = { hx: x, hz: z, x, z, dark: 0, now: 0, along: random() * 50, nx: 0, nz: 0, ax: 0, az: 0, ad: 0, id: -1, seed: Math.floor(random() * 40), dx: 0, dz: 0, moved: this.moved }; return; }
    l.now += (min(1, much * 1.25) * .74 - l.now) * min(1, .10 + gap * .05); if (gap < .02) return; const dx = x - l.x, dz = z - l.z, d = hypot(dx, dz); if (d < .25) { l.hx = x; l.hz = z; return; }
    // the last piece grows with the tyre until the way has bent or gone on for a while; then the next one begins at its edge
    const ux = dx / d, uz = dz / d; if (l.id < 0) { l.nx = -uz; l.nz = ux; l.id = this.take(); l.ax = l.x; l.az = l.z; l.ad = l.dark; }
    this.piece(l, x, z, -uz, ux, wide, l.now, d);
    if (d > 5 || d > .9 && (abs(ux * l.dz - uz * l.dx) > .05 || abs(l.now - l.ad) > .06)) { l.along += d / 3.3; l.x = l.ax = x; l.z = l.az = z; l.nx = -uz; l.nz = ux; l.ad = l.now; l.id = this.take(); l.dx = ux; l.dz = uz; if (l.now < .015 && much < .03) keep.line = null; }
    l.hx = x; l.hz = z;
  }
  take() { return this.next++ % this.most; }
  piece(l, x, z, nx, nz, wide, dark, d) {
    const i = l.id, p = this.pos.array, k = this.ink.array, y = .1, a = l.along, b = a + d / 3.3, s = l.seed;
    p.set([l.ax - l.nx * wide, y, l.az - l.nz * wide, l.ax + l.nx * wide, y, l.az + l.nz * wide, x - nx * wide, y, z - nz * wide, x + nx * wide, y, z + nz * wide], i * 12); k.set([-1, a, l.ad, s, 1, a, l.ad, s, -1, b, dark, s, 1, b, dark, s], i * 16);
    this.pos.addUpdateRange(i * 12, 12); this.ink.addUpdateRange(i * 16, 16); this.pos.needsUpdate = this.ink.needsUpdate = true;
  }
  tick(run) {
    // after hours of road the numbers would grow too coarse for a graphics chip: now and then everything is counted from here again
    if ((this.road += run) > 4000) { const p = this.pos.array, by = this.road; for (let i = 2; i < p.length; i += 3) p[i] += by; this.moved += by; this.road = 0; this.pos.clearUpdateRanges(); this.pos.addUpdateRange(0, p.length); this.pos.needsUpdate = true; }
    this.by.value = this.road;
  }
}
