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

/** Bursts: a pool of camera-facing pictures, each playing one of the two 25-frame sheets. */
export class Fireworks {
  constructor(scene, load, size = 44) {
    this.size = size;
    this.next = 0;
    this.shells = Array.from({ length: size }, () => ({ age: 9, life: 1 }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
    this.play = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);      // frame, sheet, turn
    g.setAttribute('at', this.at); g.setAttribute('tint', this.tint); g.setAttribute('play', this.play);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...premultiplied,
      uniforms: { a: { value: raw(load('assets/fx_burst.webp')) }, b: { value: raw(load('assets/fx_willow.webp')) } },
      vertexShader: `attribute vec4 at; attribute vec3 tint, play; varying vec2 p; varying vec3 col; varying vec2 fr;
        void main(){ p=position.xy*.5+.5; col=tint; fr=play.xy; vec4 m=viewMatrix*vec4(at.xyz,1.); float c=cos(play.z),s=sin(play.z);
          m.xy+=mat2(c,s,-s,c)*position.xy*at.w; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D a,b; varying vec2 p; varying vec3 col; varying vec2 fr;
        float cell(float k){ k=clamp(k,0.,24.); vec2 uv=(vec2(mod(k,5.),4.-floor(k/5.))+p)/5.; return fr.y<.5?texture2D(a,uv).r:texture2D(b,uv).r; }
        void main(){ float k=floor(fr.x), l=mix(cell(k),cell(k+1.),fr.x-k); l*=smoothstep(25.,21.,fr.x);
          vec3 c=mix(col,vec3(1.,.98,.92),smoothstep(.8,1.15,l)*.6); gl_FragColor=vec4(c*l*1.2,l*.7); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  burst(at, size, color, kind = 0, life = 1.7) {
    const i = this.next++ % this.size;
    this.shells[i] = { age: 0, life };
    this.at.setXYZW(i, at.x, at.y, at.z, size);
    this.tint.setXYZ(i, color.r, color.g, color.b);
    this.play.setXYZ(i, 0, kind, (Math.random() - .5) * .5);
    this.at.needsUpdate = this.tint.needsUpdate = true;
  }

  /** wind: how far the air moved towards the tail since the last frame */
  tick(dt, wind = 0) {
    this.shells.forEach((s, i) => { s.age += dt; this.at.setZ(i, this.at.getZ(i) + wind); const f = s.age / s.life * 25; this.play.setX(i, Math.min(f, 25)); if (f >= 25) this.at.setW(i, 0); });
    this.play.needsUpdate = this.at.needsUpdate = true;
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

/** Reads a path keyed in Blender: points or turns at a fixed frame rate. */
export function follow(path, fps, seconds, out) {
  const f = Math.max(0, Math.min(path.length - 1.001, seconds * fps)), i = Math.floor(f), k = f - i, a = path[i], b = path[i + 1];
  const v = a.map((x, n) => x + (b[n] - x) * k);
  out.set(...v);
  return a.length === 4 ? out.normalize() : out;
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
          float shine=.84+.16*sin(t*5.+seed.z*40.)+w*.12; c=vec4(tint*shine+.05,smoothstep(0.,.25,k)*step(.001,on));
          vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=cell*px*projectionMatrix[1][1]/max(1.,-m.z)*mix(.6,1.,k); }`,
      fragmentShader: `varying vec4 c; void main(){ float r=length(gl_PointCoord*2.-1.); float a=smoothstep(1.,.55,r); if(a<=.01) discard; gl_FragColor=vec4(c.rgb*(1.12-.3*r),c.a*a); }`,
    }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 1;
    scene.add(m);
  }

