// The flying deck. One Three.js scene, 51 cards (Caesar keeps the queen of diamonds).
//
// Units: at z = 0 one world unit is one CSS pixel, origin in the middle of the screen,
// y up. So the page and the cards always line up.
//
// Every card has a target pose that depends on the current mode, and eases towards it
// with its own lag. Switching mode is enough to choreograph the whole deck.
import * as THREE from 'three'
import { drawFace, drawBack, RATIO, QUEEN_OF_DIAMONDS } from '../lib/cards.js'
import { dress } from './man.js'

const COLS = 8
const ROWS = 7
const BACK = 52
const TAU = Math.PI * 2
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))

// Small repeatable random, so the storm looks the same on every visit.
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const VERT = /* glsl */ `
  attribute float aFace;
  attribute float aBend;
  attribute float aFade;
  attribute float aCell;
  uniform float uFocus;
  uniform float uRange;
  uniform float uPad;
  varying vec2 vCard;
  varying float vFace;
  varying float vBlur;
  varying float vFade;
  varying float vCell;
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vCard = position.xy * uPad;                 // -0.5 to 0.5 is the card, a little more is soft edge
    vFace = aFace;
    vFade = aFade;
    vCell = aCell;
    vec3 p = vec3(vCard, 0.0);
    p.z += aBend * (p.x * p.x - 0.08) * 0.9 + aBend * 0.35 * p.x * p.y;
    vec3 n = normalize(vec3(-aBend * 1.8 * p.x, -aBend * 0.35 * p.x, 1.0));
    mat4 m = instanceMatrix;
    vec4 w = modelMatrix * m * vec4(p, 1.0);
    vN = normalize(mat3(modelMatrix) * mat3(m) * n);
    vP = w.xyz;
    vBlur = aCell > -0.5 ? 0.0 : clamp((abs(w.z - uFocus) - 90.0) / uRange, 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

/** Where the film is cut when the screen is wider than it is: 0 would keep its top, 1 its bottom. */
export const LOOK = 0.2

const FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform float uRatio;
  uniform float uSide;       // 1 front, -1 back, 0 decide per pixel
  uniform sampler2D uFilm;   // the film, spread over the cards of the wall
  uniform sampler2D uBackHi;
  uniform vec2 uCells;
  uniform vec2 uFit;
  uniform float uLook;       // the height in the film that stays in the middle
  uniform float uRound;
  uniform vec3 uWarm;
  uniform vec3 uCool;
  uniform float uGel;
  uniform float uSingle;
  uniform float uDim;
  uniform float uHere;       // is he standing there
  uniform sampler2D uHim;    // his picture. Only its outline is used
  uniform vec4 uHimBox;      // and where it is, in stage pixels: left, top, width, height
  uniform vec2 uPixel;       // canvas pixels for every stage pixel, and the height of the canvas
  varying vec2 vCard;
  varying float vFace;
  varying float vBlur;
  varying float vFade;
  varying float vCell;
  varying vec3 vN;
  varying vec3 vP;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    // Rounded corner measured in card widths, so it stays round.
    vec2 q = vec2(vCard.x, vCard.y / uRatio);
    bool wall = vCell > -0.5;
    float d = box(q, vec2(0.5, 0.5 / uRatio), wall ? 0.052 * uRound : 0.052);
    float aa = max(fwidth(d), 0.0012);
    float soft = aa + vBlur * 0.16;
    float a = 1.0 - smoothstep(-soft, soft * 0.6, d);
    if (wall && uRound < 0.02) a = step(max(abs(vCard.x), abs(vCard.y)), 0.5015);
    // All cards are drawn at once, on a canvas in front of him. Where one is further back than he is,
    // it leaves out his outline, so it looks as if he stood between them.
    if (uHere > 0.5 && vP.z < 0.0) {
      vec2 on = (vec2(gl_FragCoord.x, uPixel.y - gl_FragCoord.y) / uPixel.x - uHimBox.xy) / uHimBox.zw;
      if (all(greaterThan(on, vec2(0.0))) && all(lessThan(on, vec2(1.0)))) a *= 1.0 - smoothstep(0.4, 1.0, texture2D(uHim, vec2(on.x, 1.0 - on.y)).a);
    }
    if (a < 0.004) discard;

    // Three.js flips the winding for back-side materials, so they say which side they are.
    bool front = uSide > 0.5 ? true : uSide < -0.5 ? false : gl_FrontFacing;
    float tile = front ? vFace : ${BACK}.0;
    vec2 uv = clamp(vCard + 0.5, 0.004, 0.996);
    if (!front) uv.x = 1.0 - uv.x;
    vec3 c;
    if (wall && front) {
      vec2 cell = vec2(mod(vCell, uCells.x), floor(vCell / uCells.x));
      vec2 st = vec2((cell.x + vCard.x + 0.5) / uCells.x, 1.0 - (cell.y + 0.5 - vCard.y) / uCells.y);
      c = texture2D(uFilm, (st - 0.5) * uFit + vec2(0.5, uLook)).rgb;
    } else if (wall) {
      c = texture2D(uBackHi, uv).rgb;
    } else if (uSingle > 0.5 && front) {
      c = texture2D(uAtlas, uv, vBlur * 5.0).rgb;
    } else {
      vec2 cell = vec2(mod(tile, uGrid.x), floor(tile / uGrid.x));
      vec2 st = (cell + vec2(uv.x, 1.0 - uv.y)) / uGrid;
      c = texture2D(uAtlas, vec2(st.x, 1.0 - st.y), vBlur * 5.2).rgb;
    }

    vec3 n = normalize(vN) * (front ? 1.0 : -1.0);
    float warm = clamp(dot(n, normalize(vec3(-0.72, 0.35, 0.6))), 0.0, 1.0);
    float cool = clamp(dot(n, normalize(vec3(0.85, -0.1, 0.42))), 0.0, 1.0);
    float face = clamp(n.z, 0.0, 1.0);
    vec3 view = normalize(vec3(0.0, 0.0, 1600.0) - vP);
    vec3 h = normalize(view + normalize(vec3(-0.5, 0.7, 0.7)));
    float spec = pow(clamp(dot(n, h), 0.0, 1.0), 42.0) * 0.35;
    vec3 gel = uWarm * (0.12 + 1.02 * warm) + uCool * (0.22 + 1.05 * cool) + vec3(0.42) * face;
    vec3 lit = c * mix(vec3(0.66 + 0.4 * face), gel, uGel) + spec;
    if (wall) lit = c * mix(0.35, 1.0, smoothstep(0.0, 0.9, face)) + spec * (1.0 - smoothstep(0.92, 1.0, face));
    lit *= uDim;
    gl_FragColor = vec4(lit, a * vFade * (1.0 - vBlur * 0.12));
  }
`

