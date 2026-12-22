import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)

/** The three slanted bars of the Eversle mark as flat geometry, 1 unit wide. */
export function markGeometries(depth = 0.02) {
  const bars = [
    [[72, 0], [197, 0], [180, 34], [55, 34]],
    [[44, 55], [128, 55], [111, 89], [27, 89]],
    [[17, 110], [142, 110], [125, 144], [0, 144]],
  ]
  return bars.map(points => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2((x - 98.5) / 197, (72 - y) / 197)))
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  })
}

export function makeMark({ outer, inner, size = 1, depth = 0.02 }) {
  const group = new THREE.Group()
  markGeometries(depth).forEach((geo, i) => group.add(new THREE.Mesh(geo, i === 1 ? inner : outer)))
  group.scale.setScalar(size)
  return group
}

function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}

function moon(radius) {
  const geo = new THREE.IcosahedronGeometry(radius, 40)
  const craters = Array.from({ length: 34 }, (_, i) => ({
    c: V(hash(i, 1, 2) - 0.5, hash(i, 5, 3) - 0.5, hash(i, 9, 4) - 0.5).normalize(),
    r: 0.1 + hash(i, 3, 7) ** 2 * 0.3,
  }))
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize()
    let h = 0
    for (const { c, r } of craters) {
      const d = v.distanceTo(c) / r
      if (d < 1) h -= (1 - d * d) * r * 0.2
      else if (d < 1.35) h += (1 - Math.abs(d - 1.15) / 0.2) * r * 0.05
    }
    h += (Math.sin(v.x * 21 + v.y * 13) * Math.sin(v.z * 17 + v.y * 9)) * 0.006
    v.multiplyScalar(radius * (1 + h))
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#cfc7ea', roughness: 0.95 }))
}

