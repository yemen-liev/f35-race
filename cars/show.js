// Fireworks, sparks, flames and flight paths. Everything here plays back what show.py made in Blender.
import * as THREE from './assets/three.module.min.js';

const premultiplied = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const raw = t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };

/** A flag's colour as fire: as deep as on the flag, only a little brighter, and crimson stays red instead of turning pink. */
export function burning(hex) {
  const c = new THREE.Color(hex), h = c.getHSL({}, THREE.SRGBColorSpace);
  if (h.s > .15) c.setHSL(h.h > .9 ? Math.max(h.h, .982) : h.h, Math.max(h.s, .9), Math.min(.52, Math.max(h.l + .06, .36)), THREE.SRGBColorSpace);
  const [r, g, b] = c.convertLinearToSRGB().toArray();
  return new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
}
/** Flag colours as light: black cannot glow, so it burns gold; dark colours are lifted. */
export function glowing(hex) {
  const c = new THREE.Color(hex), h = c.getHSL({}, THREE.SRGBColorSpace);
  if (h.l < .12) return new THREE.Color().setRGB(1, .76, .30, THREE.LinearSRGBColorSpace);
  if (h.s > .15) c.setHSL(h.h, Math.max(h.s, .85), Math.max(h.l, .55), THREE.SRGBColorSpace);
  const [r, g, b] = c.convertLinearToSRGB().toArray();
  return new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);   // the shaders below write screen colours directly
}

// How each kind of shell opens. n: stars; reach: of its size; trail: seconds of light each star draws behind it; fall: how it sinks; fat: how thick.
const KINDS = {
  peony: [{ n: 150, reach: 1, trail: .2, life: 1.9, fall: .2, fat: 1.25 }, { n: 46, reach: .45, trail: .14, life: 1.6, fall: .2, fat: 1.2, other: 1 }],
  chrysanthemum: [{ n: 130, reach: 1.05, trail: .62, life: 2.3, fall: .26, fat: .95, turns: 1 }],
  willow: [{ n: 120, reach: 1, trail: 1.15, life: 2.9, fall: .4, fat: .8, gold: 1, glitter: .5 }],
  palm: [{ n: 17, reach: 1.1, trail: 1.0, life: 2.5, fall: .5, fat: 2.7, up: .25 }, { n: 34, reach: .4, trail: .2, life: 1.3, fall: .2, fat: 1, gold: 1 }],
  saturn: [{ n: 100, reach: .62, trail: .24, life: 2, fall: .2, fat: 1.2 }, { n: 74, reach: 1.2, trail: .34, life: 2.1, fall: .2, fat: 1.15, other: 1, flat: 1 }],
  atom: [{ n: 60, reach: 1.1, trail: .4, life: 2.1, fall: .2, fat: 1.1, flat: 1 }, { n: 60, reach: 1.1, trail: .4, life: 2.1, fall: .2, fat: 1.1, flat: 2, other: 1 }, { n: 44, reach: .34, trail: .14, life: 1.7, fall: .2, fat: 1.2, gold: 1 }],
  crackle: [{ n: 90, reach: .95, trail: .5, life: 1.7, fall: .3, fat: .85, gold: 1 }, { n: 130, reach: 1.08, trail: .05, life: 2.5, fall: .3, fat: 1.5, glitter: 1, late: .75, white: 1 }],
  dahlia: [{ n: 44, reach: 1.05, trail: .55, life: 2.2, fall: .28, fat: 2.1, turns: 1 }, { n: 60, reach: .5, trail: .16, life: 1.7, fall: .2, fat: 1.2, other: 1 }],
};
export const SHELLS = Object.keys(KINDS);

