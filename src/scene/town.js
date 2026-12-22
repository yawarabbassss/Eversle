import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeMark } from './astronaut.js'

// The street runs along z. The shop sits on the left (x < 0) with its door facing the road.
export const SHOP = { x: -8, z: -8, w: 11, d: 13, h: 7.4 }
export const PHONE = new THREE.Vector3(-15.2, 1.79, -7.7)

const rand = (seed => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
})(4242)
const pick = list => list[Math.floor(rand() * list.length)]

/** Collects thousands of simple parts, then draws each kind in a few calls: one per stretch of street, so what is off screen is skipped. */
class Batch {
  constructor(geometry, material, { cast = true, receive = true } = {}) {
    Object.assign(this, { geometry, material, cast, receive, items: [] })
  }
  add(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    this.items.push([x, y, z, sx, sy, sz, color, rx, ry, rz])
  }
  build(scene) {
    const o = new THREE.Object3D(), c = new THREE.Color(), stretches = new Map()
    for (const item of this.items) {
      const k = Math.max(-3, Math.min(1, Math.floor((item[2] + 24) / 32)))
      stretches.has(k) ? stretches.get(k).push(item) : stretches.set(k, [item])
    }
    for (const items of stretches.values()) {
      const mesh = new THREE.InstancedMesh(this.geometry, this.material, items.length)
      items.forEach(([x, y, z, sx, sy, sz, color, rx, ry, rz], i) => {
        o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(color))
      })
      mesh.castShadow = this.cast; mesh.receiveShadow = this.receive
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }
  }
}

function archGeometry() {
  const s = new THREE.Shape()
  s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(0.5, 0.18)
  s.absellipse(0, 0.18, 0.5, 0.32, 0, Math.PI, false); s.lineTo(-0.5, -0.5)
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.5)
}

function leafGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 3)
  const p = geo.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 + Math.sin(v.x * 7.1 + v.y * 5.3) * 0.08 + Math.sin(v.z * 9.7 + v.x * 6.1) * 0.08
    p.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  geo.computeVertexNormals()
  return geo
}

function phoneScreen() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 1060
  const g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, 300, 1060)
  bg.addColorStop(0, '#8b7bff'); bg.addColorStop(0.55, '#5b3df6'); bg.addColorStop(1, '#2a14a8')
  g.fillStyle = bg; g.fillRect(0, 0, 512, 1060)
  g.textAlign = 'center'; g.fillStyle = '#fff'
  g.font = '800 120px "Plus Jakarta Sans Variable", sans-serif'; g.fillText('9:41', 256, 240)
  g.font = '600 30px "Plus Jakarta Sans Variable", sans-serif'; g.fillText('Tuesday', 256, 120)
  g.textAlign = 'left'
  const notes = [['Incoming call', 'New customer'], ['Booking', 'Thursday, 10:30'], ['New enquiry', 'Can you quote this?'], ['Website form', 'Name, number, job']]
  const icons = [
    'M5 4h4l1.5 5-2.5 1.5a11 11 0 0 0 5.5 5.5L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.500 1.500A15.500 15.500 0 0 1 3.500 5.500 1.500 1.500 0 0 1 5 4',
    'M4 7h16v13H4zM4 11h16M8 4v5M16 4v5', 'M4 5h16v11h-9l-5 4v-4H4z', 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  ]
  notes.forEach(([a, b], i) => {
    const y = 350 + i * 158
    g.fillStyle = 'rgba(255,255,255,.94)'; g.beginPath(); g.roundRect(28, y, 456, 136, 34); g.fill()
    g.fillStyle = i ? '#0b0b14' : '#5b3df6'; g.beginPath(); g.roundRect(52, y + 32, 72, 72, 20); g.fill()
    g.save(); g.translate(68, y + 48); g.scale(1.667, 1.667); g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = g.lineCap = 'round'; g.stroke(new Path2D(icons[i])); g.restore()
    g.fillStyle = '#0b0b14'; g.font = '800 31px "Plus Jakarta Sans Variable", sans-serif'; g.fillText(a, 148, y + 62)
    g.fillStyle = '#4a4860'; g.font = '500 27px "Plus Jakarta Sans Variable", sans-serif'; g.fillText(b, 148, y + 101)
  })
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  return tex
}

