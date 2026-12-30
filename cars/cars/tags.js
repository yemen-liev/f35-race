// On the road behind each car lie the picture and the name of whoever drives it, the way television lays the names of the swimmers on the water:
// flat on the asphalt, so nothing ever stands before a car, and flames, smoke and other cars pass over it.
import * as THREE from '../assets/three.module.min.js';

const W = 512, H = 456, WIDE = 9, LONG = WIDE * H / W, SIZE = 292, MIN = 100, MAX = 138, ROOM = 452;      // the picture of it in points, and its measures on the road: a lane is 9.2 wide
const flat = new THREE.PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2).translate(0, .05, LONG / 2);

/** As much of a name as can be read at that size: whole words first, then its first letters. */
function fitted(x, name) {
  const words = name.trim().split(/\s+/), wide = t => x.measureText(t).width; let size = MAX; const font = s => { x.font = `700 ${size = s}px Tajawal,sans-serif`; };
  for (font(MAX); size > MIN && wide(words.join(' ')) > ROOM;) font(size - 4);
  while (words.length > 1 && (wide(words.join(' ')) > ROOM || /^(بن|بنت|ابن|ابو|أبو|ام|أم|ال|و|-|\|)$/.test(words.at(-1)))) words.pop();
  let text = words.join(' '); for (let n = [...text].length - 1; n > 2 && wide(text) > ROOM; n--) text = [...words.join(' ')].slice(0, n).join('') + '…';
  for (font(MAX); size > MIN && wide(text) > ROOM;) font(size - 4);
  return text;
}

export class Tag {
  constructor(scene) {
    this.x = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'); this.map = new THREE.CanvasTexture(this.x.canvas); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.key = '';
    this.mesh = new THREE.Mesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { map: { value: this.map }, on: { value: 0 } },
      // seen from ahead of it, from close by, or from too low to be read, it is not there; far off it is drawn longer, so that the picture stays round to the eye
      vertexShader: 'varying vec2 u; varying float s; uniform float on; void main(){ u=uv; vec3 e=cameraPosition-modelMatrix[3].xyz; float l=length(e); e/=l; vec4 p=modelMatrix*vec4(position*vec3(1.,1.,clamp(.92/max(e.y,.1),1.,1.8)),1.); s=on*smoothstep(.2,.42,e.y)*step(0.,e.z)*smoothstep(48.,84.,l); gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 u; varying float s; void main(){ vec4 c=texture2D(map,u); gl_FragColor=vec4(c.rgb,c.a*s); if(gl_FragColor.a<.004) discard;\n#include <colorspace_fragment>\n}' }));
    this.mesh.renderOrder = -1; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** `letter` stands in until the picture is here, and stays where TikTok gives none that may be drawn. */
  write(name, letter, face) {
    const key = `${name}|${letter.length}${letter.slice(-60)}|${face ?? ''}`; if (key === this.key) return; this.key = key;
    const show = im => { if (this.key === key) this.draw(name, im); }, get = (src, not) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => show(im); im.onerror = not ?? null; im.src = src; };
    this.draw(name, null); if (face) get(face, () => get(letter)); else get(letter);
  }
  draw(name, im) {
    const x = this.x, r = SIZE / 2, cy = r + 8; x.clearRect(0, 0, W, H);
    if (im) {
      x.save(); x.shadowColor = '#0009'; x.shadowBlur = 14; x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, cy, r, 0, 7); x.fill(); x.restore();
      x.save(); x.beginPath(); x.arc(W / 2, cy, r - 13, 0, 7); x.clip(); const w = im.naturalWidth || 1, h = im.naturalHeight || 1, k = (SIZE - 26) / Math.min(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(im, W / 2 - w * k / 2, cy - h * k / 2, w * k, h * k); x.restore();
    }
    const text = fitted(x, name); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = '#140c08cc'; x.strokeText(text, W / 2, 384); x.fillStyle = '#fff'; x.fillText(text, W / 2, 384); this.map.needsUpdate = true;
  }
  /** Behind the tail of its car, straight along the road however the car stands. */
  tick(root, tail, seen, dt) {
    const on = this.mesh.material.uniforms.on; on.value = seen ? Math.min(1, on.value + dt * 3) : 0; this.mesh.visible = on.value > 0;
    if (seen) { const s = root.scale.x; this.mesh.scale.setScalar(s); this.mesh.position.set(root.position.x, 0, root.position.z + tail * s); }
  }
}
