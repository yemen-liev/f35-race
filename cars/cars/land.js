// The place, as it is seen from beside a car: the road close by, its edges, what stands along it and the horizon.
// From above, in the race, it is the course as it always was; what is added here shows itself only as the camera comes down to the road.
import * as THREE from '../assets/three.module.min.js';

const LONG = 600, AHEAD = 700;                       // the desert repeats every 600 units of the way (as do lanes 60, palms 120 and tiles 100), and ends 700 away in the haze
const chances = k => () => (k = k * 16807 % 2147483647) / 2147483647, mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => (x = Math.max(0, Math.min(1, (x - a) / (b - a)))) * x * (3 - 2 * x);

/* ---------- the lie of the land: low drifts and dunes beside the road, the same again after LONG ---------- */
const lattice = (() => { const c = chances(5), a = Float32Array.from({ length: 4096 }, c); return (x, z, cell) => { const n = LONG / cell, u = x / cell + 500, v = ((z / cell) % n + n) % n, i = Math.floor(u), j = Math.floor(v), at = (i, j) => a[(i * 57 + (j % n) * 131 + cell * 17) & 4095], f = u - i, g = v - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  return mix(mix(at(i, j), at(i + 1, j), s), mix(at(i, j + 1), at(i + 1, j + 1), s), t); }; })();
const EDGE = 50;                                     // the asphalt's outer edge
export function height(x, z) {
  const d = Math.abs(x) - EDGE - 1.5; if (d <= 0) return 0; x += x < 0 ? 777 : 0;
  const crest = 1 - Math.abs(lattice(x + 14 * lattice(x, z, 60), z, 100) * 2 - 1), roll = lattice(x, z, 60), bump = lattice(x, z, 25), bank = lattice(x, z, 20);
  return .9 * bank * soft(0, 3, d) * (1 - soft(5, 15, d)) + soft(6, 60, d) * (1.5 * roll + .7 * bump - .6) + soft(50, 260, d) * (10.5 * crest * crest + 4 * roll - 2) + soft(240, 600, d) * 6 * crest;
}

/* ---------- what is far away: the picture of the mountains (make/range_see.py) holds sunlight, skylight and haze apart, and is lit here ---------- */
const FAR = `uniform sampler2D sky,range; uniform float dim,low; uniform vec2 dusk; uniform vec3 sunlit,shaded;
  vec3 hazy(vec3 d){ return textureLod(sky,vec2(atan(d.x,-d.z)*.15915494+.5,.546),4.).rgb*dim; }       // the sky's own colour, low over the ground that way
  vec3 lit(vec4 q,vec3 d,float up){ return mix(hazy(d),q.r*q.r*sunlit*mix(vec3(1.28,.80,.46),vec3(1.,.70,.49),smoothstep(-.1,1.2,up))+q.g*q.g*shaded*mix(vec3(1.2,.80,.52),vec3(.82,.70,.62),smoothstep(-.1,1.2,up)),q.b); }
  vec3 plain(vec3 d){ float a=degrees(atan(d.x,-d.z)); a+=a<-185.?360.:a>175.?-360.:0.; float f=step(55.,a), k=(a+185.)/60., row=mix(floor(k),4.,f); return lit(textureLod(range,vec2((4.+mix(fract(k),(a-55.)/120.,f)*2040.)/2048.,1.-(row*408.+386.)/2048.),4.),d,-1.); }\n`;
const DUSK = 'outgoingLight-=(reflectedLight.directDiffuse+reflectedLight.directSpecular)*(1.-dusk.x)+(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular)*(1.-dusk.y);';       // the land loses the sun and then the sky; the cars, whose light this is too, keep it