export function makeTown({ shadowSize }) {
  const scene = new THREE.Scene()
  const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o })
  const matte = new THREE.MeshLambertMaterial()
  const box = new Batch(new THREE.BoxGeometry(1, 1, 1), matte)
  const glass = new Batch(new THREE.BoxGeometry(1, 1, 1), std({ roughness: 0.12, metalness: 0.35 }), { cast: false })
  const glow = new Batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), { cast: false, receive: false })
  const arch = new Batch(archGeometry(), matte, { cast: false })
  const archGlass = new Batch(archGeometry(), std({ roughness: 0.12, metalness: 0.35 }), { cast: false })
  const cyl = new Batch(new THREE.CylinderGeometry(0.5, 0.5, 1, 14), matte)
  const leaf = new Batch(leafGeometry(), matte)
  const soft = new Batch(new RoundedBoxGeometry(1, 1, 1, 2, 0.16), std({ roughness: 0.35, metalness: 0.15 }))
  const ball = new Batch(new THREE.SphereGeometry(0.5, 16, 10), matte)
  const caps = new Batch(new THREE.CapsuleGeometry(0.5, 1, 4, 10), matte)

  const walls = ['#f3ecff', '#d8cdf6', '#f7efe6', '#c3b5ef', '#ead9cb', '#a897e6', '#e7dfff', '#8a78dc', '#d9b9ae', '#b98f98']
  const awnings = ['#5b3df6', '#15151f', '#8b7bff', '#f1eeff', '#d98a6a', '#3a22c4']

  // Ground, road, pavements, markings
  box.add(0, -0.35, -30, 320, 0.5, 320, '#bdb2e6')
  box.add(0, -0.06, -30, 9.4, 0.12, 260, '#4b4763')
  for (const s of [-1, 1]) {
    box.add(s * 6.35, 0, -30, 3.3, 0.24, 260, '#e4dcf4')
    box.add(s * 4.72, 0.02, -30, 0.2, 0.26, 260, '#cfc4ea')
    for (let z = 60; z > -150; z -= 2.2) box.add(s * 6.35, 0.122, z, 3.2, 0.004, 0.035, '#b9acdc')
  }
  for (let z = 58; z > -150; z -= 4.2) box.add(0, 0.005, z, 0.14, 0.01, 2.2, '#f4e6b8')
  for (const z of [22, -26]) for (let i = 0; i < 9; i++) box.add(-3.9 + i * 0.98, 0.006, z, 0.55, 0.012, 3, '#eae4f8')
  for (let z = 50; z > -140; z -= 6.4) for (const s of [-1, 1]) box.add(s * 3.7, 0.005, z, 1.7, 0.01, 0.09, '#cbc3e2')

  function facade(side, z, w, h, d, color) {
    // front face lies on x = side * 8, looking at the road
    const fx = side * 8, cx = side * (8 + d / 2), trim = '#fbf8ff'
    const f = (dx, y, dz, tx, ty, tz, col, b = box) => b.add(fx - side * dx, y, z + dz, tx, ty, tz, col)
    box.add(cx, h / 2, z, d, h, w, color)
    // parapet and roof deck
    for (const e of [-1, 1]) box.add(cx, h + 0.25, z + e * (w / 2 - 0.12), d, 0.5, 0.24, color)
    box.add(side * (8 + d - 0.12), h + 0.25, z, 0.24, 0.5, w, color)
    box.add(side * 8.12, h + 0.32, z, 0.24, 0.64, w, color)
    box.add(cx, h + 0.03, z, d - 0.4, 0.06, w - 0.4, pick(['#8d86a8', '#6e678a', '#b4acd0']))
    if (rand() > 0.35) box.add(cx + side * rand() * 2, h + 0.6, z + (rand() - 0.5) * w * 0.5, 1.7, 1.1, 1.5, '#a8a1c0')
    if (rand() > 0.5) cyl.add(cx, h + 0.7, z + (rand() - 0.5) * w * 0.6, 0.4, 1.3, 0.4, '#d9d4e6')
    // cornice
    f(0.18, h + 0.62, 0, 0.62, 0.18, w + 0.24, trim)
    f(0.1, h + 0.4, 0, 0.4, 0.26, w + 0.1, trim)
    for (let k = -w / 2 + 0.4; k < w / 2; k += 0.62) f(0.13, h + 0.18, k, 0.26, 0.24, 0.18, trim)
    // storefront
    const base = 3.5
    f(0.05, base + 0.05, 0, 0.3, 0.2, w, trim)
    f(0.06, base - 0.42, 0, 0.16, 0.66, w - 0.5, pick(['#15151f', '#2b2550', '#5b3df6', '#f5f1ff', '#3b2f6e']))
    const bays = Math.max(2, Math.round(w / 2.7)), bw = (w - 0.6) / bays, door = Math.floor(rand() * bays)
    for (let i = 0; i < bays; i++) {
      const dz = -w / 2 + 0.3 + bw * (i + 0.5), lit = rand() > 0.35
      f(0.02, i === door ? 1.45 : 1.68, dz, 0.1, i === door ? 2.7 : 2.1, bw - 0.36, lit ? '#ffdca6' : '#352f55', lit ? glow : glass)
      f(0.08, 1.5, dz - bw / 2, 0.22, 2.9, 0.2, trim)
      if (i !== door) { f(0.1, 0.42, dz, 0.24, 0.6, bw - 0.2, color); f(0.09, 1.7, dz, 0.14, 2.1, 0.06, trim) }
      else { f(0.09, 1.45, dz, 0.12, 2.7, 0.06, trim); f(0.12, 1.4, dz + 0.18, 0.1, 0.5, 0.05, '#15151f') }
    }
    f(0.08, 1.5, w / 2 - 0.2, 0.22, 2.9, 0.2, trim)
    // awning, in stripes
    if (rand() > 0.22) {
      const col = pick(awnings), n = Math.round((w - 0.8) / 0.5), sw = (w - 0.8) / n
      for (let i = 0; i < n; i++) {
        const dz = -w / 2 + 0.4 + sw * (i + 0.5), c = i % 2 ? '#faf7ff' : col
        box.add(fx - side * 0.75, 2.78, z + dz, 1.65, 0.07, sw, c, 0, 0, side * 0.42)
        f(1.49, 2.32, dz, 0.05, 0.28, sw, c)
      }
    }
    // upper windows
    const floors = Math.floor((h - base - 0.7) / 2.7), arched = rand() > 0.45
    const cols = Math.max(2, Math.round(w / 2.1)), step = (w - 0.8) / cols
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < cols; i++) {
      const y = base + 1.65 + fl * 2.7, dz = -w / 2 + 0.4 + step * (i + 0.5), lit = rand() > 0.72, ry = Math.PI / 2
      if (arched) {
        arch.add(fx - side * 0.05, y, z + dz, 1.28, 2.05, 0.2, trim, 0, ry)
        archGlass.add(fx - side * 0.1, y, z + dz, 0.98, 1.78, 0.2, lit ? '#ffe0ae' : '#4a4378', 0, ry)
        f(0.21, y - 0.12, dz, 0.04, 1.5, 0.06, trim)
      } else {
        f(0.05, y, dz, 0.2, 1.9, 1.24, trim)
        f(0.1, y, dz, 0.2, 1.64, 0.98, lit ? '#ffe0ae' : '#4a4378', glass)
        f(0.21, y, dz, 0.04, 1.64, 0.06, trim)
      }
      f(0.21, y - 0.05, dz, 0.04, 0.06, 0.98, trim)
      f(0.15, y - 1.06, dz, 0.42, 0.13, 1.5, trim)
    }
  }

  // Two rows of buildings; a gap is left for the shop
  for (const side of [-1, 1]) {
    let z = 48
    while (z > -120) {
      let w = 8 + rand() * 5
      if (side < 0) {
        const top = SHOP.z + SHOP.w / 2, bottom = SHOP.z - SHOP.w / 2
        if (z > top && z - w < top + 6) w = z - top
        if (Math.abs(z - top) < 0.01) { z = bottom; continue }
      }
      facade(side, z - w / 2, w - 0.12, 7.2 + Math.floor(rand() * 3) * 2.7 + rand() * 0.8, 12 + rand() * 4, pick(walls))
      z -= w
    }
  }
  // Second blocks behind the rows
  for (let i = 0; i < 90; i++) {
    const s = rand() > 0.5 ? 1 : -1, h = 4 + rand() * 8, w = 7 + rand() * 7
    const x = s * (32 + rand() * 55), z = 45 - rand() * 170
    box.add(x, h / 2, z, w, h, w * 0.9, pick(walls))
    box.add(x, h + 0.15, z, w + 0.4, 0.3, w * 0.9 + 0.4, '#f6f2ff')
  }

  // Trees
  const greens = ['#7a66e0', '#9b8bf0', '#6450cc', '#b7a9f7', '#8d7be8', '#d7a7c4']
  const tree = (x, z, s) => {
    cyl.add(x, s * 1.1, z, 0.2 * s, s * 2.2, 0.2 * s, '#5a4a5e')
    const c = pick(greens)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = i ? 0.62 * s : 0
      const k = (0.62 + rand() * 0.35) * s
      leaf.add(x + Math.cos(a) * r, s * (2.6 + rand() * 0.9), z + Math.sin(a) * r, k, k * 0.92, k, i % 3 ? c : pick(greens), rand() * 3, rand() * 3)
    }
  }
  for (let z = 42; z > -110; z -= 9.5) for (const s of [-1, 1]) {
    if (s < 0 && Math.abs(z - SHOP.z) < 6.5) continue
    tree(s * 5.6, z + rand() * 1.5, 1.05 + rand() * 0.35)
    box.add(s * 5.6, 0.14, z + 0.6, 1.3, 0.05, 1.3, '#8f84b0')
  }
  for (let i = 0; i < 130; i++) tree((rand() > 0.5 ? 1 : -1) * (26 + rand() * 80), 50 - rand() * 190, 1.6 + rand() * 1.8)

  // Street lamps
  for (let z = 37; z > -110; z -= 19) for (const s of [-1, 1]) {
    if (s < 0 && Math.abs(z - SHOP.z) < 5) continue
    cyl.add(s * 5.1, 2.1, z, 0.12, 4.2, 0.12, '#15151f')
    cyl.add(s * 5.1, 0.3, z, 0.32, 0.5, 0.32, '#15151f')
    ball.add(s * 5.1, 4.35, z, 0.5, 0.6, 0.5, '#fff3d6')
  }

  // Cars
  const car = (x, z, color, dir) => {
    soft.add(x, 0.62, z, 1.85, 0.62, 4.1, color)
    soft.add(x, 1.14, z - dir * 0.15, 1.6, 0.68, 2.2, color)
    soft.add(x, 1.16, z - dir * 0.15, 1.64, 0.46, 1.9, '#1d1a33')
    soft.add(x, 1.14, z - dir * 0.15, 1.38, 0.5, 2.26, '#1d1a33')
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      cyl.add(x + a * 0.86, 0.36, z + b * 1.28, 0.7, 0.24, 0.7, '#14131c', 0, 0, Math.PI / 2)
      cyl.add(x + a * 0.9, 0.36, z + b * 1.28, 0.38, 0.22, 0.38, '#d9d6e8', 0, 0, Math.PI / 2)
      glow.add(x + a * 0.62, 0.68, z + b * 2.03, 0.36, 0.14, 0.06, b === dir ? '#fff6dd' : '#ff5a5a')
    }
  }
  const paint = ['#f4f1ff', '#15151f', '#5b3df6', '#8b7bff', '#d8d3ea', '#c9744f', '#2d2850']
  for (let z = 44; z > -110; z -= 6.4) for (const s of [-1, 1]) if (rand() > 0.42 && !(s < 0 && Math.abs(z - SHOP.z) < 9)) car(s * 3.65, z + 3.2, pick(paint), s)
  car(-1.7, 30, '#f7f4ff', 1); car(1.7, -4, '#5b3df6', -1); car(-1.6, -48, '#15151f', 1); car(1.8, -66, '#f4f1ff', -1)

  // People, most of them walking to the shop
  const person = (x, z, color, s = 1) => {
    caps.add(x, 0.95 * s, z, 0.42, 0.52 * s, 0.32, color)
    caps.add(x - 0.09, 0.42 * s, z + 0.08, 0.17, 0.34 * s, 0.17, '#1d1a33', 0.2)
    caps.add(x + 0.09, 0.42 * s, z - 0.08, 0.17, 0.34 * s, 0.17, '#1d1a33', -0.2)
    ball.add(x, 1.68 * s, z, 0.32, 0.36, 0.32, pick(['#e8b99a', '#8c5a3e', '#c98f6b', '#f0cdb2']))
    ball.add(x, 1.75 * s, z - 0.02, 0.35, 0.3, 0.35, pick(['#15151f', '#3a2a24', '#6a4a35']))
  }
  const shirts = ['#5b3df6', '#f7f4ff', '#d98a6a', '#8b7bff', '#15151f']
  for (const [x, z] of [[-6.6, 3.4], [-6.1, 6.2], [-6.9, 9.8], [-6.2, -16.5], [-6.8, -19.6], [6.2, -2], [6.7, 8], [6.3, -14], [-6.4, 19], [6.5, 24], [-6.6, 28], [6.4, -33]]) person(x, z, pick(shirts), 0.94 + rand() * 0.12)

  // Hills
  for (let i = 0; i < 16; i++) ball.add(-150 + i * 20, -7, -150 - (i % 3) * 18, 62, 32 + (i % 4) * 9, 50, pick(['#a99ae4', '#9384d6', '#beb1ee']))

  /* ---------- the shop: hollow, so the camera can fly in ---------- */
  const { x: sx, z: sz, w: sw, d: sd, h: sh } = SHOP
  const cx = sx - sd / 2, white = '#fbf9ff', L = sz - sw / 2, R = sz + sw / 2
  box.add(cx, sh / 2, L + 0.15, sd, sh, 0.3, white)
  box.add(cx, sh / 2, R - 0.15, sd, sh, 0.3, white)
  box.add(sx - sd + 0.15, sh / 2, sz, 0.3, sh, sw, '#e9e2ff')
  box.add(cx, sh, sz, sd, 0.3, sw, white)
  box.add(cx, 4.4, sz, sd - 0.4, 0.2, sw - 0.4, '#f4f0ff')
  box.add(cx, 0.05, sz, sd, 0.16, sw, '#c79f7c')
  for (let i = 0; i < 18; i++) box.add(cx, 0.135, L + 0.5 + i * 0.6, sd - 0.4, 0.01, 0.025, '#a57d5c')
  // front: doorway 3.2 wide, windows either side
  const doorHalf = 1.6
  box.add(sx, 5.4, sz, 0.36, 4, sw, white)
  for (const s of [-1, 1]) {
    const z0 = sz + s * doorHalf, z1 = sz + s * (sw / 2), mid = (z0 + z1) / 2, len = Math.abs(z1 - z0)
    box.add(sx, 0.4, mid, 0.36, 0.8, len, white)
    box.add(sx, 1.7, z0 + s * 0.12, 0.4, 3.4, 0.24, white)
    box.add(sx, 1.7, z1 - s * 0.12, 0.4, 3.4, 0.24, white)
    box.add(sx, 2.1, mid, 0.14, 2.6, 0.08, white)
    box.add(sx + 0.55, 0.55, mid, 0.6, 0.6, len - 0.9, '#5b3df6')
    for (let i = 0; i < 6; i++) leaf.add(sx + 0.55, 1.0 + rand() * 0.2, mid + (i - 2.5) * 0.52, 0.34, 0.36, 0.34, pick(greens))
    for (let i = 0; i < 2; i++) {
      const wz = sz + s * (1.45 + i * 2.35)
      arch.add(sx + 0.17, 5.9, wz, 1.3, 1.9, 0.16, '#e2daff', 0, Math.PI / 2)
      archGlass.add(sx + 0.21, 5.9, wz, 1.0, 1.62, 0.16, '#ffe0ae', 0, Math.PI / 2)
    }
  }
  box.add(sx + 0.2, sh + 0.35, sz, 0.8, 0.22, sw + 0.3, '#5b3df6')
  const n = 22, aw = sw / n
  for (let i = 0; i < n; i++) {
    const dz = L + aw * (i + 0.5), c = i % 2 ? '#ffffff' : '#5b3df6'
    box.add(sx + 0.95, 3.25, dz, 1.95, 0.07, aw, c, 0, 0, -0.38)
    box.add(sx + 1.86, 2.76, dz, 0.05, 0.3, aw, c)
  }
  // fascia sign
  box.add(sx + 0.26, 4.2, sz, 0.18, 1.05, 6.4, '#0b0b14')
  const markWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' }), markSoft = new THREE.MeshBasicMaterial({ color: '#8b7bff' })
  const sign = makeMark({ outer: markWhite, inner: markSoft, size: 1.0, depth: 0.05 })
  sign.position.set(sx + 0.36, 4.2, sz); sign.rotation.y = Math.PI / 2
  scene.add(sign)

  // interior
  const back = sx - sd + 0.3
  for (let r = 0; r < 3; r++) {
    const y = 1.6 + r * 0.95
    box.add(back + 0.32, y, sz, 0.6, 0.08, sw - 2, '#b0825d')
    for (let k = -4; k <= 4; k += 0.42) {
      const t = rand(), z = sz + k
      if (t > 0.72) { cyl.add(back + 0.35, y + 0.17, z, 0.24, 0.26, 0.24, '#f5efff'); leaf.add(back + 0.35, y + 0.42, z, 0.2, 0.22, 0.2, pick(greens)) }
      else if (t > 0.16) box.add(back + 0.35, y + 0.04 + 0.14 + t * 0.22, z, 0.34, 0.28 + t * 0.44, 0.3, pick(['#5b3df6', '#f7f4ff', '#d98a6a', '#8b7bff', '#2b2550', '#f1c98e']))
    }
  }
  box.add(back + 0.35, 0.6, sz, 0.66, 1.1, sw - 2, '#e6dcff')
  // desk
  const px = PHONE.x, pz = PHONE.z, dy = PHONE.y - 0.09
  soft.add(px - 0.1, dy - 0.07, pz, 3.1, 0.15, 5.4, '#c08c61')
  for (let i = -2; i <= 2; i++) box.add(px - 0.1, dy + 0.007, pz + i * 1.02, 2.98, 0.004, 0.014, '#99683f')
  for (const a of [-1, 1]) for (const b of [-1, 1]) box.add(px - 0.1 + a * 1.35, dy / 2, pz + b * 2.45, 0.16, dy - 0.1, 0.16, '#8d623f')
  // desk things
  cyl.add(px - 0.55, dy + 0.18, pz - 1.0, 0.36, 0.36, 0.36, '#fbf9ff'); cyl.add(px - 0.55, dy + 0.355, pz - 1.0, 0.31, 0.02, 0.31, '#4a2c1c')
  soft.add(px - 0.35, dy + 0.05, pz + 1.15, 0.95, 0.09, 0.7, '#5b3df6', 0, 0.35); soft.add(px - 0.35, dy + 0.12, pz + 1.18, 0.85, 0.05, 0.62, '#f8f5ff', 0, 0.2)
  cyl.add(px + 0.3, dy + 0.03, pz + 0.85, 0.045, 0.85, 0.045, '#f0b04a', 1.57, 0, 0.6)
  cyl.add(px - 1.0, dy + 0.2, pz + 0.35, 0.42, 0.4, 0.42, '#d9cfff')
  for (let i = 0; i < 8; i++) leaf.add(px - 1.0 + (rand() - 0.5) * 0.4, dy + 0.55 + rand() * 0.25, pz + 0.35 + (rand() - 0.5) * 0.4, 0.17, 0.2, 0.17, pick(greens))
  // pendant lamps
  for (const k of [-1.6, 1.6]) { cyl.add(px, 3.9, pz + k, 0.02, 0.9, 0.02, '#15151f'); ball.add(px, 3.4, pz + k, 0.55, 0.4, 0.55, '#fff0d0') }

  for (const b of [box, glass, glow, arch, archGlass, cyl, leaf, soft, ball, caps]) b.build(scene)

  // phone
  const phone = new THREE.Group()
  phone.position.copy(PHONE)
  phone.rotation.y = 0.16
  const shell = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.075, 0.5, 6, 0.036), std({ color: '#15151f', roughness: 0.25, metalness: 0.7 }))
  shell.position.y = -0.038; shell.castShadow = true
  const plane = new THREE.PlaneGeometry(0.46, 0.94).rotateX(-Math.PI / 2).rotateY(Math.PI / 2)
  const dark = new THREE.Mesh(plane, new THREE.MeshPhysicalMaterial({ color: '#07070c', roughness: 0.08, clearcoat: 1 }))
  dark.position.y = 0.002
  const ui = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: phoneScreen(), transparent: true, opacity: 0, toneMapped: false }))
  ui.position.y = 0.005
  phone.add(shell, dark, ui)
  scene.add(phone)

  // search pin above the shop
  const pin = new THREE.Group()
  const pinShape = new THREE.Shape()
  pinShape.absarc(0, 0, 1, -0.55, Math.PI + 0.55, false); pinShape.lineTo(0, -1.75); pinShape.closePath()
  const pinMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(pinShape, { depth: 0.34, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 5, curveSegments: 40 }).translate(0, 0, -0.17),
    new THREE.MeshPhysicalMaterial({ color: '#5b3df6', roughness: 0.3, clearcoat: 1, emissive: '#2a12b8', emissiveIntensity: 0.5 }))
  pinMesh.castShadow = true
  pin.add(pinMesh)
  const pm = makeMark({ outer: markWhite, inner: new THREE.MeshBasicMaterial({ color: '#0b0b14' }), size: 1.15, depth: 0.04 })
  pm.position.z = 0.27
  pin.add(pm)
  pin.position.set(sx - 1.6, sh + 3.6, sz)
  scene.add(pin)

  // light
  const sun = new THREE.DirectionalLight('#ffd9ae', 3.4)
  sun.position.set(46, 44, 26); sun.target.position.set(-2, 0, -18)
  sun.castShadow = true
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 1, far: 190 })
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3
  scene.add(sun, sun.target, new THREE.HemisphereLight('#d9d0ff', '#8f7fc4', 2.05))
  const room = new THREE.PointLight('#ffd6a3', 26, 13, 1.7)
  room.position.set(px + 0.6, 3.5, pz + 0.4)
  const screenLight = new THREE.PointLight('#a795ff', 0, 3.4, 1.6)
  screenLight.position.set(px, PHONE.y + 0.5, pz)
  scene.add(room, screenLight)

  scene.fog = new THREE.Fog('#d9cff6', 60, 185)
  scene.background = new THREE.Color('#dcd3f8')

  return {
    scene,
    update(t, cam, lit) {
      pin.position.y = sh + 3.6 + Math.sin(t * 1.6) * 0.22
      pin.rotation.y = Math.atan2(cam.position.x - pin.position.x, cam.position.z - pin.position.z)
      const buzz = lit > 0.05 && lit < 0.98 ? Math.sin(t * 60) * 0.006 * (Math.sin(t * 5) > 0 ? 1 : 0) : 0
      phone.position.z = PHONE.z + buzz
      ui.material.opacity = lit
      screenLight.intensity = lit * 5
    },
  }
}