  /** Read the flag's picture into the lights. */
  paint(img) {
    this.img = img;
    if (!img.complete || !img.naturalWidth) { img.addEventListener('load', () => { if (this.img === img) this.paint(img); }, { once: true }); return; }
    const c = document.createElement('canvas'); c.width = this.wide; c.height = this.high;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length / 4; i++) this.col.setXYZ(i, d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255);
    this.col.needsUpdate = true;
    this.shape = img.naturalHeight / img.naturalWidth;
  }

  /** want: 1 to gather, 0 to scatter. */
  tick(dt, want, height) {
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

// Outlines a shell can open into, as points about the middle (x right, y up).
const TAU = Math.PI * 2, around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i / n));
export const SHAPES = {
  heart: around(110, a => [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15 + .1]),
  star: around(110, (a, k) => { const e = k * 10, i = Math.floor(e), p = n => { const r = n % 2 ? .42 : 1, b = Math.PI / 2 + n * Math.PI / 5; return [Math.cos(b) * r, Math.sin(b) * r]; }, [x, y] = p(i), [u, v] = p(i + 1); return [x + (u - x) * (e - i), y + (v - y) * (e - i)]; }),
  ring: around(90, a => [Math.cos(a), Math.sin(a)]),
  double: [...around(80, a => [Math.cos(a), Math.sin(a) * .36]), ...around(80, a => [Math.cos(a) * .36, Math.sin(a)])],
};
/** A shell of sparks that opens into one of those outlines, facing the camera. */
export function shape(sparks, name, at, radius, colors, camera) {
  const e = camera.matrixWorld.elements, k = 1.75;       // drag stops a spark after speed / 1.6
  SHAPES[name].forEach(([x, y], i) => {
    for (const s of [1, .93]) {
      const u = x * radius * s * k, w = y * radius * s * k;
      sparks.emit(at.x, at.y, at.z, e[0] * u + e[4] * w, e[1] * u + e[5] * w + 6, e[2] * u + e[6] * w, 1.7 + Math.random() * .5, radius * .17, colors[i % colors.length]);
    }
  });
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
 * The armament: six missiles under the wings, fired in pairs. Each drops from the wing, lights its motor and
 * races straight ahead until it is lost in the distance; never at another aircraft.
 * `loads[n]` is what an aircraft carries with n pairs left; the three share their corners and only draw fewer triangles.
 */
export class Arms {
  constructor(scene, model, sparks, lit) {
    Object.assign(this, { sparks, lit, stations: model.stations, smoke: new Smoke(scene) });
    const geo = (parts, count) => {
      const g = new THREE.BufferGeometry(), out = { position: [], normal: [], color: [] }, index = [];
      for (const [m, x, y, z] of parts) {
        const base = out.position.length / 3;
        for (let i = 0; i < m.position.length; i += 3) out.position.push(m.position[i] + x, m.position[i + 1] + y, m.position[i + 2] + z);
        for (const k of ['normal', 'color']) for (const v of m[k]) out[k].push(v);
        for (const i of m.index) index.push(i + base);
      }
      for (const k in out) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], 3));
      g.setIndex(index);
      return g;
    };
    const { missile, pylon, stations } = model, both = m => stations.flatMap(([x, y, ahead]) => [[m, x, y, -ahead], [m, -x, y, -ahead]]);
    const full = geo([...both(pylon).slice(2), ...both(missile).reverse()]);        // the pair fired first is drawn last
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .1, side: THREE.DoubleSide });
    this.loads = [0, 1, 2, 3].map(n => {
      const g = new THREE.BufferGeometry();
      for (const k in full.attributes) g.setAttribute(k, full.attributes[k]);
      g.setIndex(full.index);
      g.setDrawRange(0, 4 * pylon.index.length + 2 * n * missile.index.length);
      return g;
    });
    const one = geo([[missile, 0, 0, 0]]), plume = (r, long, color, opacity) => new THREE.Mesh(new THREE.ConeGeometry(r, long, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 4.6 + long / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    const core = plume(.2, 3, '#fff3d0', 1), glow = plume(.42, 6, '#ff8a2a', .55);
    this.shots = Array.from({ length: 8 }, () => {
      const m = new THREE.Mesh(one, this.mat), fire = new THREE.Group();
      fire.add(core.clone(), glow.clone());
      m.add(fire);
      m.castShadow = true; m.visible = false;
      scene.add(m);
      return { m, fire, on: false };
    });
    this.flare = new THREE.Color('#ffb04a');
  }

  /** Fires the next pair of an aircraft that has `pairs` left, one side just after the other. */
  fire(root, pairs) {
    const [x, y, ahead] = this.stations[3 - pairs], big = root.scale.x, first = Math.random() < .5 ? 1 : -1;
    [first, -first].forEach((side, k) => {
      const s = this.shots.find(w => !w.on);
      if (!s) return;
      s.m.position.set(x * side, y, -ahead).multiplyScalar(big).applyQuaternion(root.quaternion).add(root.position);
      s.m.quaternion.copy(root.quaternion); s.m.scale.setScalar(big);
      Object.assign(s, { on: true, side, t: 0, wait: .26 + .3 * k, vx: side * 1.4, vy: -4.5, vz: 1.5, roll: 0, burning: false });      // pushed off the rail; the second hangs under the wing a moment longer
      s.m.visible = true; s.fire.visible = false;
    });
  }

  tick(dt, wind) {
    this.smoke.tick(dt, wind);
    for (const s of this.shots) {
      if (!s.on) continue;
      const p = s.m.position, big = s.m.scale.x;
      s.t += dt;
      if (s.t < s.wait) {                                                   // it falls clear, nose a touch down
        const k = Math.min(1, s.t / .26);
        s.vy = -4.5 * k * (1 - .75 * Math.max(0, s.t - .26) / .3);
        p.x += s.vx * dt; p.y += s.vy * dt; p.z += s.vz * dt * k;
        s.m.rotation.set(-.05 * k, 0, 0);
        continue;
      }
      const burn = s.t - s.wait, from = p.z;
      if (!s.burning) { s.burning = s.fire.visible = true; s.vz = 0; this.lit(p); for (let i = 0; i < 10; i++) this.smoke.puff(p.x, p.y, p.z + (5 + i * .7) * big, (Math.random() - .5) * 5, (Math.random() - .5) * 4, 10 + i * 2.5, .8, 1.3); }
      s.vz += (60 + 130 * Math.min(1, burn * 1.6)) * dt;                    // the motor takes hold, then it is gone
      p.z -= s.vz * dt;
      p.x += s.vx * dt; s.vx *= Math.exp(-dt * 1.2);
      p.y += (Math.min(1, burn * 2) * 7 - 1.2) * dt;
      s.roll += dt * 2.4 * s.side;
      s.m.rotation.set(.05 * Math.min(1, burn * 3) + .012 * Math.sin(burn * 26) * Math.exp(-burn * 3), -s.vx * .012, s.roll);
      s.fire.scale.set(1, 1, Math.min(1, burn * 7) * (.85 + .3 * Math.random()));
      const tail = 4.9 * big, steps = Math.min(16, Math.max(1, Math.ceil((from - p.z) / 1.3)));
      for (let i = 0; i < steps; i++) this.smoke.puff(p.x, p.y, p.z + (from - p.z) * (i + Math.random()) / steps + tail, (Math.random() - .5) * 1.1, (Math.random() - .5) * 1.1, 5, 1.7, 1.25);
      this.sparks.emit(p.x, p.y, p.z + tail, 0, 0, -s.vz, .07, 5 * big, this.flare, 0);
      if (p.z < -420 || burn > 3) s.on = s.m.visible = false;
    }
  }
}