/** Lets a material end in the haze and not in the one colour of the fog: `most` of it, between two distances. */
function distant(mat, U, key, near, end, most = 1, vertex = '') {
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    was?.call(mat, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vFar;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 there=vec4(transformed,1.);
#ifdef USE_INSTANCING
  there=instanceMatrix*there;
#endif
  there=modelMatrix*there; ${vertex} vFar=there.xyz;\n#include <project_vertex>`);
    s.fragmentShader = 'varying vec3 vFar;\n' + FAR + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 d=vFar-cameraPosition; float l=length(d); ${DUSK} float k=${most.toFixed(2)}*low*smoothstep(${near.toFixed(1)},${end.toFixed(1)},l); if(k>0.) outgoingLight=mix(outgoingLight,plain(d/l),k); }\n#include <opaque_fragment>`).replace('#include <fog_fragment>', '');
  };
  mat.customProgramCacheKey = () => key; return mat;
}

/** The whole way round, 240 degrees of it sharp: a ring that goes with the camera. */
function horizon(U) {
  const at = [], uv = [], ix = [], ups = [-14, -1.45, 0, 4, 8, 12.35];
  for (let r = 0; r < 5; r++) {
    const from = r < 4 ? -185 + 60 * r : 55, wide = r < 4 ? 60 : 120, n = r < 4 ? 20 : 30, first = at.length / 3;
    for (let i = 0; i <= n; i++) for (const up of ups) { const a = (from + wide * i / n) * Math.PI / 180; at.push(Math.sin(a) * 800, Math.tan(up * Math.PI / 180) * 800, -Math.cos(a) * 800); uv.push((4 + 2040 * i / n) / 2048, 1 - (r * 408 + (12.4 - Math.max(up, -1.45)) / 14 * 408) / 2048); }
    for (let i = 0; i < n; i++) for (let k = 0; k < ups.length - 1; k++) { const p = first + i * ups.length + k, q = p + ups.length; ix.push(p, q, q + 1, p, q + 1, p + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vWay; void main(){ vUv=uv; vWay=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vWay; ${FAR} void main(){ vec4 q=texture2D(range,vUv); vec3 d=normalize(vWay); gl_FragColor=vec4(lit(q,d,degrees(asin(d.y))),q.a);\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}

/** The ground in one piece: the road as it was, with paint instead of boxes for its lanes, and the desert to both sides. */
function country(U, sandMap, LANE, EDGELINE) {
  const xs = [-1, 1].flatMap(s => [0, EDGE, 53, 56, 60, 65, 71, 78, 86, 96, 108, 122, 138, 156, 178, 204, 234, 270, 312, 362, 420, 490, 580, 700].map(x => x * s)).filter((x, i) => i !== 24).sort((a, b) => a - b), step = 10, rows = (2 * AHEAD + LONG) / step, at = [], n = [], ix = [];
  for (let r = 0; r <= rows; r++) for (const x of xs) { const z = -AHEAD - LONG + r * step, e = 2; at.push(x, height(x, z), z); const a = (height(x - e, z) - height(x + e, z)) / 2 / e, b = (height(x, z - e) - height(x, z + e)) / 2 / e, l = Math.hypot(a, 1, b), flat = Math.abs(x) <= EDGE; n.push(...(flat ? [0, 1, 0] : [a / l, 1 / l, b / l])); }
  for (let r = 0; r < rows; r++) for (let i = 0; i < xs.length - 1; i++) { const p = r * xs.length + i, q = p + xs.length; ix.push(p, q, q + 1, p, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2)); g.setIndex(ix);
  const mat = new THREE.MeshLambertMaterial({ map: sandMap });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vFar,vUp;\n' + s.vertexShader.replace('#include <project_vertex>', `vFar=(modelMatrix*vec4(transformed,1.)).xyz; vUp=normal; vMapUv=vec2(vFar.x+700.,700.-vFar.z)*.01+vec2(0.,mapTransform[2].y);\n#include <project_vertex>`);
    s.fragmentShader = `uniform sampler2D tarmac,grains; uniform float rush; uniform vec2 lane; uniform vec3 toSun; varying vec3 vFar,vUp; float road; vec3 lean;\n${FAR}
      // how much of a pixel a painted line covers: h half its width, d from its middle, w the pixel (never less than the soft edge paint has: two or three centimetres by the road)
      float paint(float d,float h,float w){ w=max(w,mix(.07,.09,low)); return clamp((h-abs(d))/w+.5,0.,1.)*min(1.,2.*h/w); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 at=vMapUv; float X=vFar.x, x=abs(X), wx=length(vec2(dFdx(X),dFdy(X))), wz=length(vec2(dFdx(vFar.z),dFdy(vFar.z)));
        // sand, a grey tile tinted between two sands; close by, ripples and grit over it
        float g=texture2D(map,at).r; if(rush>.002) g=mix(g,texture2D(map,at*vec2(1.,.12)).r,rush); float h=texture2D(map,at*.23).r;
        vec3 grain=vec3(.5), wide=vec3(.5), sand=mix(vec3(.40,.22,.11),vec3(.66,.43,.24),smoothstep(.02,.5,mix(g,h,.4))); float gust=0., next=0.;
        if(low>0.){ grain=texture2D(grains,at*3.).rgb; wide=texture2D(grains,at.yx*vec2(1.,.7)).rgb; next=texture2D(tarmac,at*5.+vec2(.004,.004)).r;
          gust=smoothstep(.04,.42,texture2D(map,vec2(at.x*1.3+at.y*.5,at.y*2.)).r)*.62+smoothstep(.04,.42,texture2D(map,at*vec2(5.,7.)).r)*.38; }
        sand=mix(sand,mix(vec3(.50,.295,.155),vec3(.64,.41,.235),smoothstep(.05,.5,h))*(.42+1.1*grain.r)*(.72+.52*wide.r),low);
        // tar and stones, worn, with its joints and the rubber of tyres
        float stone=texture2D(tarmac,at*5.).r; if(rush>.002) stone=mix(stone,texture2D(tarmac,at*vec2(5.,.6)).r,rush); vec3 t=texture2D(tarmac,at).rgb; float far=texture2D(tarmac,at*vec2(.31,.17)+.37).g, old=mix(t.g,far,.4);
        vec3 tar=vec3(.150,.150,.158)*(.62+.90*stone)*(.45+1.1*old); tar=mix(tar,vec3(.035,.035,.04),t.b*.75);
        // paint has straight edges; the stones show through it a little, more where many tyres went
        float worn=low*clamp(smoothstep(.42,.72,stone)*.20+smoothstep(.50,.30,old)*.55,0.,.7);
        float dash=paint(mod(X-lane.x+${(LANE / 2).toFixed(3)},${LANE.toFixed(3)})-${(LANE / 2).toFixed(3)},.33,wx)*paint(mod(vFar.z-lane.y+590.,60.)-30.,15.,wz)*step(-${(5.5 * LANE).toFixed(2)},X-lane.x)*step(X-lane.x,${(4.5 * LANE).toFixed(2)});
        float line=mix(smoothstep(.75,.55,abs(x-${EDGELINE.toFixed(1)}))*.92,paint(x-${EDGELINE.toFixed(1)},.6,wx)*.96,low);
        tar=mix(tar,mix(vec3(.93,.88,.80),vec3(.80,.77,.70)*(.84+.30*stone),low),dash*(1.-worn)); tar=mix(tar,vec3(.80,.78,.72)*(.8+.4*stone),line*(1.-worn));
        // the wind lays sand over the edge, in tongues, thin where they end
        float beyond=x+(h-.3)*5.;
        float edge=smoothstep(${(EDGELINE + 2).toFixed(1)},${(EDGELINE + 4).toFixed(1)},beyond), drift=smoothstep(.0,.42,gust-.56+(x-${(EDGELINE + 3.2).toFixed(1)})*.085)*smoothstep(${(EDGELINE - 6).toFixed(1)},${(EDGELINE + 1).toFixed(1)},x);
        drift*=mix(1.,.45+.55*smoothstep(.55,.25,stone),smoothstep(.95,.3,drift)); drift=max(drift,smoothstep(${(EDGE - .6).toFixed(1)},${(EDGE + .5).toFixed(1)},x+(stone-.4)*1.6));
        float over=mix(edge,drift,low); road=1.-over; diffuseColor.rgb=mix(tar,sand,over);
        lean=vec3(grain.g-.502,0.,grain.b-.502)*vec3(1.,1.,-1.)*1.5+vec3(wide.b-.502,0.,wide.g-.502)*.7; lean*=low*over; lean.xz+=road*low*(vec2(stone,next)-.42)*vec2(.16,-.16);`)
      .replace('#include <normal_fragment_maps>', 'vec3 up=normalize(normalize(vUp)+lean); normal=normalize((viewMatrix*vec4(up,0.)).xyz);')
      .replace('#include <opaque_fragment>', `if(low>0.){ vec3 d=vFar-cameraPosition; float l=length(d); d/=l;
        // asphalt seen flat gives back the sky, and the low sun in a long pale streak
        ${DUSK} if(road>0.){ float flat_=pow(1.-max(0.,-d.y),5.), seen=dusk.x*reflectedLight.directDiffuse.r/max(diffuseColor.r,.02); vec3 back=reflect(d,normalize(vec3(lean.x*.5,1.,lean.z*.5)));
        vec3 mirror=textureLod(sky,vec2(atan(back.x,-back.z)*.15915494+.5,.5+asin(clamp(back.y+.06,0.,1.))*.31830989),5.).rgb*dim;
        outgoingLight+=low*road*(.35+1.2*stone)*(flat_*.34*mirror+vec3(1.,.72,.45)*seen*(.02+.5*flat_)*pow(max(0.,dot(normalize(toSun-d),vec3(0.,1.,0.))),40.)); }
        if(l>260.) outgoingLight=mix(outgoingLight,plain(d),low*smoothstep(260.,690.,l)); }\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', '');
  };
  mat.customProgramCacheKey = () => 'country'; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; return m;
}

/** A guard rail of zinc on both sides: two waves of steel on short posts, with a reflector on every fourth. */
function rail(U) {
  const at = [], n = [], tint = [], ix = [], X = EDGE + .9, back = -AHEAD - 60, end = AHEAD;
  const face = (p, q, r, s, c) => { const a = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(s, p)).normalize(), i = at.length / 3; for (const v of [p, q, r, s]) { at.push(v.x, v.y, v.z); n.push(a.x, a.y, a.z); tint.push(...c); } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const box = (x, y, z, w, h, d, c) => { const [a, b, e, f, g, i] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2]; face(V(a, e, i), V(b, e, i), V(b, f, i), V(a, f, i), c); face(V(b, e, g), V(a, e, g), V(a, f, g), V(b, f, g), c); face(V(b, e, i), V(b, e, g), V(b, f, g), V(b, f, i), c); face(V(a, e, g), V(a, e, i), V(a, f, i), V(a, f, g), c); face(V(a, f, i), V(b, f, i), V(b, f, g), V(a, f, g), c); };
  const wave = [[.02, 1.36], [.0, 1.44], [.25, 1.58], [.27, 1.70], [.02, 1.86], [.02, 1.96], [.27, 2.12], [.25, 2.24], [.0, 2.38], [.02, 2.46]], zinc = [.50, .53, .57];
  for (const s of [-1, 1]) {
    const round = wave.map((p, i) => { const a = wave[Math.max(0, i - 1)], b = wave[Math.min(wave.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), first = at.length / 3;
    wave.forEach(([d, y], i) => { for (const z of [back, end]) { at.push(s * (X - d), y, z); n.push(s * round[i][0], round[i][1], 0); tint.push(...zinc); } });
    for (let i = 0; i < wave.length - 1; i++) { const p = first + i * 2; ix.push(...(s > 0 ? [p, p + 1, p + 3, p, p + 3, p + 2] : [p, p + 3, p + 1, p, p + 2, p + 3])); }
    for (let z = back, k = 0; z < end; z += 12, k++) { box(s * (X + .42), -.4, z, .34, 2.75, .5, [.34, .36, .38]); box(s * (X + .14), 1.5, z, .28, .8, .42, [.30, .32, .34]); if (k % 5 === 0) box(s * (X - .02), 2.46, z, .10, .26, .22, [1.3, .80, .16]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(ix);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .12, roughness: .46, side: THREE.DoubleSide, envMapIntensity: .8 });
  mat.onBeforeCompile = s => {      // dull patches in the zinc, and the laps where one length is bolted over the next
    s.uniforms.tarmac = U.tarmac; s.vertexShader = 'varying vec3 vRail;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRail=position;');
    s.fragmentShader = 'uniform sampler2D tarmac; varying vec3 vRail;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 dull=texture2D(tarmac,vec2(vRail.y*.35,vRail.z*.041)).rgb; float spot=mix(dull.g,dull.r,.3), lap=mod(vRail.z,12.)-1.1, w=max(fwidth(vRail.z),.05); diffuseColor.rgb*=(.70+.62*spot)*(1.-.5*clamp((.05-abs(lap))/w+.5,0.,1.)*min(1.,.1/w))*mix(.55,1.,smoothstep(1.2,2.2,vRail.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(spot-.5)*.5,.3,.8);');
  };
  const m = new THREE.Mesh(g, distant(mat, U, 'rail', 200, 620)); m.frustumCulled = false; m.castShadow = true; return m;
}

/** Dry bushes and stones, strewn thinly, thicker in some places than in others. */
function strewn(U, map) {
  const c = chances(91), about = (a, b) => a + (b - a) * c(), one = new THREE.Object3D(), places = (n, from, to, pow) => { const all = []; while (all.length < n) { const s = c() < .5 ? -1 : 1, x = s * (from + (to - from) * c() ** pow), z = c() * LONG; if (c() < soft(.25, .62, lattice(x + 300, z, 50)) + .08) all.push([x, z, c(), c()]); } return all; }, turns = Math.ceil((2 * AHEAD + LONG) / LONG);
  const field = (geo, mat, list, put) => { const m = new THREE.InstancedMesh(geo, mat, list.length * turns); let i = 0; for (let k = 0; k < turns; k++) for (const p of list) { put(p); one.position.z += -AHEAD - LONG + k * LONG; one.updateMatrix(); m.setMatrixAt(i++, one.matrix); } m.frustumCulled = false; m.castShadow = true; return m; };
  // a bush: two crossed pictures of one of the four that were grown
  const bushes = places(190, 57, 430, 1.9), at = [], n = [], uv = [], ix = []; for (const t of [0, Math.PI / 2]) { const i = at.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { at.push(Math.cos(t) * x * 2.64, y * 3.3 - .12, Math.sin(t) * x * 2.64); n.push(x * Math.cos(t) * .5, .75, x * Math.sin(t) * .5); uv.push((x + 1) / 8, y); } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const kind = new THREE.InstancedBufferAttribute(new Float32Array(bushes.length * turns), 1); for (let i = 0; i < kind.count; i++) kind.array[i] = Math.floor(bushes[i % bushes.length][2] * 4); g.setAttribute('kind', kind);
  const pick = s => { s.vertexShader = 'attribute float kind;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x+=kind*.25;'); }, leaf = new THREE.MeshLambertMaterial({ map, alphaTest: .38, side: THREE.DoubleSide, color: '#e8d2b4' });
  leaf.onBeforeCompile = s => { pick(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
  const brush = field(g, distant(leaf, U, 'brush', 180, 520), bushes, ([x, z, , d]) => { one.position.set(x, height(x, z), z); one.rotation.set(0, d * 6.28, 0); one.scale.setScalar(mix(.55, 1.45, d * d)); });
  brush.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .38 }); brush.customDepthMaterial.onBeforeCompile = pick;
  // a stone: a ball knocked out of shape
  const ball = new THREE.IcosahedronGeometry(1, 1), p = ball.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .55 * (lattice(v.x * 40 + 200, v.z * 40 + v.y * 53 + 300, 25) - .5); v.multiplyScalar(k); v.y = Math.min(v.y, .62) * .8; p.setXYZ(i, v.x, v.y, v.z * .8); } ball.computeVertexNormals();
  const stones = field(ball, distant(new THREE.MeshLambertMaterial({ color: '#a98a6c' }), U, 'stone', 180, 520), places(46, 54, 210, 1.5), ([x, z, a, d]) => { const r = .14 + .75 * d ** 5 + .16 * a; one.position.set(x, height(x, z) + r * .12, z); one.rotation.set(.3 * a, a * 40, .3 * d); one.scale.setScalar(r); });
  return [brush, stones];
}

/** Called once, when the course of the game stands: `world` holds its parts, which may be changed or hidden here. Returns { tick }. */
export function land(world) {
  const { scene, camera, sun, air, sky, ground, lanes, palms, hills, sandMap, tarmac, rush, moving, texture, LANE, EDGELINE } = world;
  const range = texture('cars/range.webp'), grains = texture('cars/sand.webp', [1, 1]), brushes = texture('cars/brush.webp'); for (const t of [range, grains]) t.colorSpace = THREE.NoColorSpace; range.anisotropy = 1; grains.anisotropy = 4; const even = new THREE.DataTexture(new Uint8Array([127, 128, 128, 255]), 1, 1); even.needsUpdate = true;
  const U = { sky: { value: sky }, range: { value: range }, grains: { value: even }, tarmac, rush, dim: { value: 1 }, low: { value: 0 }, lane: { value: new THREE.Vector2() }, sunlit: { value: new THREE.Color() }, shaded: { value: new THREE.Color() }, toSun: { value: new THREE.Vector3(0, 1, 0) }, dusk: { value: new THREE.Vector2(1, 1) } };
  ground.visible = lanes.visible = false; for (const h of hills) h.visible = false;
  const earth = country(U, sandMap, LANE, EDGELINE), steel = rail(U), [brush, stones] = strewn(U, brushes); moving.push([earth, LONG], [steel, 60], [brush, LONG], [stones, LONG]);
  scene.add(horizon(U), earth, steel, brush, stones);
  // the last palms rise out of the haze instead of springing up, and none stands right in front of the lens
  distant(palms.material, U, 'palm of the road', 240, 640, .82, 'float gone=length(there.xz-cameraPosition.xz); transformed*=smoothstep(640.,560.,gone)*step(30.,length(instanceMatrix[3].xz+modelMatrix[3].xz-cameraPosition.xz));');

  /* The race keeps the light it had, only that it comes from the right. By the road it is evening: the sun is low, ahead on the right, where the camera sees the side of the cars it falls on.
     So between the two it sinks and goes round by 70 degrees, on one side, and the shadows stay on theirs. */
  sun.position.x *= -1; { const b = sun.shadow.camera; [b.left, b.right] = [-b.right, -b.left]; b.updateProjectionMatrix(); }
  const noon = { sun: sun.color.clone(), air: air.color.clone(), earth: air.groundColor.clone(), fog: scene.fog.color.clone(), box: { ...sun.shadow.camera }, bias: sun.shadow.normalBias, far: sun.position.length(), round: Math.atan2(sun.position.x, -sun.position.z), up: Math.asin(sun.position.y / sun.position.length()) }, C = (r, g, b) => new THREE.Color().setRGB(r, g, b);
  const gold = C(1.45, .88, .47), ember = C(1.80, .90, .52), clear = C(.66, .62, .82), blue = C(.54, .60, .96), warm = C(.50, .30, .17), dust = C(.36, .23, .20), glow = C(.80, .33, .12);
  const was = new THREE.Vector3(1e9, 0, 0), look = new THREE.Vector3(), focus = new THREE.Vector3(), placed = new THREE.Vector3(), from = new THREE.Vector3(), c = new THREE.Color(); let evening = 0, fall = 0, close = false;
  const shade = (l, r, t, b, near, far) => { Object.assign(sun.shadow.camera, { left: l, right: r, top: t, bottom: b, near, far }); sun.shadow.camera.updateProjectionMatrix(); };
  function light(way, night, fall) {                // way: 0 the race's light, 1 the evening's; fall: how far the evening has gone, with the fireworks
    const k = soft(0, 1, way), e = k > .5, round = mix(noon.round, .91, k), up = mix(noon.up, .34, k); from.set(Math.sin(round) * Math.cos(up), Math.sin(up), -Math.cos(round) * Math.cos(up));
    // while the sun goes round the shadows are faint; the lower it is, the softer and paler they are
    sun.shadow.intensity = mix(.2, 1, soft(.05, .5, Math.abs(k - .5))) * mix(1, .85, k) * mix(1, .8, fall); sun.shadow.radius = mix(1, 2.2, k) + 1.8 * fall;
    if (e) {
      const t = Math.min(90, look.y < -.02 ? (camera.position.y - 2) / -look.y : 90); focus.copy(camera.position).addScaledVector(look, t); focus.y = 0;
      if (!close || Math.hypot(focus.x - placed.x, focus.z - placed.z) > 24) { close = true; placed.copy(focus); shade(-125, 125, 62, -58, 1, 430); sun.shadow.normalBias = .12; }
    } else if (close) { close = false; placed.set(0, 0, 0); shade(noon.box.left, noon.box.right, noon.box.top, noon.box.bottom, noon.box.near, noon.box.far); sun.shadow.normalBias = noon.bias; }
    sun.target.position.copy(placed); sun.position.copy(placed).addScaledVector(from, e ? 210 : noon.far); sun.target.updateMatrixWorld();
    sun.color.copy(noon.sun).lerp(c.copy(gold).lerp(ember, night), k); air.color.copy(noon.air).lerp(c.copy(clear).lerp(blue, night), k); air.groundColor.copy(noon.earth).lerp(c.copy(warm).lerp(dust, night), k);
    U.toSun.value.copy(from); U.dim.value = scene.backgroundIntensity; scene.fog.color.copy(noon.fog).lerp(c.copy(glow).multiplyScalar(U.dim.value), k); U.dusk.value.set(mix(1, .27, fall), mix(1, .69, fall));
    U.sunlit.value.copy(sun.color).multiplyScalar(sun.intensity * mix(.50, .42, night) * U.dusk.value.x); U.shaded.value.copy(air.color).multiplyScalar(air.intensity * .38 * U.dusk.value.y);
  }
  const along = [steel, brush, stones]; light(0, 0, 0);
  return { tick(dt, run, state) {                   // state: { won, part, t, night }
    const y = camera.position.y, jump = was.distanceTo(camera.position) > 60; was.copy(camera.position); camera.getWorldDirection(look);
    U.low.value = 1 - soft(50, 86, y); if (grains.image) U.grains.value = grains; U.lane.value.set(lanes.position.x, lanes.position.z);
    const by = state.won || look.z > .1 ? 1 : 0; evening = jump ? by : evening + Math.max(-dt * .45, Math.min(dt * .45, by - evening));
    const dark = !state.won ? 0 : state.part === 'show' ? soft(1, 5, state.t) : 1; fall += Math.max(-dt, Math.min(dt, dark - fall)); light(evening, state.night, fall * evening);
    const near = U.low.value > .01; for (const m of along) { m.visible = near; m.position.y = -3.2 * (1 - U.low.value); }
  } };
}