/** Fireworks as they really burn: every star flies its own way from the break, slowed by the air, sinking, drawing its light behind it. All of it is worked out on the graphics chip. */
export class Fireworks {
  constructor(scene, most = 4200) {
    this.most = most; this.next = 0; this.now = 0; this.drift = 0; this.until = 0;
    const g = new THREE.InstancedBufferGeometry(), steps = 6, at = [], index = [];
    for (let k = 0; k <= steps; k++) { at.push(-1, k / steps, 0, 1, k / steps, 0); if (k < steps) { const a = k * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
    const own = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.from = own('src', 4);                       // where, and when it was lit
    this.way = own('way', 4);                        // how far it would fly, and how long it lasts
    this.look = own('look', 4);                      // trail, fall, thickness, glitter
    this.one = own('one', 4); this.two = own('two', 4);   // its colours; with the first, the kind of flight; with the second, a number of its own
    this.lists = [this.from, this.way, this.look, this.one, this.two];
    g.instanceCount = 0;
    this.u = { now: { value: 0 }, drift: { value: 0 }, px: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...premultiplied, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 src,way,look,one,two; uniform float now,drift,px; varying float side,back,glow,mode; varying vec3 col;
        vec3 fly(float t){ if(one.a>.5){ float u=clamp(1.-t/way.a,0.,1.); return way.xyz*(1.-u*u); }
          float e=(1.-exp(-2.7*t)); return way.xyz*e-vec3(0.,look.y*(t-e/2.7),0.); }
        void main(){ float age=now-src.a; side=position.x; mode=one.a;
          if(age<0.||age>=way.a){ gl_Position=vec4(2.,2.,2.,1.); return; }
          vec3 at=vec3(src.xy,src.z+drift); float k=age/way.a;
          if(one.a>1.5){ // the flash of the break
            vec4 m=viewMatrix*vec4(at,1.); back=position.y*2.-1.; m.xy+=vec2(side,back)*look.z; glow=pow(1.-k,2.)*.75; col=one.rgb; gl_Position=projectionMatrix*m; return; }
          back=position.y; float t=max(0.,age-back*min(look.x,age)), e=.02;
          vec4 a=viewMatrix*vec4(at+fly(t),1.), b=viewMatrix*vec4(at+fly(t+e),1.);
          vec2 d=b.xy/b.z-a.xy/a.z; d=length(d)>1e-6?normalize(d)*-1.:vec2(0.,1.);
          float thin=px*-a.z, w=max(look.z*(one.a>.5?1.:mix(1.,.5,k)*mix(.3,1.,smoothstep(0.,.4,age))),thin*1.7); a.xy+=vec2(-d.y,d.x)*side*w*(1.-.55*back)+d*step(back,.01)*w*.8;
          float hot=.8*exp(-age*9.), end=one.a>.5?1.:smoothstep(1.,.62+.2*two.a,k), spark=mix(1.,step(.45,fract(sin(floor(now*22.)*12.9+two.a*78.2)*43758.5)),look.a*smoothstep(.25,.5,k+look.a*.2));
          glow=end*spark*(one.a>.5?1.:mix(.3,1.,smoothstep(0.,.22,age)))*pow(1.-back,1.5)*min(1.,look.z/thin*.9+.35); col=mix(mix(one.rgb,two.rgb,smoothstep(.34,.6,k)),vec3(1.,.97,.9),max(hot,.0));
          gl_Position=projectionMatrix*a; }`,
      fragmentShader: `varying float side,back,glow,mode; varying vec3 col;
        void main(){ float r=mode>1.5?length(vec2(side,back)):abs(side); if(r>=1.) discard; float l=mode>1.5?exp(-r*r*5.)-.0067:exp(-r*r*3.2)-.04, core=mode>1.5?0.:smoothstep(.42,.0,r)*(1.-back);
          l=max(0.,l)*glow; gl_FragColor=vec4(mix(col,vec3(1.,.98,.93),core*.72)*l*1.55,l*.62); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** The sky is empty at once. */
  clear() { const a = this.from.array; for (let i = 3; i < a.length; i += 4) a[i] = -1e6; this.from.clearUpdateRanges(); this.from.needsUpdate = true; }

  star(at, x, y, z, life, trail, fall, fat, glitter, a, b, mode, delay = 0) {
    const i = this.next++ % this.most;
    this.from.setXYZW(i, at.x, at.y, at.z - this.drift, this.now + delay);
    this.way.setXYZW(i, x, y, z, life); this.look.setXYZW(i, trail, fall, fat, glitter);
    this.one.setXYZW(i, a.r, a.g, a.b, mode); this.two.setXYZW(i, b.r, b.g, b.b, Math.random());
    this.until = Math.max(this.until, this.now + delay + life); this.dirty = true;
  }

  /** A comet climbs from `low` under the place where it will break. */
  rise(at, low, secs, size, color) {
    const foot = { x: at.x + (Math.random() - .5) * low * .16, y: at.y - low, z: at.z };
    this.star(foot, at.x - foot.x, low, 0, secs, .5, 0, size * .022, .3, color, color, 1);
  }

  /** `full`: how many of its stars are lit; a small one near the aircraft needs fewer. */
  burst(at, size, color, kind = 'peony', other = color, gold = color, full = 1) {
    const turn = Math.random() * 6.3, lean = .35 + Math.random() * .5, tint = (c, k) => ({ r: c.r * k, g: c.g * k, b: c.b * k }), white = { r: 1, g: .96, b: .86 };
    this.star(at, 0, 0, 0, .34, 0, 0, size * .95, 0, color, color, 2);
    for (const p of KINDS[kind]) {
      const n = Math.round(p.n * full), first = p.white ? white : p.gold ? gold : p.other ? other : color, last = p.turns ? other : p.gold ? tint(gold, .8) : first;
      for (let i = 0; i < n; i++) {
        let x, y, z;
        if (p.flat) { const a = i / n * 6.2832; x = Math.cos(a); z = Math.sin(a); y = z * (p.flat === 1 ? lean : -lean * 1.2); const q = p.flat === 1 ? .35 : -.5; [x, y] = [x * Math.cos(q) - y * Math.sin(q), x * Math.sin(q) + y * Math.cos(q)]; }
        else { y = 1 - 2 * (i + .5) / n; const r = Math.sqrt(1 - y * y), a = i * 2.39996 + turn; x = Math.cos(a) * r; z = Math.sin(a) * r; y += p.up ?? 0; }
        const k = size * p.reach * (.94 + Math.random() * .1);
        this.star(at, x * k, y * k, z * k, (p.life - (p.late ?? 0)) * (.86 + Math.random() * .24), p.trail, size * p.fall, size * .0115 * p.fat, p.glitter ?? 0, first, last, 0, p.late ?? 0);
      }
    }
  }

  /** wind: how far the air moved towards the tail since the last frame; px: the size of a point on screen, one away */
  tick(dt, wind = 0, px = .001) {
    this.now += dt; this.drift += wind;
    this.mesh.visible = this.now < this.until;
    this.u.now.value = this.now; this.u.drift.value = this.drift; this.u.px.value = px;
    if (this.dirty) { for (const a of this.lists) a.needsUpdate = true; this.mesh.geometry.instanceCount = Math.min(this.next, this.most); this.dirty = false; }
    else if (!this.mesh.visible && this.next) { this.now = this.drift = this.until = this.next = 0; this.from.array.fill(-99); }      // the clock starts again, so it stays exact all evening
  }
}

/** Glowing sparks thrown by engines and rockets. */
export class Sparks {
  constructor(scene, size = 1400) {
    this.size = size;
    this.next = 0;
    this.v = new Float32Array(size * 3); this.age = new Float32Array(size).fill(9); this.life = new Float32Array(size).fill(1); this.big = new Float32Array(size); this.weight = new Float32Array(size);
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(size * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(size * 3), 3);
    this.now = new THREE.BufferAttribute(new Float32Array(size), 1);
    g.setAttribute('position', this.pos); g.setAttribute('tint', this.col); g.setAttribute('now', this.now);
    this.mat = new THREE.ShaderMaterial({
      ...premultiplied, uniforms: { px: { value: 1 } },
      vertexShader: `attribute vec3 tint; attribute float now; uniform float px; varying vec3 col;
        void main(){ col=tint; vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=now*px*projectionMatrix[1][1]/max(1.,-m.z); }`,
      fragmentShader: `varying vec3 col; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); float l=exp(-r*5.)-.0067; if(l<=0.) discard;
        gl_FragColor=vec4(mix(col,vec3(1.,.97,.85),smoothstep(.45,.95,l))*l*1.3,l*.75); }`,
    });
    const m = new THREE.Points(g, this.mat);
    m.frustumCulled = false;
    m.renderOrder = 4;
    scene.add(m);
  }

  emit(x, y, z, vx, vy, vz, life, big, c, weight = 1) {
    const i = this.next++ % this.size;
    this.pos.setXYZ(i, x, y, z); this.col.setXYZ(i, c.r, c.g, c.b);
    this.v.set([vx, vy, vz], i * 3);
    this.age[i] = 0; this.life[i] = life; this.big[i] = big; this.weight[i] = weight;
  }

  tick(dt, height, wind = 0) {
    this.mat.uniforms.px.value = height;
    const p = this.pos.array, v = this.v, drag = Math.exp(-dt * 1.6);
    for (let i = 0; i < this.size; i++) {
      const a = this.age[i] += dt, k = 1 - a / this.life[i];
      this.now.array[i] = k > 0 ? this.big[i] * (.35 + .65 * k) * (.6 + .4 * Math.sin(a * 60 + i)) : 0;
      if (k <= 0) continue;
      const q = i * 3;
      p[q] += v[q] * dt; p[q + 1] += v[q + 1] * dt; p[q + 2] += v[q + 2] * dt + wind;
      v[q] *= drag; v[q + 1] = v[q + 1] * drag - 14 * this.weight[i] * dt; v[q + 2] *= drag;
    }
    this.pos.needsUpdate = this.col.needsUpdate = this.now.needsUpdate = true;
  }
}

/** The burning jet: two crossed pictures playing the eight-frame flame. */
export function flames(load) {
  const mat = new THREE.ShaderMaterial({
    ...premultiplied, side: THREE.DoubleSide, uniforms: { map: { value: raw(load('assets/fx_flame.webp')) }, t: { value: 0 }, on: { value: 0 }, near: { value: new THREE.Color() }, far: { value: new THREE.Color() }, wide: { value: 1 } },
    // two crossed pictures; one seen edge-on would only be a line, so it fades
    vertexShader: `uniform float wide; varying vec2 p; varying float seen; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position.xy*wide,position.z,1.);
      seen=smoothstep(.02,.24,abs(dot(normalize(normalMatrix*normal),normalize(m.xyz)))); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D map; uniform float t,on,wide; uniform vec3 near,far; varying vec2 p; varying float seen;
      // it leaves the nozzle exactly as wide as the nozzle, and only opens out behind the tail
      vec4 cell(float k){ float x=.5+(p.x-.5)*mix(wide/.56,1.,smoothstep(0.,.4,1.-p.y)); vec4 c=texture2D(map,vec2((mod(k,8.)+clamp(x,.02,.98))/8.,p.y)); return vec4(c.rgb*c.a,c.a); }
      void main(){ float k=floor(t); vec4 c=mix(cell(k),cell(k+1.),t-k);
        // the leader burns in its flag's colours: white hot at the nozzle, then one colour, then the other
        float heat=c.g/max(c.a,.01), back=1.-p.y; vec3 flag=mix(near,far,smoothstep(.42,.62,back))*(.7+.5*heat);
        flag=mix(flag,vec3(1.),smoothstep(.7,1.,heat)*smoothstep(.4,.05,back)); c.rgb=mix(c.rgb,flag*min(1.,c.a*1.25),on);
        gl_FragColor=c*vec4(1.1,1.1,1.1,.92)*smoothstep(.02,.22,p.y)*seen; }`,
  });
  // one aircraft's own flame: the picture and its clock are shared, the colours are its own
  const own = (near, far) => { const m = mat.clone(); m.uniforms = { map: mat.uniforms.map, t: mat.uniforms.t, on: { value: 0 }, near: { value: near }, far: { value: far }, wide: { value: 1 } }; return m; };
  const flat = new THREE.PlaneGeometry(2.9, 8.4).rotateX(-Math.PI / 2).translate(0, 0, 11.2);
  return { mat, own, geos: [flat, flat.clone().rotateZ(Math.PI / 2)] };
}

/** Reads a path keyed in Blender: points or turns at a fixed frame rate, with a smooth curve through the keys, so a roll has no steps in it. */
const at4 = [0, 0, 0, 0];
export function follow(path, fps, seconds, out) {
  const last = path.length - 1, f = Math.max(0, Math.min(last - .001, seconds * fps)), i = Math.floor(f), k = f - i, b = path[i], c = path[i + 1], a = path[i - 1], d = path[i + 2];
  for (let n = 0; n < b.length; n++) {
    const p = b[n], q = c[n], o = a ? a[n] : 2 * p - q, r = d ? d[n] : 2 * q - p;
    at4[n] = p + .5 * k * (q - o + k * (2 * o - 5 * p + 4 * q - r + k * (3 * (p - q) + r - o)));
  }
  if (b.length === 4) return out.set(at4[0], at4[1], at4[2], at4[3]).normalize();
  return out.set(at4[0], at4[1], at4[2]);
}

/** A flag drawn in the sky by thousands of small lights that fly in, hold it waving, and scatter again. */
export class Drones {
  constructor(scene, wide = 108, high = 72) {
    Object.assign(this, { wide, high, on: 0 });
    const n = wide * high, g = new THREE.BufferGeometry(), at = new Float32Array(n * 3), seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { at.set([(i % wide + .5) / wide - .5, .5 - (Math.floor(i / wide) + .5) / high, 0], i * 3); seed.set([Math.random(), Math.random(), Math.random()], i * 3); }
    this.col = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 3)); g.setAttribute('tint', this.col);
    this.u = { on: { value: 0 }, t: { value: 0 }, px: { value: 1 }, size: { value: new THREE.Vector2(1, 1) }, cell: { value: 1 } };
    const m = this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 seed, tint; uniform float on,t,px,cell; uniform vec2 size; varying vec4 c;
        void main(){ float k=smoothstep(0.,1.,clamp(on*1.7-seed.x*.7,0.,1.)); vec3 p=vec3(position.xy*size,0.);
          float w=sin(position.x*9.-t*3.2)*(position.x+.5); p.y+=w*size.y*.05; p.z+=w*size.x*.05;
          vec3 far=vec3((seed.xy-.5)*size*vec2(2.6,3.2),(seed.z-.5)*size.x); p=mix(far+vec3(sin(t+seed.x*9.),cos(t*.8+seed.y*9.),0.)*size.x*.05,p,k);
          float shine=.84+.16*sin(t*5.+seed.z*40.)+w*.12; c=vec4(tint*shine+.05,smoothstep(0.,.25,k)*step(.001,on)*step(0.,tint.x));
          vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=cell*px*projectionMatrix[1][1]/max(1.,-m.z)*mix(.6,1.,k); }`,
      fragmentShader: `varying vec4 c; void main(){ float r=length(gl_PointCoord*2.-1.); float a=smoothstep(1.,.55,r); if(a<=.01) discard; gl_FragColor=vec4(c.rgb*(1.12-.3*r),c.a*a); }`,
    }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 1;
    scene.add(m);
  }

  /** Read the flag's picture into the lights; a black stripe still glows, or its lights would be dark specks on the sky. */
  paint(img) {
    this.img = img; this.ready = false;
    img.loading = 'eager';                                       // a lazy picture outside the page is never fetched: the flag before it would stay
    if (!img.complete || !img.naturalWidth) { img.addEventListener('load', () => { if (this.img === img) this.paint(img); }, { once: true }); return; }
    const c = document.createElement('canvas'); c.width = this.wide; c.height = this.high;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length / 4; i++) { if (img.dataset.bare && d[i * 4 + 3] < 90) { this.col.setXYZ(i, -1, -1, -1); continue; }      // letters alone: nothing is lit around them
      const lift = Math.max(0, .2 - Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255); this.col.setXYZ(i, d[i * 4] / 255 + lift, d[i * 4 + 1] / 255 + lift, d[i * 4 + 2] / 255 + lift); }
    this.col.needsUpdate = true;
    this.shape = img.naturalHeight / img.naturalWidth;
    this.ready = true;
  }

  /** want: 1 to gather, 0 to scatter. Without the right picture the sky stays empty. */
  tick(dt, want, height) {
    if (!this.ready) want = 0;
    this.on += Math.max(-dt / 1.1, Math.min(dt / 1.5, want - this.on));
    this.mesh.visible = this.on > .01;
    this.u.on.value = this.on; this.u.t.value += dt; this.u.px.value = height;
  }

  place(at, turn, width) {
    this.mesh.position.copy(at); this.mesh.quaternion.copy(turn);
    this.u.size.value.set(width, width * (this.shape ?? .66));
    this.u.cell.value = width / this.wide * 1.25;
  }
}

const SECS = .85, REACH = 6.5;                                   // from nose to tail
/** Rings an aircraft flies through when it is pushed ahead: each opens small at the nose, grows to the aircraft's own size and ends at the tail. */
export class Rings {
  constructor(scene, most = 32) {
    const band = new THREE.RingGeometry(.62, 1, 56);
    const made = body => {
      const m = new THREE.Mesh(band, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { k: { value: 0 } },
        vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float k; varying vec2 p;
          float h(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          void main(){ float r=length(p),a; vec2 d=p/r; ${body} gl_FragColor=vec4(1.,1.,1.,a); }` }));
      m.frustumCulled = m.visible = false;
      scene.add(m);
      return { m, u: m.material.uniforms, on: false };
    };
    // k runs from 0 at the nose to 1 at the tail; the edge is sharp outside and soft inside
    const air = 'float w=.27; a=smoothstep(1.-w,.95,r)*smoothstep(1.,.95,r)*(.8+.2*n(d*5.+k*3.))*smoothstep(0.,.07,k)*smoothstep(1.,.86,k);';
    this.air = Array.from({ length: most }, () => made(air));
  }

  /** Three rings, one after the other. Returns how long they last. */
  burst(root) {
    for (let i = 0; i < 3; i++) Object.assign(this.air.find(x => !x.on) ?? this.air[0], { on: true, root, t: -i * .2 });
    return SECS + .6;
  }

  tick(dt, seen) {
    for (const w of this.air) {
      if (!w.on) continue;
      const k = (w.t += dt) / SECS, { position, quaternion, scale } = w.root;
      w.on = k < 1 && w.root.visible && seen;
      w.m.visible = w.on && k > 0;
      if (!w.m.visible) continue;
      w.u.k.value = k;
      // threaded on the aircraft, whichever way it points: 8.6 ahead of its middle to 8 behind
      const g = Math.min(1, k / .6), open = g * g * (3 - 2 * g);
      w.m.scale.setScalar((.5 + (REACH - .5) * open) * scale.x);
      w.m.quaternion.copy(quaternion);
      w.m.position.set(0, .1, -8.6 + 16.6 * k).multiplyScalar(scale.x).applyQuaternion(quaternion).add(position);
    }
  }
}

