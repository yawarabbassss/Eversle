import * as THREE from 'three'
import { makeAstronaut } from './astronaut.js'
import { makePlanet } from './planet.js'
import { makeTown, PHONE, SHOP } from './town.js'

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const range = (x, a, b) => clamp((x - a) / (b - a))
const smooth = x => x * x * (3 - 2 * x)
const lerp = (a, b, t) => a + (b - a) * t

/** One shot, cut into chapters of the scroll (0 to 1). main.js times the captions to the same marks. */
export const CUES = { heroOut: 0.13, planet: [0.13, 0.4], town: [0.4, 1], enter: 0.74, ring: 0.86, white: 0.955 }

const P = PHONE, S = SHOP
// t, camera position, point it looks at
const SHOTS = [
  [0.40, [15, 33, 40], [-1, 0, -14]],
  [0.52, [8, 19, 27], [-2, 1, -14]],
  [0.62, [3.4, 7.5, 12], [-6, 3.2, -10]],
  [0.70, [2.6, 2.9, S.z + 1.6], [S.x, 2.6, S.z]],
  [0.76, [-6.2, 2.45, S.z + 0.3], [P.x, 2.1, P.z]],
  [0.83, [P.x + 2.5, 3.05, P.z + 0.55], [P.x - 0.15, P.y, P.z - 0.1]],
  [0.92, [P.x + 1.25, 2.95, P.z + 0.2], [P.x, P.y, P.z]],
  [1.00, [P.x + 0.12, 2.2, P.z], [P.x, P.y, P.z]],
]

function shotAt(t, out, look) {
  let i = 0
  while (i < SHOTS.length - 2 && t > SHOTS[i + 1][0]) i++
  const p0 = SHOTS[Math.max(0, i - 1)], p1 = SHOTS[i], p2 = SHOTS[i + 1], p3 = SHOTS[Math.min(SHOTS.length - 1, i + 2)]
  const h = p2[0] - p1[0], u = clamp((t - p1[0]) / h), u2 = u * u, u3 = u2 * u
  for (const [k, target] of [[1, out], [2, look]]) {
    const v = [0, 1, 2].map(a => {
      const m1 = i === 0 ? 0 : (p2[k][a] - p0[k][a]) / (p2[0] - p0[0])
      const m2 = i === SHOTS.length - 2 ? 0 : (p3[k][a] - p1[k][a]) / (p3[0] - p1[0])
      return (2 * u3 - 3 * u2 + 1) * p1[k][a] + (u3 - 2 * u2 + u) * h * m1 + (-2 * u3 + 3 * u2) * p2[k][a] + (u3 - u2) * h * m2
    })
    target.set(...v)
  }
}

// Cloud noise read from a small random volume: far quicker to compile and run than hashing in the shader
const NOISE = /* glsl */ `uniform highp sampler3D rnd;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return texture(rnd,(i+f+.5)/32.).r;}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+vec3(3.1,1.7,2.3);a*=.5;}return s;}
`
function randomVolume() {
  const data = new Uint8Array(32 ** 3)
  let seed = 7
  for (let i = 0; i < data.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; data[i] = seed >>> 24 }
  const tex = new THREE.Data3DTexture(data, 32, 32, 32)
  tex.format = THREE.RedFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.needsUpdate = true
  return tex
}

/** A plain studio for reflections: bright ceiling panels in a pale room */
function studio() {
  const scene = new THREE.Scene(), box = new THREE.BoxGeometry()
  const add = (color, level, pos, size, side = THREE.FrontSide) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(level), side }))
    m.position.set(...pos); m.scale.set(...size); scene.add(m)
  }
  add('#cfc8e8', 0.85, [0, 0, 0], [20, 12, 20], THREE.BackSide)
  add('#6f66a0', 0.6, [0, -5.9, 0], [19, 0.1, 19])
  add('#ffffff', 16, [-4, 5.8, 3], [5, 0.1, 3]); add('#ffffff', 12, [5, 5.8, -4], [3, 0.1, 5])
  add('#ffffff', 14, [-9.8, 1.5, 2], [0.1, 5, 2.4]); add('#e8e2ff', 10, [9.8, 1, -2], [0.1, 6, 2]); add('#ffffff', 9, [2, 2, 9.8], [5, 2.4, 0.1])
  return scene
}