export function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')      // the only kind three.js still draws with
  } catch { return false }
}

export class Deck {
  constructor({ front, small = false, light = false, calm = false, seed = 11 }) {
    this.front = front
    this.small = small
    this.light = light      // a phone or a tablet: fewer pixels to draw
    this.drops = 0          // how often it turned out to be too many
    this.seen = this.slow = 0
    this.calm = calm        // reduced motion: every pose is reached at once, nothing drifts
    this.bar = 0            // room kept free under the film, in pixels
    this.clear = []         // boxes of text the flying cards stay out of
    this.mode = 'wait'
    this.modeT = 0
    this.time = 0
    this.pace = 1           // how fast the cards in the air drift, 0 to 1
    this.rest = 0           // for how long nothing has moved, in seconds
    // The story so far: 0 the deck is in the air, 1 it has landed on him and he is a man made
    // of cards, 2 the cards have dropped and he is gone, 3 they are a fan. The scroll sets the
    // goal and the story follows at its own pace, so nobody can scroll faster than the trick.
    this.story = 0
    this.goal = 0
    this.here = true        // is he still standing there
    this.landed = false     // every card is in place, so he can go, or come back, unseen
    this.cover = 0          // for how long, in seconds
    this.body = null        // where his picture stands, in stage pixels
    this.shift = 0          // and how far he leans away from the pointer
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0, inside: false }
    this.hover = -1
    this.hoverSoft = -1
    this.running = false
    this.chosen = null      // { slot, face }
    this.turnT = calm ? 9 : -1  // the fan arrives face up and turns over once, in a wave
    this.room = null        // { top, bottom }: space for the held card, when the words need the rest
    this.words = 0          // where the words above the fan end, on a wide screen
    this.listeners = {}

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: front, alpha: true, antialias: false /* the shader draws its own soft edges */, powerPreference: 'high-performance' }))
    r.setClearColor(0x000000, 0)
    r.outputColorSpace = THREE.LinearSRGBColorSpace // colours are already what we want on screen
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(40, 1, 10, 6000)

    this.atlas = this.makeAtlas()
    this.uniforms = {
      uAtlas: { value: this.atlas },
      uGrid: { value: new THREE.Vector2(COLS, ROWS) },
      uRatio: { value: RATIO },
      uPad: { value: 1.22 },
      uSide: { value: 0 },
      uFilm: { value: null },
      uBackHi: { value: null },
      uCells: { value: new THREE.Vector2(5, 2) },
      uFit: { value: new THREE.Vector2(1, 1) },
      uLook: { value: 0.5 },
      uRound: { value: 1 },
      uFocus: { value: 40 },
      uRange: { value: 520 },
      uWarm: { value: new THREE.Color(1.0, 0.72, 0.42) },
      uCool: { value: new THREE.Color(0.38, 0.36, 1.0) },
      uGel: { value: 0.85 },
      uSingle: { value: 0 },
      uDim: { value: 1 },
      uHere: { value: 0 },
      uHim: { value: null },
      uHimBox: { value: new THREE.Vector4(0, 0, 1, 1) },
      uPixel: { value: new THREE.Vector2(1, 1) },
    }
    const geo = new THREE.PlaneGeometry(1, 1, 16, 8)
    this.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false })

    const rnd = mulberry(seed)
    const faces = []
    for (let i = 0; i < 52; i++) if (i !== QUEEN_OF_DIAMONDS) faces.push(i)
    for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]] }
    this.N = faces.length
    this.cards = faces.map((face, i) => ({
      slot: i, face,
      a: rnd() * TAU, r: 0.36 + rnd() * 0.5, y: rnd() * 2 - 1, sp: 0.5 + rnd() * 0.8,
      ax: rnd() * TAU, ay: rnd() * TAU, az: rnd() * TAU, wx: (rnd() - 0.5) * 1.1, wy: (rnd() - 0.5) * 1.4, wz: (rnd() - 0.5) * 0.7,
      size: 0.82 + rnd() * 0.42, lag: 3.2 + rnd() * 3.4, k: rnd(), bend: 0, cell: -1,
      pos: new THREE.Vector3(0, 0, -200), quat: new THREE.Quaternion(), s: 0.001, fade: 0,
    }))

    this.geo = geo.clone()
    this.aFace = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1)
    this.aBend = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1)
    this.aFade = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1)
    this.aCell = new THREE.InstancedBufferAttribute(new Float32Array(this.N).fill(-1), 1)
    for (const at of [this.aFace, this.aBend, this.aFade, this.aCell]) at.setUsage(THREE.DynamicDrawUsage)
    this.geo.setAttribute('aFace', this.aFace)
    this.geo.setAttribute('aBend', this.aBend)
    this.geo.setAttribute('aFade', this.aFade)
    this.geo.setAttribute('aCell', this.aCell)
    this.mesh = new THREE.InstancedMesh(this.geo, this.material, this.N)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)

    this.makeHeld(geo)
    this.resize()
    this.warm()
    front.addEventListener('webglcontextrestored', () => this.wake())
  }

  on(name, fn) { (this.listeners[name] ||= []).push(fn) }
  emit(name, v) { for (const f of this.listeners[name] || []) f(v) }

  makeAtlas() {
    const w = this.small ? 160 : 224
    const h = Math.round(w / RATIO)
    const c = document.createElement('canvas')
    c.width = w * COLS
    c.height = h * ROWS
    const x = c.getContext('2d')
    x.fillStyle = '#fff'
    x.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < 53; i++) {
      x.save()
      x.translate((i % COLS) * w, Math.floor(i / COLS) * h)
      x.beginPath(); x.rect(0, 0, w, h); x.clip()
      if (i === BACK) drawBack(x, w, h, { rounded: false })
      else drawFace(x, i, w, h, { rounded: false })
      x.restore()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.NoColorSpace
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.anisotropy = this.small ? 2 : this.light ? 4 : 8
    return t
  }

  /** His picture, for its outline. */
  outline(img) {
    const c = document.createElement('canvas')
    c.width = Math.min(1024, img.naturalWidth)
    c.height = Math.round((c.width * img.naturalHeight) / img.naturalWidth)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const t = (this.uniforms.uHim.value = new THREE.CanvasTexture(c))
    t.colorSpace = THREE.NoColorSpace
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    this.wake()
  }

  /** Hand over the film: a playing video element, or an image to stand in for it. */
  setFilm(source) {
    const video = source instanceof HTMLVideoElement
    const t = video ? new THREE.VideoTexture(source) : new THREE.Texture(source)
    t.colorSpace = THREE.NoColorSpace
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.generateMipmaps = false
    if (!video) t.needsUpdate = true
    this.uniforms.uFilm.value?.dispose()
    this.uniforms.uFilm.value = t
    this.filmRatio = video ? source.videoWidth / source.videoHeight : source.naturalWidth / source.naturalHeight
    this.fitFilm()
  }

  // The film covers the wall. Where that is wider than the film, more is lost below than above: heads are high up.
  fitFilm() {
    const wall = (this.cols * RATIO) / this.rows
    const f = this.filmRatio || wall
    this.uniforms.uCells.value.set(this.cols, this.rows)
    const seen = Math.min(1, f / wall)
    this.uniforms.uFit.value.set(Math.min(1, wall / f), seen)
    this.uniforms.uLook.value = 1 - LOOK * (1 - seen) - seen / 2        // like object-position: 50% LOOK
  }

  // The visitor's card gets its own sharp texture that can be signed.
  makeHeld(geo) {
    const w = this.small ? 640 : 820
    this.faceCanvas = document.createElement('canvas')
    this.faceCanvas.width = w
    this.faceCanvas.height = Math.round(w / RATIO)
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas)
    this.faceTex.colorSpace = THREE.NoColorSpace
    this.faceTex.anisotropy = 4
    const hi = document.createElement('canvas')
    hi.width = this.small ? 420 : 640
    hi.height = Math.round(hi.width / RATIO)
    drawBack(hi.getContext('2d'), hi.width, hi.height, { rounded: false })
    const hiTex = (this.uniforms.uBackHi.value = new THREE.CanvasTexture(hi))
    hiTex.colorSpace = THREE.NoColorSpace
    hiTex.anisotropy = 4
    // Front from its own canvas, back from the atlas: two materials, one mesh each.
    const g = geo.clone()
    const one = (v) => new THREE.InstancedBufferAttribute(new Float32Array([v]), 1)
    g.setAttribute('aFace', one(0)); g.setAttribute('aBend', one(0)); g.setAttribute('aFade', one(1)); g.setAttribute('aCell', one(-1))
    const uf = { ...this.uniforms, uAtlas: { value: this.faceTex }, uSingle: { value: 1 }, uGel: { value: 0.12 }, uSide: { value: 1 } }
    const ub = { ...this.uniforms, uGel: { value: 0.12 }, uSide: { value: -1 } }
    const opts = { vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }
    this.heldFront = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...opts, uniforms: uf, side: THREE.FrontSide }), 1)
    this.heldBack = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...opts, uniforms: ub, side: THREE.BackSide }), 1)
    for (const m of [this.heldFront, this.heldBack]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 5; this.scene.add(m) }
    this.held = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), s: 1 }
  }

  /** Draws one of everything, without any size. What the graphics chip prepares now it does not have to prepare under a finger. */
  warm() {
    M.makeScale(0, 0, 0)
    this.mesh.count = 1
    this.heldFront.visible = this.heldBack.visible = true
    for (const m of [this.mesh, this.heldFront, this.heldBack]) { m.setMatrixAt(0, M); m.instanceMatrix.needsUpdate = true }
    this.renderer.render(this.scene, this.camera)
    this.heldFront.visible = this.heldBack.visible = false
  }

  paintFace(face, signature) {
    const c = this.faceCanvas, x = c.getContext('2d')
    x.clearRect(0, 0, c.width, c.height)
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
    drawFace(x, face, c.width, c.height, { rounded: false })
    if (signature) x.drawImage(signature, 0, 0, c.width, c.height)
    this.faceTex.needsUpdate = true
  }

  resize() {
    this.wake()
    const w = (this.w = this.front.clientWidth || window.innerWidth || 1)
    const h = (this.h = this.front.parentElement?.clientHeight || window.innerHeight || 1)
    const deep = (this.deep = Math.max(h, this.front.clientHeight))      // the canvas goes on under a phone browser's bars
    // As sharp as the screen, within what the device can draw sixty times a second.
    const most = (this.light ? 2.1e6 : 6.4e6) * 0.6 ** this.drops
    const dpr = Math.min(window.devicePixelRatio || 1, this.small ? 2 : 1.75, Math.max(1, Math.sqrt(most / (w * deep))))
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, deep, false)
    this.uniforms.uPixel.value.set(dpr, this.front.height)
    const D = (this.D = Math.max(1100, h * 1.35))
    this.camera.fov = (2 * Math.atan(h / 2 / D) * 180) / Math.PI
    this.camera.aspect = w / h
    this.camera.position.set(0, 0, D)
    this.camera.near = 20
    this.camera.far = D + 2600
    this.camera.setViewOffset(w, h, 0, 0, w, deep)         // the same view, with more of it at the bottom
    this.portrait = w / h < 0.8
    this.cardW = this.portrait ? w * 0.235 : clamp(h * 0.165, 62, 168)
    this.cardH = this.cardW / RATIO
    this.tableY = -h * (this.portrait ? 0.2 : 0.1)   // where the shuffle happens
    // Size of the card while it is being signed. Leaves room for the words and buttons.
    this.heldH = this.portrait ? Math.min(h * 0.5, (w * 0.7) / RATIO) : Math.min(h * 0.58, 560)
    this.heldW = this.heldH * RATIO
    this.heldY = this.portrait ? h * 0.045 : h * 0.03
    if (this.room) {
      this.heldH = Math.min(this.room.bottom - this.room.top, (w * 0.74) / RATIO)
      this.heldW = this.heldH * RATIO
      this.heldY = h / 2 - (this.room.top + this.room.bottom) / 2
    }
    // The film wall fills the screen: two rows of cards on a wide one, four on an upright one, and as many
    // side by side as it takes. The outer ones run off the edges.
    const free = this.cards.filter((c) => c.slot !== this.chosen?.slot)
    this.rows = this.portrait ? 4 : 2
    this.wallH = Math.max(1, h - this.bar)
    const wide = (this.wallH / this.rows) * RATIO
    this.cols = clamp(Math.ceil(w / wide), 2, Math.floor(free.length / this.rows))
    this.wallW = this.cols * wide
    const n = this.cols * this.rows
    this.cards.forEach((c) => { c.cell = -1 })
    for (let i = 0; i < n; i++) free[Math.round((i * (free.length - 1)) / (n - 1))].cell = i
    this.fitFilm()
    this.cast()
    if (!this.running) this.render()
  }

  /** Where the film sits, in pixels from the top left of the stage. */
  filmRect() {
    return { x: (this.w - this.wallW) / 2, y: 0, w: this.wallW, h: this.wallH }
  }

  // ---------- poses ----------
  // The deck circles him like a tilted ring: behind his head at the back, across his chest
  // at the front. Cards never pass in front of his face.
  stormPose(c, out) {
    const p = this.portrait
    const ang = c.a + this.time * 0.1 * c.sp + this.pointer.x * 0.22
    const rad = (p ? this.w * 0.66 : Math.min(this.w * 0.5, this.h * 0.92)) * (0.7 + c.r * 0.6)
    const x = Math.cos(ang) * rad
    const z = Math.sin(ang) * rad * (p ? 1.1 : 0.82)
    const tilt = p ? 0.62 : 0.5
    const bob = Math.sin(this.time * 0.4 * c.sp + c.az) * this.h * 0.03
    const y = this.h * (p ? -0.02 : 0.02) + c.y * this.h * (0.13 + 0.1 * clamp(-z / rad)) - z * tilt + bob - this.pointer.y * z * 0.04
    out.pos.set(x + this.pointer.x * z * 0.08, y, z)
    E.set(c.ax + this.time * 0.22 * c.wx, c.ay + this.time * 0.26 * c.wy, c.az + this.time * 0.16 * c.wz)
    out.quat.setFromEuler(E)
    out.s = c.size
    out.bend = 0.35 * Math.sin(this.time * 0.7 * c.sp + c.ax)
    out.fade = 1
    // Words stay readable: a card dissolves while it is over one of these boxes.
    if (this.clear.length) {
      const k = this.D / (this.D - z)
      const sx = this.w / 2 + out.pos.x * k, sy = this.h / 2 - y * k
      const half = this.cardH * k * c.size * 0.5
      for (const b of this.clear) {
        const dx = Math.max(b.x - sx, 0, sx - b.x - b.w), dy = Math.max(b.y - sy, 0, sy - b.y - b.h)
        out.fade *= smooth((Math.hypot(dx, dy) - half * 0.7) / (half * 1.1))
      }
    }
  }

  /** Give every card a place on him, and a place in the heap on the floor. */
  cast() {
    if (!this.body) return
    const { w, h } = this
    const rnd = mulberry(29)
    // The visitor's own card is not in the deck any more, so it must not leave a hole.
    const free = this.cards.filter((c) => c.slot !== this.chosen?.slot)
    const places = dress(this.body, w, h, free.length, rnd).sort((a, b) => a.x - b.x)
    const far = Math.max(...places.map((p) => h - p.y))
    free.forEach((c, i) => {
      const p = places[i]
      const z = 6 + p.row * 5 + p.col * 0.6
      const near = (this.D - z) / this.D                    // undo the perspective, so the cover is exact
      const u = c.slot / (this.N - 1) - 0.5
      const wide = w * (this.portrait ? 1.1 : 0.84)
      c.man = {
        x: (p.x - w / 2) * near, y: (h / 2 - p.y) * near, z, s: (p.height / this.cardH) * near,
        rz: p.rz, up: rnd() < 0.17,
        start: clamp(p.rise + (rnd() - 0.5) * 0.14) * 0.6,          // from the feet up
        side: Math.sign(Math.cos(c.a)) || 1,
        // A longer drop takes longer. Everything lets go at the same moment.
        fall: 0.34 + 0.6 * Math.sqrt(Math.max(0, h - p.y) / far) + rnd() * 0.06,
        spin: (rnd() < 0.5 ? -1 : 1) * (p.rise > 0.3 ? 1 : 0),
        hx: (u + (rnd() - 0.5) * 0.12) * wide,
        hy: -h / 2 + this.cardH * ((this.portrait ? -0.16 : 0.02) + 0.26 * rnd() * (1 - Math.abs(u) * 1.7)),
        hz: 8 + rnd() * 60, ha: (rnd() - 0.5) * 2.2, hb: -0.85 - rnd() * 0.3,
      }
    })
  }

  // The deck lands on him one card at a time: out to the side, round to the front, flat.
  manPose(c, out, t) {
    const m = c.man
    const k = smooth(clamp((t - m.start) / 0.4))
    if (k <= 0) return 0
    const arc = Math.sin(k * Math.PI)
    out.pos.set(
      lerp(out.pos.x, m.x, k) + m.side * arc * this.w * (this.portrait ? 0.3 : 0.17),
      lerp(out.pos.y, m.y, k) + arc * this.h * 0.05,
      lerp(out.pos.z, m.z, smooth(clamp(k / 0.5))) + arc * 150,
    )
    E.set(0, m.up ? 0 : Math.PI, m.up ? m.rz : -m.rz)
    Q.setFromEuler(E)
    out.quat.slerp(Q, k)
    out.s = lerp(out.s, m.s, k)
    out.bend = lerp(out.bend, 0, k)
    out.fade = lerp(out.fade, 1, clamp(k * 3))
    return k
  }

  // He lets go. The whole figure drops under its own weight and lies in a heap.
  dropPose(c, out, t) {
    const m = c.man
    const f = clamp(t / m.fall)
    const s = smooth(f)
    out.pos.set(lerp(m.x, m.hx, s), lerp(m.y, m.hy, f * f), lerp(m.z, m.hz, f) + Math.sin(f * Math.PI) * 90)
    E.set(m.hb * s, m.up ? 0 : Math.PI, lerp(m.up ? m.rz : -m.rz, m.ha, s))
    out.quat.setFromEuler(E)
    if (m.spin && f > 0 && f < 1) { Q.setFromAxisAngle(X, m.spin * TAU * s); out.quat.premultiply(Q) }
    out.s = lerp(m.s, 1.05, s)
    out.bend = 0.5 * Math.sin(f * Math.PI)
    out.fade = 1
  }

  /** How open the fan is. */
  get reach() { return clamp(this.story - 2) }

  /** Move the story towards where the scroll is. He only goes, or comes back, behind full cover. */
  tell(dt) {
    if (this.calm) { this.jump(); return }
    // They fall at their own speed, like cards do.
    const step = dt * (this.story >= 1 && this.story < 2 ? 1.7 : 2.4)
    const sure = this.landed && this.cover > 0.11
    let next = this.story + clamp(this.goal - this.story, -step, step)
    if (this.here && next >= 1 && this.goal > 1) { if (sure) this.here = false; else next = 1 }
    else if (!this.here && next <= 1 && this.goal < 1) { if (sure) this.here = true; else next = 1 }
    this.story = next
  }

  /** Straight to where the scroll is: a reload further down, or reduced motion. */
  jump(to = this.goal) { this.story = this.goal = to; this.here = to < 1; this.landed = false }

  fanPose(c, out, spread = 1) {
    const n = this.N - 1
    const u = c.slot / n - 0.5
    const span = (this.portrait ? 0.98 : 1.12) * spread
    const R = this.portrait ? this.w * 0.98 : Math.min(this.w * 0.54, this.h * 1.12)
    let push = 0, lift = 0
    if (this.hoverSoft >= 0 && spread > 0.6) {
      const d = c.slot - this.hoverSoft
      const f = Math.exp(-(d * d) / 5.5)
      lift = f
      push = Math.sign(d) * (1 - Math.exp(-Math.abs(d) / 1.6)) * Math.exp(-Math.abs(d) / 9) * (this.portrait ? 0.05 : 0.036)
    }
    const th = u * span + push
    const r = R + lift * this.cardH * 0.24
    const cy = this.fanY() - R
    // The turnover: each card rolls about its long side, a moment after its neighbour.
    const f = smooth((this.turnT - c.slot * 0.013) / 0.34)
    const roll = Math.sin(f * Math.PI)
    out.pos.set(Math.sin(th) * (r + roll * this.cardH * 0.1), cy + Math.cos(th) * (r + roll * this.cardH * 0.1), c.slot * 0.5 + roll * 40)
    E.set(0, Math.PI * f, 0)
    out.quat.setFromEuler(E)
    Q.setFromAxisAngle(Z, -th)
    out.quat.premultiply(Q)
    out.s = (this.portrait ? 1.12 : 1.18) + lift * 0.05
    out.bend = 0
    out.fade = 1
  }

  // The rest of the deck waits below. Upright screens have words there, so it stays out of sight.
  pilePose(c, out) {
    const y = this.portrait ? this.h / 2 - this.deep - this.cardH : -this.h * 0.6
    out.pos.set((c.k - 0.5) * 5, y + c.slot * 0.32, c.slot * 0.5)
    E.set(-0.5, Math.PI, (c.k - 0.5) * 0.05)
    out.quat.setFromEuler(E)
    out.s = 1.18
    out.bend = 0
    out.fade = 1
  }

  // Two hands' worth of cards springing into each other, then everything goes up.
  rifflePose(c, out, t) {
    const side = c.slot % 2 ? 1 : -1
    const n = c.slot / this.N
    const open = smooth(t / 0.28) * (1 - smooth((t - 0.34 - n * 0.4) / 0.2))
    const w = this.cardW
    out.pos.set(side * w * 0.95 * open, this.tableY + c.slot * 0.4 + Math.sin(open * Math.PI) * 26 * n, c.slot * 0.5)
    E.set(-0.62, Math.PI + side * open * 0.42, side * open * -0.2)
    out.quat.setFromEuler(E)
    out.s = 1.25
    out.bend = -side * open * 0.8
    out.fade = 1
  }

  burstPose(c, out, t) {
    const k = smooth(t)
    const ang = c.a + t * 2.6
    const rad = Math.max(this.w, this.h) * (0.05 + k * (0.75 + c.r))
    out.pos.set(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.8 - this.h * 0.1 * (1 - k), -80 + k * (this.D * 0.86) * c.k)
    E.set(c.ax + t * 7 * c.wx, c.ay + t * 9 * c.wy, c.az + t * 5 * c.wz)
    out.quat.setFromEuler(E)
    out.s = 1.1
    out.bend = 0.8 * Math.sin(t * 9 + c.ax)
    out.fade = 1 - smooth((t - 0.62) / 0.36)
  }

  // They fly in with their backs to us, touch edge to edge, then turn over in a ripple.
  wallPose(c, out, t) {
    const col = c.cell % this.cols, row = Math.floor(c.cell / this.cols)
    const cw = this.wallW / this.cols, ch = this.wallH / this.rows
    const gap = 1 + 0.06 * (1 - smooth((t - 1.05) / 0.5))
    const wave = (0.42 * (col * 0.085 + row * 0.06)) / ((this.cols - 1) * 0.085 + (this.rows - 1) * 0.06)
    const turn = smooth((t - 1.25 - wave) / 0.62)
    const lift = Math.sin(turn * Math.PI)
    out.pos.set((col - (this.cols - 1) / 2) * cw * gap, this.h / 2 - this.wallH / 2 + ((this.rows - 1) / 2 - row) * ch * gap, lift * cw * 0.42)
    E.set(0, Math.PI * (1 - turn), 0)
    out.quat.setFromEuler(E)
    out.s = ch / this.cardH
    out.bend = lift * 0.25
    out.fade = 1
  }

  setMode(mode) {
    if (this.mode === mode) return
    this.flown = mode === 'wall' && this.mode === 'done'      // the deck is already gone
    this.mode = mode
    this.modeT = 0
    if (mode === 'bury') this.burst = false
    if (mode === 'wall') { this.filmFired = false; this.resize() }
    this.emit('mode', mode)
  }

  // ---------- the pick ----------
  /** Height of the middle of the fan, measured from the centre of the stage. */
  fanY() {
    if (this.portrait) return this.fanAt ?? -this.h * 0.2 + this.cardH * 0.5
    // Low enough that a card looking out of the fan does not touch the words.
    return Math.min(-this.h * 0.325 + this.cardH * 0.5, this.h / 2 - this.words - 10 - this.cardH * 0.86)
  }

  /** Which card in the fan is under this point (page pixels). Returns a slot or -1. */
  slotAt(px, py, loose = false) {
    const x = px - this.w / 2, y = this.h / 2 - py
    const R = this.portrait ? this.w * 0.98 : Math.min(this.w * 0.54, this.h * 1.12)
    const cy = this.fanY() - R
    const r = Math.hypot(x, y - cy)
    const th = Math.atan2(x, y - cy)
    const s = this.portrait ? 1.12 : 1.18
    if (!loose && (r < R - this.cardH * s * 0.62 || r > R + this.cardH * s * 0.95)) return -1
    const span = this.portrait ? 0.98 : 1.12
    const u = th / span + 0.5
    if (!loose && (u < -0.05 || u > 1.05)) return -1
    return clamp(Math.round(u * (this.N - 1)), 0, this.N - 1)
  }

  take(slot) {
    if (this.chosen) return null
    const c = this.cards[slot]
    this.chosen = { slot, face: c.face }
    this.paintFace(c.face)
    this.held.pos.copy(c.pos)
    this.held.quat.copy(c.quat)
    this.held.s = c.s * this.cardH
    this.heldFront.visible = this.heldBack.visible = true
    this.still = false
    this.cast()
    this.setMode('held')
    return c.face
  }

  putBack() { if (this.chosen) this.setMode('bury') }

  /** The visitor scrolled on with a card in hand: tidy up. */
  dropHeld() {
    this.heldFront.visible = this.heldBack.visible = false
    this.readyFired = this.still = false
    this.hover = this.hoverSoft = -1
    this.wake()
  }

  /** A card taken earlier (before a reload) stays out of the deck. */
  remember(face) {
    const c = this.cards.find((k) => k.face === face)
    if (c) this.chosen = { slot: c.slot, face }
    this.wake()
  }

  /** A change of mind: the card in the hand flies back into the fan. */
  swap() {
    const c = this.cards[this.chosen.slot]
    c.pos.copy(this.held.pos); c.quat.copy(this.held.quat); c.s = this.held.s / this.cardH; c.fade = 1; c.bend = 0
    this.chosen = null
    this.cast()
    this.dropHeld()
    this.setMode('scroll')
  }

  /** Bring every card back for another go. */
  reset() {
    this.chosen = null
    this.cast()
    this.dropHeld()
  }

  /** Screen box of the card while it is held, in page pixels. */
  heldRect() {
    return { x: this.w / 2 - this.heldW / 2, y: this.h / 2 - this.heldY - this.heldH / 2, w: this.heldW, h: this.heldH }
  }

  // ---------- frame ----------
  update(dt) {
    if (this.calm) this.modeT += this.mode === 'bury' ? 10 : 4
    else { this.time += dt * this.pace; this.modeT += dt; if (this.turnT >= 0) this.turnT += dt }
    const p = this.pointer
    p.x = damp(p.x, p.tx, 3, dt)
    p.y = damp(p.y, p.ty, 3, dt)
    if (this.hover < 0) this.hoverSoft = -1
    else this.hoverSoft = this.hoverSoft < 0 ? this.hover : damp(this.hoverSoft, this.hover, 16, dt)

    const m = this.mode, t = this.modeT
    const told = m === 'scroll' || m === 'open'
    if (told) this.tell(dt)
    const s = this.story
    let off = 0, far = Math.abs(p.x - p.tx) + Math.abs(p.y - p.ty) > 0.001 ? 1 : 0
    for (const c of this.cards) {
      let snap = c.lag
      if (m === 'wait') { A.pos.set(0, 0, -260); A.quat.copy(c.quat); A.s = 0.001; A.bend = 0; A.fade = 0; snap = 30 }
      else if (told && (s >= 2 || !c.man)) {
        // The heap sweeps up into the fan, from one end to the other.
        const k = c.man ? smooth(clamp((s - 2 - (c.slot / this.N) * 0.4) / 0.6)) : 1
        this.fanPose(c, B)
        if (k < 1) {
          this.dropPose(c, A, 1)
          A.pos.lerp(B.pos, k); A.quat.slerp(B.quat, k); A.s = lerp(A.s, B.s, k)
          A.pos.y += Math.sin(k * Math.PI) * this.cardH * 0.3
        } else { A.pos.copy(B.pos); A.quat.copy(B.quat); A.s = B.s }
        A.bend = 0; A.fade = 1
        snap = 15
      } else if (told && s >= 1) { this.dropPose(c, A, s - 1); snap = 19 }
      else if (told) {
        this.stormPose(c, A)
        const k = s > 0 ? this.manPose(c, A, s) : 0
        snap = lerp(m === 'open' ? 1.2 + Math.min(1, t) * c.lag * 0.7 : c.lag, 17, clamp(k * 4))
      } else if (m === 'held') { this.pilePose(c, A); snap = 5 + c.k * 3 }
      else if (m === 'bury') {
        if (t < 0.95) { this.rifflePose(c, A, 0); snap = 9 }
        else if (t < 2.7) { this.rifflePose(c, A, (t - 0.95) / 1.75); snap = 20 }
        else { this.burstPose(c, A, (t - 2.7) / 1.15); snap = 16 }
      } else if (m === 'wall' && c.cell >= 0) {
        const wait = 0.05 * c.cell
        if (t < wait) { A.pos.copy(c.pos); A.quat.copy(c.quat); A.s = c.s; A.bend = c.bend; A.fade = c.fade; snap = 1 }
        else { this.wallPose(c, A, t); snap = lerp(4.5, 26, smooth((t - 0.75) / 0.45)) }
      } else { this.burstPose(c, A, m === 'done' || this.flown ? 1 : clamp(t / 0.9)); snap = 9 }

      const e = this.calm ? 1 : 1 - Math.exp(-snap * dt)
      far = Math.max(far, c.pos.distanceToSquared(A.pos))      // before the step: with reduced motion a card arrives in one
      c.pos.lerp(A.pos, e)
      c.quat.slerp(A.quat, e)
      c.s = lerp(c.s, A.s, e)
      c.bend = lerp(c.bend, A.bend, e)
      c.fade = lerp(c.fade, A.fade, Math.min(1, e * 1.4))
      if (s === 1 && c.man && c.slot !== this.chosen?.slot) off = Math.max(off, c.pos.distanceToSquared(A.pos))
    }
    this.landed = told && s === 1 && off < (this.cardH * 0.02) ** 2
    this.cover = this.landed ? this.cover + dt : 0
    this.rest = far < 0.0004 && (m === 'scroll' || m === 'done') ? this.rest + dt : 0

    // The reveal in the hero happens in a deep room; the fan and the held card are in sharp focus.
    const flat = told ? smooth(s * 1.4 - 0.4) : m === 'wait' ? 0 : 1
    this.uniforms.uRange.value = damp(this.uniforms.uRange.value, lerp(430, m === 'bury' || m === 'gone' ? 700 : 2600, flat), 6, dt)
    this.uniforms.uGel.value = damp(this.uniforms.uGel.value, lerp(0.85, 0.5, flat), 4, dt)

    this.updateHeld(dt)
    this.uniforms.uRound.value = m === 'wall' ? 1 - smooth((t - 2.15) / 0.3) : 1
    if (m === 'wall' && t > 2.6 && !this.filmFired) { this.filmFired = true; this.emit('film') }
    if (m === 'bury' && t > 2.7 && !this.burst) { this.burst = true; this.emit('burst') }
    if (m === 'bury' && t > 3.95) this.setMode('done')
    if (m === 'gone' && t > 1.4) this.setMode('done')
  }

  updateHeld(dt) {
    if (!this.chosen || !this.heldFront.visible) return
    const h = this.held, m = this.mode, t = this.modeT
    let k = 6
    if (m === 'held') {
      A.pos.set(0, this.heldY, 0)
      const f = smooth((t - 0.12) / 0.7)
      this.tilt = damp(this.tilt ?? 1, this.still ? 0 : 1, 9, dt)
      E.set(this.pointer.y * 0.05 * f * this.tilt, Math.PI * (1 - f) + this.pointer.x * 0.07 * f * this.tilt, 0)
      A.quat.setFromEuler(E)
      A.s = this.heldH
      k = 7
      if (t > 1.05 && !this.readyFired) { this.readyFired = true; this.emit('ready', this.chosen.face) }
    } else {
      const f = smooth(t / 0.45)
      E.set(-0.62 * smooth((t - 0.2) / 0.5), Math.PI * f, 0)
      A.quat.setFromEuler(E)
      const drop = smooth((t - 0.35) / 0.5)
      A.pos.set(0, lerp(this.heldY, this.tableY + this.N * 0.2, drop), lerp(60, this.N * 0.25, drop))
      A.s = lerp(this.heldH * 0.92, this.cardH * 1.25, drop)
      k = 11
      if (t > 0.95) { this.heldFront.visible = this.heldBack.visible = false; this.readyFired = false }
    }
    const e = this.calm ? 1 : 1 - Math.exp(-k * dt)
    h.pos.lerp(A.pos, e); h.quat.slerp(A.quat, e); h.s = lerp(h.s, A.s, e)
    S.set(h.s * RATIO, h.s, h.s)
    M.compose(h.pos, h.quat, S)
    for (const mesh of [this.heldFront, this.heldBack]) { mesh.setMatrixAt(0, M); mesh.instanceMatrix.needsUpdate = true }
  }

  write(list) {
    let i = 0
    for (const c of list) {
      const s = c.s * this.cardH
      S.set(s * RATIO, s, s)
      M.compose(c.pos, c.quat, S)
      this.mesh.setMatrixAt(i, M)
      this.aFace.array[i] = c.face
      this.aBend.array[i] = c.bend
      this.aFade.array[i] = c.fade
      this.aCell.array[i] = this.mode === 'wall' && c.cell >= 0 ? c.cell : -1
      i++
    }
    this.mesh.count = i
    this.mesh.instanceMatrix.needsUpdate = true
    this.aFace.needsUpdate = this.aBend.needsUpdate = this.aFade.needsUpdate = this.aCell.needsUpdate = true
  }

  render() {
    const vis = this.cards.filter((c) => c.fade > 0.01 && c.s > 0.01 && c.slot !== this.chosen?.slot)
    vis.sort((p, q) => p.pos.z - q.pos.z)
    const u = this.uniforms, b = this.body
    u.uHere.value = b && u.uHim.value && this.here && (this.mode === 'scroll' || this.mode === 'open') ? 1 : 0
    if (b) u.uHimBox.value.set(b.x + this.shift, b.y, b.w, b.h)
    this.write(vis)
    this.renderer.render(this.scene, this.camera)
  }

  // A device that cannot keep up gets fewer pixels to draw. Twice at most: one that is saving its
  // battery stays slow whatever it draws.
  judge(ms) {
    if (ms > 120 || this.drops > 1) { this.seen = this.slow = 0; return }     // another tab, or a hiccup
    if (ms > 22) this.slow++
    if (++this.seen < 50) return
    if (this.slow > 25) { this.drops++; this.resize() }
    this.seen = this.slow = 0
  }

  /** Something other than a card has changed. */
  wake() { this.rest = 0 }

  /** Turn the fan face down, once. Cards can be taken before it finishes. */
  turnOver() { if (this.turnT < 0) this.turnT = 0 }

  start() {
    if (this.running) return
    this.running = true
    this.wake()
    let last = performance.now()
    const loop = (now) => {
      if (!this.running) return
      const ms = now - last
      last = now
      this.update(Math.min(0.05, ms / 1000))
      if (this.rest < 1.5) { this.render(); if (this.mode !== 'wait') this.judge(ms) }      // a picture that stands still is not drawn again
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }
}

const E = new THREE.Euler()
const Q = new THREE.Quaternion()
const X = new THREE.Vector3(1, 0, 0)
const Z = new THREE.Vector3(0, 0, 1)
const S = new THREE.Vector3()
const M = new THREE.Matrix4()
const pose = () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), s: 1, bend: 0, fade: 1 })
const A = pose()
const B = pose()