/**
 * The armament: four missiles under the wings, fired in pairs. Each drops from the wing, lights its motor and
 * races ahead, the two winding round each other, until they are lost in the distance; never at another aircraft.
 * `loads[n]` is what an aircraft carries with n pairs left; they share their corners and only draw fewer triangles.
 */
export class Arms {
  /** `trails`: where their smoke is laid. `tell(at, 'drop' | 'light')`: one has left the wing, or lit its motor. */
  constructor(scene, model, sparks, trails, tell) {
    Object.assign(this, { sparks, trails, tell, stations: model.stations });
    const geo = (parts, count) => {
      const g = new THREE.BufferGeometry(), out = { position: [], normal: [], color: [], finish: [] }, index = [];
      for (const [m, x, y, z] of parts) {
        const base = out.position.length / 3;
        for (let i = 0; i < m.position.length; i += 3) out.position.push(m.position[i] + x, m.position[i + 1] + y, m.position[i + 2] + z);
        for (const k of ['normal', 'color', 'finish']) for (const v of m[k]) out[k].push(v);
        for (const i of m.index) index.push(i + base);
      }
      for (const k in out) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], 3));
      g.setIndex(index);
      return g;
    };
    const { stores, fixed, stations } = model;
    const full = geo([[fixed, 0, 0, 0], ...stations.slice().reverse().flatMap(([what, x, y, ahead]) => [[stores[what], x, y, -ahead], [stores[what], -x, y, -ahead]])]);        // the pair fired first is drawn last
    // one material for everything that is not paint: each corner knows how metallic it is, how rough, and whether it shines by itself
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
    this.mat.onBeforeCompile = s => {
      s.vertexShader = 'attribute vec3 finish; varying vec3 vFinish;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish=finish;');
      s.fragmentShader = 'varying vec3 vFinish;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=vFinish.x; roughnessFactor=vFinish.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor*vFinish.z*1.6;');
    };
    this.full = stations.length;                           // how many pairs a loaded aircraft has
    this.loads = [...Array(this.full + 1).keys()].map(n => {
      const g = new THREE.BufferGeometry();
      for (const k in full.attributes) g.setAttribute(k, full.attributes[k]);
      g.setIndex(full.index);
      g.setDrawRange(0, fixed.index.length + 2 * stations.slice(this.full - n).reduce((sum, [what]) => sum + stores[what].index.length, 0));
      return g;
    });
    this.kinds = Object.fromEntries(Object.entries(stores).map(([what, m]) => [what, { geo: geo([[m, 0, 0, 0]]), long: model.long[what] }]));
    const plume = (r, long, color, opacity) => new THREE.Mesh(new THREE.ConeGeometry(r, long, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, long / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    const core = plume(.2, 3.6, '#fff6dc', 1), glow = plume(.5, 8, '#ff8a2a', .5);
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128;
    const fade = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, '#fff'], [.12, 'rgba(255,236,190,.95)'], [.3, 'rgba(255,160,60,.42)'], [.62, 'rgba(255,110,30,.1)'], [1, 'rgba(255,90,20,0)']].forEach(([at, col]) => fade.addColorStop(at, col));
    x.fillStyle = fade; x.fillRect(0, 0, 128, 128);
    const halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.shots = Array.from({ length: 8 }, () => {
      const m = new THREE.Mesh(this.kinds.amraam.geo, this.mat), fire = new THREE.Group(), shine = new THREE.Sprite(halo.clone());
      shine.position.z = .4; shine.renderOrder = 4;
      fire.add(core.clone(), glow.clone(), shine);
      m.add(fire);
      m.castShadow = true; m.visible = false;
      scene.add(m);
      return { m, fire, shine, on: false, at: new THREE.Vector3(), was: new THREE.Vector3() };
    });
    this.flare = new THREE.Color('#ffb04a'); this.white = { r: .97, g: .96, b: .94 };
  }

  /** Fires the next pair of an aircraft that has `pairs` left, one side just after the other. */
  fire(root, pairs) {
    const [what, x, y, ahead] = this.stations[this.full - pairs], { geo, long } = this.kinds[what], big = root.scale.x, first = Math.random() < .5 ? 1 : -1, turn = Math.random() < .5 ? 1 : -1;
    [first, -first].forEach((side, k) => {
      const s = this.shots.find(w => !w.on);
      if (!s) return;
      s.m.position.set(x * side, y, -ahead).multiplyScalar(big).applyQuaternion(root.quaternion).add(root.position);
      s.m.quaternion.copy(root.quaternion); s.m.scale.setScalar(big);
      Object.assign(s, { on: true, side, turn, t: 0, wait: .3 + .24 * k, x0: s.m.position.x, y0: s.m.position.y, mid: root.position.x, far: 0, vz: 0, roll: 0, burning: false, band: null });      // the second hangs under the wing a moment longer
      s.m.geometry = geo; s.fire.position.z = long; s.long = long;
      s.m.visible = true; s.fire.visible = false;
      this.tell(s.m.position, 'drop');
    });
  }

  tick(dt) {
    for (const s of this.shots) {
      if (!s.on) continue;
      const p = s.m.position, big = s.m.scale.x, ease = k => (k = Math.max(0, Math.min(1, k))) * k * (3 - 2 * k);
      s.t += dt; s.was.copy(p);
      const fall = 1.5 * big * ease(s.t / .34);                             // it falls clear of the wing, nose a touch down
      if (s.t < s.wait) { p.y = s.y0 - fall; p.z += 2.2 * dt; s.m.rotation.set(-.06 * ease(s.t / .3), 0, 0); continue; }
      const burn = s.t - s.wait;
      if (!s.burning) {
        s.burning = s.fire.visible = true;
        s.band = this.trails.open(this.white, 1.5, .5 * big, 4 * big, .62);
        this.tell(p, 'light');
        for (let i = 0; i < 16; i++) this.sparks.emit(p.x, p.y, p.z + s.long * big, (Math.random() - .5) * 16, (Math.random() - .5) * 16, 18 + Math.random() * 40, .25 + Math.random() * .3, 2.2 * big, this.flare, 0);
      }
      s.vz += (70 + 170 * Math.min(1, burn * 1.5)) * dt;                    // the motor takes hold, then it is gone
      s.far += s.vz * dt;
      // out ahead the two draw in towards each other and wind round one line, climbing a little
      const wind = ease(burn / .9), r = 2.1 * big * ease(burn / .7), a = s.turn * burn * 4.6 + (s.side > 0 ? 0 : Math.PI);
      p.z -= s.vz * dt;
      p.x = s.x0 + (s.mid - s.x0) * wind + Math.cos(a) * r * wind;
      p.y = s.y0 - fall + (2.2 * burn + 1.6 * burn * burn) * big * ease(burn / .5) + Math.sin(a) * r * wind;
      s.at.copy(p).sub(s.was);
      if (s.at.lengthSq() > 1e-6) { s.m.lookAt(s.at.multiplyScalar(-1).add(p)); s.roll += dt * 3.2 * s.side; s.m.rotateZ(s.roll); }       // nose along its path (the model's nose is at -z)
      const flick = .85 + .3 * Math.random(), on = Math.min(1, burn * 8);
      s.fire.scale.set(1, 1, on * flick);
      s.shine.scale.setScalar((4.2 + 5 * Math.exp(-burn * 9)) * flick * on);   // it flares as it lights
      if (s.band && !s.band.closed) this.trails.feed(s.band, s.at.set(0, 0, (s.long + .2) * big).applyQuaternion(s.m.quaternion).add(p));
      this.sparks.emit(p.x, p.y, p.z + (s.long + .3) * big, 0, 0, -s.vz, .07, 5 * big, this.flare, 0);
      if (p.z < -460 || burn > 3) s.on = s.m.visible = false;
    }
  }
}