/** White rocket smoke: puffs that open out and thin away while the air carries them back past the aircraft. */
class Smoke {
  constructor(scene, size = 700) {
    this.size = size; this.next = this.now = this.carried = 0; this.px = 1;
    const g = new THREE.BufferGeometry(), at = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(size * n).fill(n === 4 ? -99 : 0), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = at('position', 3); this.vel = at('vel', 3); this.how = at('how', 4);
    this.mat = new THREE.ShaderMaterial({
      ...premultiplied, uniforms: { now: { value: 0 }, carried: { value: 0 }, px: { value: 1 } },
      // how: when it was born, how long it lasts, how large it gets, where the air was then
      vertexShader: `attribute vec3 vel; attribute vec4 how; uniform float now,carried,px; varying float k,seed,clear;
        void main(){ float a=now-how.x; k=a/how.y; seed=fract(how.x*37.+position.x*3.1); if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; }
          vec3 p=position+vel*(1.-exp(-a*2.2))/2.2; p.z+=carried-how.w; p.y+=a*.8;
          vec4 m=viewMatrix*vec4(p,1.); clear=smoothstep(6.,34.,-m.z); gl_Position=projectionMatrix*m; gl_PointSize=how.z*(.55+3.*sqrt(k))*px*projectionMatrix[1][1]/max(1.,-m.z); }`,
      fragmentShader: `varying float k,seed,clear; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>=1.) discard;
          float n=.5+.5*sin(q.x*5.+seed*40.)*sin(q.y*6.-seed*23.); float a=smoothstep(1.,.15,r+.25*n*(1.-r))*(1.-k)*(1.-k)*.62*clear*smoothstep(0.,.02,k);
          vec3 c=mix(vec3(.74,.7,.69),vec3(1.,.985,.95),clamp(.62-q.y*.4+q.x*-.2,0.,1.)); c=mix(vec3(1.,.72,.38),c,smoothstep(0.,.09,k));
          gl_FragColor=vec4(c*a,a); }`,
    });
    const m = new THREE.Points(g, this.mat);
    m.frustumCulled = false; m.renderOrder = 3;
    scene.add(m);
    this.mesh = m;
  }

  puff(x, y, z, vx, vy, vz, life, big) {
    const i = this.next++ % this.size;
    this.pos.setXYZ(i, x, y, z); this.vel.setXYZ(i, vx, vy, vz); this.how.setXYZW(i, this.now, life * (.75 + Math.random() * .5), big * (.8 + Math.random() * .4), this.carried);
    this.last = this.now; this.dirty = true;
  }

  tick(dt, wind) {
    const u = this.mat.uniforms;
    this.now += dt; this.carried += wind * dt;
    this.mesh.visible = this.now - (this.last ?? -99) < 2.5;
    if (!this.mesh.visible && this.now) { this.now = this.carried = 0; this.last = -99; this.how.array.fill(-99); this.dirty = true; }      // the clock starts again, so it stays exact all evening
    u.now.value = this.now; u.carried.value = this.carried; u.px.value = this.px;
    if (this.dirty) { this.pos.needsUpdate = this.vel.needsUpdate = this.how.needsUpdate = true; this.dirty = false; }
  }
}