const QUAD_VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,Z,1.);}'

export async function createFilm(canvas) {
  const mobile = matchMedia('(max-width: 800px), (pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  let dpr = Math.min(devicePixelRatio, mobile ? 1.5 : 1.75)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(studio(), 0.03).texture

  // Skies and clouds are soft, so their noise is drawn small and scaled up: a fraction of the GPU work
  const flat = new THREE.Camera(), rnd = { value: randomVolume() }
  function soft(width, fragmentShader, uniforms) {
    const target = new THREE.WebGLRenderTarget(width, width / 1.6, { depthBuffer: false })
    const scene = new THREE.Scene()
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...uniforms, rnd }, vertexShader: QUAD_VS.replace('Z', '0.'), fragmentShader }))
    quad.frustumCulled = false; scene.add(quad)
    return { map: target.texture, scene, draw() { renderer.setRenderTarget(target); renderer.render(scene, flat); renderer.setRenderTarget(null) } }
  }

  /* sky shared by the hero and the planet */
  const skyU = { t: { value: 0 }, aspect: { value: 1 }, lift: { value: 0 } }
  const skySoft = soft(560, /* glsl */ `varying vec2 vUv;uniform float t,aspect,lift;${NOISE}
    void main(){
      vec2 p=vec2((vUv.x-.5)*aspect,vUv.y+lift);
      vec3 q=vec3(p*1.5,t*.012);
      float w=fbm(q*1.3+4.);
      float c=fbm(q*1.6+vec3(w*1.6,w*1.1,0.));
      vec3 col=mix(vec3(.735,.70,.935),vec3(.985,.975,1.),smoothstep(.34,.63,c));
      col=mix(col,vec3(.62,.56,.93),smoothstep(.5,.24,c)*.55);
      gl_FragColor=vec4(col,1.);
    }`, skyU)
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { ...skyU, map: { value: skySoft.map } },
    vertexShader: QUAD_VS.replace('Z', '1.'),
    fragmentShader: /* glsl */ `varying vec2 vUv;uniform sampler2D map;uniform float t,aspect,lift;
    float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    void main(){
      vec3 col=texture2D(map,vUv).rgb;
      vec2 g=vec2((vUv.x-.5)*aspect,vUv.y+lift)*34.;vec2 id=floor(g);float r=h2(id);
      float star=step(.972,r)*smoothstep(.13*r,0.,length(fract(g)-.5));
      col+=star*(.55+.45*sin(t*1.5+r*400.))*smoothstep(.45,.8,vUv.y);
      col=mix(col,vec3(.984,.98,1.),smoothstep(.62,.12,vUv.y));
      gl_FragColor=vec4(col,1.);
    }`,
  }))
  sky.frustumCulled = false; sky.renderOrder = -10

  /* clouds the camera flies through, the hero's ground haze and the final white-out */
  const vu = { t: { value: 0 }, aspect: { value: 1 }, amount: { value: 0 }, zoom: { value: 1 }, haze: { value: 1 }, white: { value: 0 } }
  const veilSoft = soft(480, /* glsl */ `varying vec2 vUv;uniform float t,aspect,amount,zoom;${NOISE}
    void main(){
      vec2 p=(vUv-.5)*vec2(aspect,1.);
      vec3 q=vec3(p*2.6/zoom,t*.03);
      float w=fbm(q+2.);
      float c=fbm(q*1.4+vec3(w*1.7,w*1.3,1.));
      float a=smoothstep(1.-amount*1.15,1.45-amount*1.2,c+.32*(1.-length(p)*.35)+amount*.12);
      gl_FragColor=vec4(mix(vec3(.80,.765,.965),vec3(.99,.985,1.),smoothstep(.28,.62,c)),a);
    }`, vu)
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { ...vu, map: { value: veilSoft.map } },
    vertexShader: QUAD_VS.replace('Z', '0.'),
    fragmentShader: /* glsl */ `varying vec2 vUv;uniform sampler2D map;uniform float amount,haze,white;
    void main(){
      vec4 s=texture2D(map,vUv);
      float a=amount>.001?s.a:0.;vec3 col=amount>.001?s.rgb:vec3(.984,.98,1.);
      float g=haze*smoothstep(.37,.13,vUv.y);
      a=1.-(1.-a)*(1.-g);
      col=mix(col,vec3(.984,.98,1.),max(g,white));a=max(a,white);
      gl_FragColor=vec4(col,a);
    }`,
  }))
  veil.frustumCulled = false
  const veilScene = new THREE.Scene(); veilScene.add(veil)

  /* hero */
  const hero = new THREE.Scene()
  hero.environment = env; hero.environmentIntensity = 0.55
  const astro = makeAstronaut()
  astro.root.rotation.y = 0.72
  hero.add(astro.root, new THREE.HemisphereLight('#f4f0ff', '#8b7bff', 1.1))
  const key = new THREE.DirectionalLight('#fff4e6', 3)
  key.position.set(-3.5, 6, 5); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.normalBias = 0.03
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 16 })
  const rim = new THREE.DirectionalLight('#b9adff', 2.2); rim.position.set(5, 3, -4)
  hero.add(key, rim)
  const heroCam = new THREE.PerspectiveCamera(26, 1, 0.1, 60)

  /* planet */
  const space = new THREE.Scene()
  const globe = await makePlanet(renderer, mobile ? 2048 : 4096)
  space.add(globe.group)
  const spaceCam = new THREE.PerspectiveCamera(34, 1, 0.01, 40)

  /* town */
  const town = makeTown({ shadowSize: mobile ? 2048 : 4096 })
  town.scene.environment = env; town.scene.environmentIntensity = 0.22
  const townCam = new THREE.PerspectiveCamera(40, 1, 0.05, 420)

  const look = { x: 0, y: 0, tx: 0, ty: 0 }
  addEventListener('pointermove', e => { look.tx = (e.clientX / innerWidth) * 2 - 1; look.ty = (e.clientY / innerHeight) * 2 - 1 }, { passive: true })

  let W = 1, H = 1
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false)
    const aspect = W / H, tall = aspect < 1
    for (const c of [heroCam, spaceCam, townCam]) c.aspect = aspect
    heroCam.fov = tall ? 40 : 26; spaceCam.fov = tall ? 50 : 34; townCam.fov = tall ? 58 : 42
    for (const c of [heroCam, spaceCam, townCam]) c.updateProjectionMatrix()
    skyU.aspect.value = vu.aspect.value = aspect
  }
  resize()

  const pos = new THREE.Vector3(), aim = new THREE.Vector3()

  /** p: scroll progress, t: seconds, intro: 0 to 1 while the astronaut arrives after the loader */
  function render(p, t, intro = 1) {
    look.x += (look.tx - look.x) * 0.05; look.y += (look.ty - look.y) * 0.05
    skyU.t.value = vu.t.value = t
    const tall = W < H
    const c1 = smooth(range(p, 0.075, 0.13)) * (1 - smooth(range(p, 0.13, 0.185)))
    const c2 = smooth(range(p, 0.335, 0.395)) * (1 - smooth(range(p, 0.405, 0.48)))
    vu.amount.value = Math.max(c1, c2)
    vu.zoom.value = p < 0.25 ? 1 + range(p, 0.075, 0.2) * 1.8 : 1 + range(p, 0.33, 0.5) * 3
    vu.haze.value = 1 - range(p, 0.1, 0.13)
    vu.white.value = smooth(range(p, CUES.white, 0.992))

    let scene, cam
    if (p < CUES.heroOut) {
      const k = smooth(range(p, 0, CUES.heroOut)), arrive = 1 - intro
      // Narrower screens get a smaller arch (see main.js), so step back until the astronaut fits inside it
      const far = tall ? 12.4 : 14.6 * Math.max(1, 0.536 / Math.min((W / H) * 0.335, 0.62))
      astro.update(t, look)
      astro.root.position.y = -arrive * 0.5 - k * 0.15
      heroCam.position.set(look.x * 0.12, 0.75 + arrive * 0.2, lerp(far, 6.6, k))
      heroCam.lookAt(0, lerp(tall ? -0.75 : -1.08 + 0.1085 * far, 0, k), 0)
      skyU.lift.value = k * 0.12
      hero.add(sky); scene = hero; cam = heroCam
    } else if (p < CUES.planet[1]) {
      const u = range(p, CUES.heroOut, CUES.planet[1]), e = Math.pow(u, 0.62)
      const d = lerp(3.7, 1.17, e), side = lerp(tall ? 0 : -0.95, 0, smooth(range(u, 0, 0.42)))
      globe.update(t)
      globe.group.rotation.set(lerp(0.28, 0.5, e), lerp(-0.75, 0.2, e), 0.1)
      spaceCam.position.set(side, 0, d); spaceCam.lookAt(side, 0, 0)
      skyU.lift.value = 0.12
      space.add(sky); scene = space; cam = spaceCam
    } else {
      shotAt(p, pos, aim)
      const drift = 1 - range(p, 0.55, 0.72)
      townCam.position.copy(pos); townCam.position.x += look.x * 0.6 * drift; townCam.position.y -= look.y * 0.3 * drift
      if (p > 0.97) townCam.up.set(-1, 0, 0).lerp(new THREE.Vector3(0, 1, 0), 0.5).normalize(); else townCam.up.set(0, 1, 0)
      townCam.lookAt(aim)
      // Slide the desk aside so the last caption has clear space
      const aside = smooth(range(p, 0.8, 0.86)) * (1 - smooth(range(p, 0.935, 0.985)))
      if (aside > 0) townCam.setViewOffset(W, H, tall ? 0 : W * 0.15 * aside, tall ? H * 0.16 * aside : 0, W, H); else if (townCam.view) townCam.clearViewOffset()
      const lit = smooth(range(p, 0.835, CUES.ring + 0.01))
      town.update(t, townCam, lit)
      scene = town.scene; cam = townCam
    }
    renderer.autoClear = true
    if (scene !== town.scene) skySoft.draw()
    if (vu.amount.value > 0.001) veilSoft.draw()
    renderer.render(scene, cam)
    if (vu.amount.value > 0.001 || vu.haze.value > 0 || vu.white.value > 0) {
      renderer.autoClear = false
      renderer.render(veilScene, cam)
    }
  }

  // Compile every scene behind the loader, so the first scroll never stutters
  await Promise.all([[hero, heroCam], [space, spaceCam], [town.scene, townCam], [veilScene, flat]].map(([s, c]) => renderer.compileAsync(s, c)))
  skySoft.draw(); veilSoft.draw()
  render(0.6, 0); render(0.25, 0); render(0, 0, 0)
  // The town never moves apart from the pin, so its shadows are drawn once
  town.scene.traverse(o => { if (o.isDirectionalLight) o.shadow.autoUpdate = false })

  /** Lowers the resolution one step when the device cannot keep up */
  function relax() {
    if (dpr <= 0.8) return false
    dpr = Math.max(0.8, dpr * 0.78); resize(); return true
  }

  /** A cut-out of the astronaut for the contact section */
  function still(size = 720) {
    const out = document.createElement('canvas'); out.width = out.height = size
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); cam.position.set(0, 0.6, 11.4); cam.lookAt(0, -0.2, 0)
    hero.remove(sky); astro.root.position.y = 0; astro.update(1, { x: -0.6, y: 0 })
    renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.autoClear = true
    renderer.setClearColor(0, 0); renderer.render(hero, cam)
    out.getContext('2d').drawImage(canvas, 0, 0)
    resize()
    return out.toDataURL('image/webp', 0.9)
  }

  return { render, resize, relax, still }
}