/**
 * Smoke laid as ribbons: each is one unbroken band from the nozzle back. It leaves thin and clear, opens out and
 * softens as it ages, and hangs in the air while the flight goes on. `open` starts one, `feed` moves its head every frame;
 * one that is not fed is finished and fades where it lies.
 */
const LEAN = .3;
export class Trails {
  constructor(scene, most = 56, points = 64) {
    Object.assign(this, { most, points, live: [], now: 0, dt: 1 / 60 });
    const n = most * points * 2, g = new THREE.BufferGeometry(), at = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = at('position', 3); this.how = at('how', 4); this.ink = at('ink', 4);
    const index = new Uint16Array(most * (points - 1) * 6);
    for (let t = 0, o = 0; t < most; t++) for (let i = 0; i < points - 1; i++) { const a = (t * points + i) * 2; index.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], o); o += 6; }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    this.mat = new THREE.ShaderMaterial({
      ...premultiplied, side: THREE.DoubleSide,
      // how: across (-1..1), age (0..1), its place along the path, how much of it is there. ink.a: how far that edge faces the sky
      vertexShader: `attribute vec4 how,ink; varying vec4 h,c; void main(){ vec4 m=viewMatrix*vec4(position,1.); h=how; h.w*=smoothstep(5.,26.,-m.z); c=ink; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec4 h,c;
        float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
        float soft(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
        void main(){ float u=h.x,k=h.y, n=soft(vec2(h.z*.13,u*1.3+7.))*.62+soft(vec2(h.z*.37+3.,u*2.7))*.38;
          float a=smoothstep(1.,.28,abs(u)+(n-.5)*(.1+.95*k))*h.w;                 // a clean edge where it is new, billows where it is old
          vec3 col=c.rgb*(.76+.2*(1.-u*u)+.2*(n-.5)*(.4+k)+.13*u*c.a)+.04;
          a=min(.88,a); gl_FragColor=vec4(col*a,a); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
    scene.add(this.mesh);
    this.at = new Float32Array(points * 3);
  }

  /** Nothing of the last scene is left in the air. */
  clear() { for (const t of this.live) t.closed = true; this.live.length = 0; this.mesh.visible = false; }

  /** On a band: `wind`, a speed, has the air draw it back from its aircraft in a smooth line, `reach` is where it has thinned out to nothing.
   * `life` seconds in the air, `wide` its half width when new, `soft` how far behind the nozzle it is fully there, `slip` how much of the wind carries it. Null when all are in use. */
  open(ink, life, wide, soft = 8, slip = 1) {
    if (this.live.length >= this.most) return null;
    const t = { ink, life, wide, soft, slip, pts: [], spare: [], total: 0, speed: 60, fed: true, closed: false };
    this.live.push(t);
    return t;
  }

  /** The head is now at `at`. */
  feed(t, at) {
    const p = t.pts, n = p.length, put = q => { q.x = at.x; q.y = at.y; q.z = at.z; q.born = this.now; q.life = t.life; return q; };
    t.fed = true;
    if (!n) { p.push(put({ s: 0 }), put({ s: 0 })); return; }
    const head = p[n - 1], last = p[n - 2], d = Math.hypot(at.x - head.x, at.y - head.y, at.z - head.z), far = Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z);
    t.speed += (d / this.dt - t.speed) * .15;
    put(head).s = t.total = last.s + far;
    if (far > Math.max(.5, t.speed * t.life / (this.points - 8))) p.push(Object.assign(t.spare.pop() ?? {}, head));       // this one stays where it is; the head goes on
  }

  tick(dt, moved, camera, fall = 0) {
    this.now += dt; this.dt = Math.max(dt, 1e-3);
    const P = this.points, A = this.at, pos = this.pos.array, how = this.how.array, ink = this.ink.array, eye = camera.position;
    let slot = 0;
    for (let w = this.live.length - 1; w >= 0; w--) {
      const t = this.live[w], p = t.pts;
      if (!t.fed) t.closed = true;
      t.fed = false;
      for (const q of p) if (q.born < this.now - dt) { q.z += moved * t.slip; q.y += .7 * dt - fall; }       // what has only just left is still at the nozzle
      while (p.length > 2 && (this.now - p[1].born > p[1].life || p.length > P)) t.spare.push(p.shift());
      if (p.length < 2 || t.closed && this.now - p[p.length - 1].born > p[p.length - 1].life) { this.live.splice(w, 1); t.closed = true; }
    }
    for (const t of this.live) {
      const p = t.pts, n = p.length, full = n >= P - 1, base = slot++ * P * 2;
      for (let i = 0; i < n; i++) {
        const q = p[i];
        A[i * 3] = q.x; A[i * 3 + 1] = q.y; A[i * 3 + 2] = q.z;
        if (t.wind) { const h = p[n - 1]; A[i * 3] += (h.x - q.x) * LEAN; A[i * 3 + 1] += (h.y - q.y) * LEAN; A[i * 3 + 2] += (h.z + (h.born - q.born) * t.wind - q.z) * LEAN; }      // it bends with the aircraft, and the wind smooths the bend
      }
      let nx = 0, ny = 1, nz = 0;
      for (let i = 0; i < P; i++) {
        const j = Math.min(i, n - 1), a = Math.max(0, j - 1) * 3, b = Math.min(n - 1, j + 1) * 3, c = j * 3, q = p[j];
        const tx = A[b] - A[a], ty = A[b + 1] - A[a + 1], tz = A[b + 2] - A[a + 2], vx = eye.x - A[c], vy = eye.y - A[c + 1], vz = eye.z - A[c + 2];
        let x = ty * vz - tz * vy, y = tz * vx - tx * vz, z = tx * vy - ty * vx; const l = Math.hypot(x, y, z);
        if (l > 1e-4) { x /= l; y /= l; z /= l; if (x * nx + y * ny + z * nz < 0 && i) { x = -x; y = -y; z = -z; } nx = x; ny = y; nz = z; }
        const k = Math.min(1, (this.now - q.born) / q.life), back = t.total - q.s, wide = t.wide * (t.wind ? .5 + .45 * k : t.wind === 0 ? .5 + .6 * k : .42 + 1.55 * Math.sqrt(k));
        const come = Math.min(1, back / t.soft), there = come * come * (3 - 2 * come) * (1 - k) ** (t.wind ? .8 : 1.3) * (full ? Math.min(1, j / 4) : 1) * Math.min(1, q.s / (t.soft * 7)) ** 2 * (i < n ? 1 : 0) * (t.reach < 1e6 ? 1 - Math.min(1, Math.max(0, back / t.reach - .55) / .45) : 1);      // and where it was begun it is thin air too, never a cut edge
        for (let e = 0; e < 2; e++) {
          const o = base + i * 2 + e, u = e ? 1 : -1;
          pos[o * 3] = A[c] + nx * wide * u; pos[o * 3 + 1] = A[c + 1] + ny * wide * u; pos[o * 3 + 2] = A[c + 2] + nz * wide * u;
          how[o * 4] = u; how[o * 4 + 1] = k; how[o * 4 + 2] = q.s; how[o * 4 + 3] = there;
          ink[o * 4] = t.ink.r; ink[o * 4 + 1] = t.ink.g; ink[o * 4 + 2] = t.ink.b; ink[o * 4 + 3] = ny;
        }
      }
    }
    this.mesh.visible = slot > 0;
    this.mesh.geometry.setDrawRange(0, slot * (P - 1) * 6);
    if (slot) for (const a of [this.pos, this.how, this.ink]) { a.clearUpdateRanges(); a.addUpdateRange(0, slot * P * 2 * a.itemSize); a.needsUpdate = true; }      // only what is in use goes to the card
  }
}