export function makeAstronaut() {
  const root = new THREE.Group()
  const suit = new THREE.MeshPhysicalMaterial({ color: '#5b3df6', roughness: 0.62, sheen: 1, sheenColor: '#b9adff', sheenRoughness: 0.45 })
  const suitDark = new THREE.MeshPhysicalMaterial({ color: '#3a22c4', roughness: 0.7, sheen: 0.6, sheenColor: '#8b7bff' })
  const white = new THREE.MeshPhysicalMaterial({ color: '#f7f5ff', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 })
  const ink = new THREE.MeshStandardMaterial({ color: '#15151f', roughness: 0.45 })
  const metal = new THREE.MeshStandardMaterial({ color: '#c9c6d8', roughness: 0.28, metalness: 0.9 })
  const visorMat = new THREE.MeshPhysicalMaterial({ color: '#07070d', roughness: 0.06, metalness: 0.55, clearcoat: 1, envMapIntensity: 1.7 })
  const soft = new THREE.MeshStandardMaterial({ color: '#8b7bff', roughness: 0.5 })

  const add = (geo, mat, parent, p, r, s) => {
    const m = new THREE.Mesh(geo, mat)
    if (p) m.position.set(...p)
    if (r) m.rotation.set(...r)
    if (s) m.scale.set(...s)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  // A padded sleeve: a capsule with soft rings that read as fabric folds.
  const limb = (a, b, r0, mat, parent, folds = 4) => {
    const dir = b.clone().sub(a)
    const len = dir.length()
    const g = new THREE.Group()
    g.position.copy(a).addScaledVector(dir, 0.5)
    g.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
    add(new THREE.CapsuleGeometry(r0, len, 10, 28), mat, g)
    for (let i = 0; i < folds; i++) {
      const y = (i / (folds - 1) - 0.5) * len * 0.92
      add(new THREE.TorusGeometry(r0 * 0.92, r0 * 0.19, 12, 32), mat, g, [0, y, 0], [Math.PI / 2 + (hash(i, r0, len) - 0.5) * 0.35, 0, 0])
    }
    parent.add(g)
    return g
  }
  const cuff = (a, dir, r, mat, parent) => {
    const m = add(new THREE.TorusGeometry(r, r * 0.22, 12, 32), mat, parent, a.toArray())
    m.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize())
    return m
  }

  const ball = moon(1.5)
  ball.position.set(0, -1.72, -0.05)
  ball.receiveShadow = true
  root.add(ball)

  const body = new THREE.Group()
  root.add(body)

  // Seat, torso, belt
  add(new THREE.SphereGeometry(0.46, 32, 24), suit, body, [0, 0.04, 0], null, [1.08, 0.78, 0.98])
  const torso = new THREE.Group()
  torso.position.set(0, 0.1, 0)
  torso.rotation.x = 0.2
  body.add(torso)
  add(new THREE.CapsuleGeometry(0.42, 0.42, 14, 36), suit, torso, [0, 0.5, 0], null, [1.06, 1, 0.88])
  add(new THREE.TorusGeometry(0.4, 0.055, 12, 40), ink, torso, [0, 0.14, 0], [Math.PI / 2, 0, 0], [1.08, 0.92, 1])
  add(new RoundedBoxGeometry(0.44, 0.3, 0.16, 5, 0.05), white, torso, [0, 0.5, 0.36])
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 20), soft, torso, [-0.12, 0.53, 0.45], [Math.PI / 2, 0, 0])
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 20), ink, torso, [0, 0.53, 0.45], [Math.PI / 2, 0, 0])
  add(new RoundedBoxGeometry(0.13, 0.05, 0.04, 3, 0.012), ink, torso, [0.12, 0.44, 0.45])
  // Straps and backpack
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.4, 0.045, 10, 30, Math.PI), ink, torso, [s * 0.27, 0.55, 0], [0, Math.PI / 2, 0], [0.98, 1, 1])
  add(new RoundedBoxGeometry(0.86, 1.02, 0.42, 6, 0.12), white, torso, [0, 0.56, -0.5])
  add(new RoundedBoxGeometry(0.62, 0.3, 0.12, 5, 0.05), suitDark, torso, [0, 0.36, -0.7])
  for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.1, 0.56, 8, 20), metal, torso, [s * 0.47, 0.56, -0.52])
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), ink, torso, [0.3, 1.24, -0.55])
  add(new THREE.SphereGeometry(0.035, 16, 12), soft, torso, [0.3, 1.46, -0.55])

  // Head
  const head = new THREE.Group()
  head.position.set(0, 1.12, 0.07)
  torso.add(head)
  add(new THREE.TorusGeometry(0.29, 0.07, 14, 40), metal, head, [0, 0, 0], [Math.PI / 2, 0, 0])
  add(new THREE.SphereGeometry(0.46, 48, 36), white, head, [0, 0.36, 0], null, [1, 0.97, 1])
  add(new THREE.SphereGeometry(0.4, 48, 36), visorMat, head, [0, 0.35, 0.13], null, [0.96, 0.8, 0.94])
  add(new THREE.TorusGeometry(0.352, 0.036, 14, 60), ink, head, [0, 0.355, 0.255], null, [1.02, 0.84, 1])
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 28), suit, head, [s * 0.46, 0.34, -0.02], [0, 0, Math.PI / 2])
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 24), metal, head, [s * 0.48, 0.34, -0.02], [0, 0, Math.PI / 2])
  }
  add(new RoundedBoxGeometry(0.13, 0.07, 0.5, 4, 0.03), suit, head, [0, 0.79, -0.03], [0.05, 0, 0])

  // Legs, bent over the moon
  for (const s of [-1, 1]) {
    const hip = V(s * 0.23, 0, 0.12), knee = V(s * 0.31, 0.03, 0.88), ankle = V(s * 0.29, -0.72, 1.06)
    limb(hip, knee, 0.215, suit, body, 5)
    limb(knee, ankle, 0.185, suit, body, 5)
    add(new THREE.SphereGeometry(0.17, 24, 18), white, body, [s * 0.31, 0.09, 1.0], [0.6, 0, 0], [0.95, 1, 0.55])
    cuff(ankle, V(0, -1, 0.2), 0.17, ink, body)
    add(new RoundedBoxGeometry(0.3, 0.25, 0.52, 6, 0.11), white, body, [s * 0.29, -0.89, 1.17], [0.12, 0, 0])
    add(new RoundedBoxGeometry(0.32, 0.08, 0.55, 4, 0.035), ink, body, [s * 0.29, -1.0, 1.17], [0.12, 0, 0])
  }

  // Laptop
  const laptop = new THREE.Group()
  laptop.position.set(0, 0.29, 0.72)
  body.add(laptop)
  add(new RoundedBoxGeometry(0.98, 0.045, 0.64, 4, 0.02), metal, laptop)
  add(new RoundedBoxGeometry(0.86, 0.012, 0.3, 2, 0.005), ink, laptop, [0, 0.026, -0.05])
  const lid = new THREE.Group()
  lid.position.set(0, 0.02, 0.32)
  lid.rotation.x = 0.36
  laptop.add(lid)
  add(new RoundedBoxGeometry(0.98, 0.64, 0.035, 4, 0.016), metal, lid, [0, 0.32, 0])
  add(new THREE.PlaneGeometry(0.9, 0.56), new THREE.MeshBasicMaterial({ color: '#cfc6ff' }), lid, [0, 0.32, -0.02], [0, Math.PI, 0])
  const mark = makeMark({ outer: ink, inner: suit, size: 0.24, depth: 0.03 })
  mark.position.set(0, 0.32, 0.016)
  lid.add(mark)

  // Arms
  const hands = []
  for (const s of [-1, 1]) {
    const arm = new THREE.Group()
    body.add(arm)
    const shoulder = V(s * 0.47, 0.88, 0.2), elbow = V(s * 0.63, 0.42, 0.32), wrist = V(s * 0.29, 0.42, 0.6)
    add(new THREE.SphereGeometry(0.21, 28, 20), suit, arm, shoulder.toArray())
    limb(shoulder, elbow, 0.165, suit, arm, 4)
    limb(elbow, wrist, 0.145, suit, arm, 4)
    cuff(wrist, wrist.clone().sub(elbow), 0.135, ink, arm)
    const hand = new THREE.Group()
    hand.position.set(s * 0.21, 0.41, 0.66)
    arm.add(hand)
    add(new THREE.SphereGeometry(0.13, 24, 18), white, hand, null, null, [1, 0.72, 1.1])
    for (let f = 0; f < 4; f++) add(new THREE.CapsuleGeometry(0.03, 0.08, 6, 12), white, hand, [(f - 1.5) * 0.058, -0.03, 0.13], [1.25, 0, 0])
    hands.push(hand)
  }

  const update = (t, look) => {
    body.position.y = Math.sin(t * 1.1) * 0.012
    torso.rotation.x = 0.2 + Math.sin(t * 1.1) * 0.012
    head.rotation.x = 0.2 + look.y * 0.16 + Math.sin(t * 0.7) * 0.03
    head.rotation.y = look.x * 0.4 + Math.sin(t * 0.43) * 0.06
    const typing = Math.sin(t * 0.5) > -0.55 ? 1 : 0.1
    hands.forEach((h, i) => {
      h.position.y = 0.41 + Math.max(0, Math.sin(t * 9 + i * 2.2)) * 0.028 * typing
      h.rotation.z = Math.sin(t * 5 + i) * 0.05 * typing
    })
  }
  return { root, update }
}
