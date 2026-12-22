import '@fontsource/anton/400.css'
import '@fontsource-variable/plus-jakarta-sans'
import './style.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { SITE, WORK } from './config.js'
import { setupForm } from './form.js'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })
const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, t) => a + (b - a) * t
const range = (x, a, b) => clamp((x - a) / (b - a))
const img = id => `${import.meta.env.BASE_URL}work/${id}.webp`

root.classList.add('booting')
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
const deepLink = location.hash.length > 1 && location.hash !== '#top' ? location.hash : null

/* ---------- content built from the work list ---------- */
$('#track').innerHTML = WORK.map(([id, name, kind]) =>
  `<article class="site"><div><img src="${img(id)}" width="960" height="640" loading="lazy" alt="Concept website for ${name.replace('&', '&amp;')}"></div><p><strong>${name.replace('&', '&amp;')}</strong><span>${kind}, concept</span></p></article>`).join('')
$('#mosaic').innerHTML = [0, 1, 2].map(c => `<div>${[0, 1, 2, 3, 4].map(r => `<img src="${img(WORK[(c * 4 + r * 5 + 1) % 12][0])}" alt="" width="960" height="640">`).join('')}</div>`).join('')
$('#year').textContent = new Date().getFullYear()

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ lerp: calm ? 1 : 0.1, smoothWheel: !calm, anchors: false })
lenis.on('scroll', ScrollTrigger.update)
gsap.ticker.add(t => lenis.raf(t * 1000))
gsap.ticker.lagSmoothing(0)
lenis.stop()

/* ---------- headings: letters roll up line by line ---------- */
function split(el) {
  if (calm) return []
  el.setAttribute('aria-label', $$('.line', el).map(l => l.textContent).join(' '))
  if (!/^H[1-6]$/.test(el.tagName)) el.setAttribute('role', 'heading')
  for (const line of $$('.line', el)) {
    line.setAttribute('aria-hidden', 'true')
    line.innerHTML = [...line.textContent].map(c => (c === ' ' ? ' ' : `<span class="ch">${c}</span>`)).join('')
  }
  el.classList.add('split')
  paint(el)
  return $$('.ch', el)
}
// One gradient runs across the whole line even though every letter is its own box
function paint(el) {
  for (const line of $$('.grad', el)) {
    const w = line.offsetWidth
    for (const ch of $$('.ch', line)) { ch.style.setProperty('--w', `${w}px`); ch.style.setProperty('--x', `${line.offsetLeft - ch.offsetLeft}px`) }
  }
}
const roll = (chars, vars = {}) => gsap.to(chars, { y: 0, duration: 0.9, ease: 'power4.out', stagger: 0.018, ...vars })

/* ---------- the arch of websites ---------- */
const N = 24
const ringEl = $('#ring')
const cards = Array.from({ length: N }, (_, i) => {
  const im = new Image()
  im.src = img(WORK[i % WORK.length][0]); im.alt = ''; im.decoding = 'async'
  ringEl.append(im)
  return im
})
const ring = { fly: calm ? 1 : 0, open: calm ? 1 : 0, spin: 0, zoom: 0 }
let vw = innerWidth, vh = innerHeight
function drawRing() {
  const tall = vw < vh
  const small = tall ? vw * 0.3 : Math.min(vw * 0.165, vh * 0.3)
  const large = tall ? Math.min(vw * 0.6, vh * 0.27) : Math.min(vw * 0.335, vh * 0.62)
  const R = lerp(small, large, ring.open) * (1 + ring.zoom * 2.1)
  const w = lerp(small * 0.36, large * 0.335, ring.open) * (1 + ring.zoom * 1.5)
  const cx = vw / 2, cy = vh * (tall ? lerp(0.45, 0.39, ring.open) : lerp(0.6, 0.735, ring.open)) + ring.zoom * vh * 0.18
  // Covers keep one layout size and only ever change by transform, which the browser can do without repainting
  const base = Math.round(large * 0.335 * 1.4)
  if (base !== ring.base) { ring.base = base; ringEl.style.setProperty('--card', `${base}px`) }
  for (let i = 0; i < N; i++) {
    const packed = -96 + (192 / (N - 1)) * i
    const spread = ((i - (N - 1) / 2) * 360) / N
    let a = lerp(packed, spread, ring.open) + ring.spin
    const rad = (a * Math.PI) / 180
    let x = cx + Math.sin(rad) * R, y = cy - Math.cos(rad) * R
    const t = clamp(ring.fly * (N + 9) / 9 - i / 9)
    if (t < 1) {
      // each cover climbs from below the screen, joins the tail and slides into its place
      const e = 1 - (1 - t) ** 3, sx = cx - vw * 0.06, sy = vh + w
      const ta = Math.min(100, packed + (1 - e) * 80) * Math.PI / 180
      const jx = cx + Math.sin(ta) * R, jy = cy - Math.cos(ta) * R, k = clamp(t * 1.7) ** 1.4
      x = lerp(sx, jx, k); y = lerp(sy, jy, k); a = lerp(-24, (ta * 180) / Math.PI, k)
    }
    cards[i].style.visibility = t > 0 ? '' : 'hidden'
    cards[i].style.transform = `translate3d(${x - base / 2}px,${y - base / 3}px,0) rotate(${a}deg) scale(${w / base})`
  }
  ringEl.style.opacity = 1 - range(ring.zoom, 0.72, 1)
}
drawRing()

/* ---------- loader ---------- */
const digits = $$('.odo i')
digits.forEach((d, i) => { d.textContent = (i ? '0123456789'.repeat(i === 1 ? 1 : 10) + '0' : '01').split('').join('\n') })
const odo = { v: 0 }
function drawOdo() {
  const v = odo.v, ones = v, tens = Math.floor(v / 10) + clamp((v % 10) - 9), hun = clamp(v - 99)
  ;[hun, tens, ones].forEach((n, i) => { digits[i].style.transform = `translateY(${-n * 1.1}em)` })
}
drawOdo()

let film = null, intro = 0, progress = 0
const state = { intro: 0 }

async function boot() {
  const title = $('[data-hero-title]'), side = $('.hero-side')
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))])
  const chars = split(title)
  if (!calm) gsap.set(side.children, { autoAlpha: 0, y: 26 })

  const ready = (async () => {
    try {
      const { createFilm } = await import('./scene/film.js')
      film = await createFilm($('#scene'))
    } catch (e) {
      console.warn('3D scene unavailable, showing the still version.', e)
      root.classList.add('no-gl')
    }
  })()

  if (calm) await ready
  else {
    const covers = Promise.all(cards.map(c => c.decode().catch(() => {})))
    await covers
    // The counter runs to 90, waits for the scene if it has to, then finishes
    const run = gsap.timeline()
      .to(odo, { v: 90, duration: 2.1, ease: 'power1.inOut', onUpdate: drawOdo }, 0)
      .to(ring, { fly: 0.94, duration: 2.1, ease: 'none', onUpdate: drawRing }, 0)
    await Promise.all([run, ready])
    await gsap.timeline()
      .to(odo, { v: 100, duration: 0.6, ease: 'power2.out', onUpdate: drawOdo }, 0)
      .to(ring, { fly: 1, duration: 0.5, ease: 'power1.out', onUpdate: drawRing }, 0)
  }

  // Reveal: headline, then sky and astronaut, then the arch opens
  root.classList.remove('booting')
  const lit = calm ? { duration: 0 } : {}
  gsap.to(state, { intro: 1, duration: 1.5, ease: 'power3.out', ...lit })
  gsap.to('#loader', { autoAlpha: 0, duration: 0.5, delay: 0.25, ...lit, onComplete: () => $('#loader').remove() })
  if (!calm) {
    roll(chars, { stagger: 0.02 })
    gsap.to(ring, { open: 1, duration: 1.7, ease: 'power3.inOut' })
    gsap.to(side.children, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.1, delay: 0.7, ease: 'power3.out' })
  }
  setupScroll()
  lenis.start()
  if (deepLink && $(deepLink)) { ScrollTrigger.refresh(); lenis.scrollTo(target(deepLink), { immediate: true, force: true }) }
}

/* ---------- frame loop: only draws while the film is on screen ---------- */
let filmVisible = true, slow = 0, last = performance.now(), frames = 0
function frame(time) {
  if (!filmVisible) { last = performance.now(); return }
  if (!calm && ring.open > 0.6 && ring.zoom < 1) ring.spin = (ring.spin + 0.045) % 360
  if (ring.zoom < 1 && !root.classList.contains('booting')) drawRing()
  if (!film || root.classList.contains('booting')) return
  film.render(progress, calm ? 1 : time, state.intro)
  const now = performance.now(), dt = now - last
  last = now
  if (++frames > 40 && document.visibilityState === 'visible') {
    slow = dt > 30 && dt < 400 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 26) { film.relax(); slow = 0; frames = 0 }
  }
}
gsap.ticker.add(frame)

/* ---------- scroll ---------- */
function setupScroll() {
  const hero = $('.hero'), bar = $('.film-bar'), barFill = $('i', bar), dock = $('#dock')
  const caps = $$('.caption').map(el => {
    const h = $('h2', el), lines = h.innerHTML.split('<br>')
    h.innerHTML = lines.map(l => `<span class="line">${l}</span>`).join('')
    const chars = split(h)
    const tl = gsap.timeline({ paused: true })
    if (calm) tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 })
    else tl.fromTo(chars, { y: '112%' }, { y: 0, duration: 0.7, stagger: 0.012, ease: 'power4.out' }).fromTo($('p', el), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5 }, 0.3)
    return { el, tl, from: +el.dataset.from, to: +el.dataset.to, on: false }
  })
  // With reduced motion the camera does not travel: it cuts between four stills
  const STILLS = [[0.1, 0], [0.33, 0.26], [0.53, 0.47], [0.78, 0.66], [2, 0.88]]

  ScrollTrigger.create({
    trigger: '.film', start: 'top top', end: 'bottom bottom',
    onToggle: s => { filmVisible = s.isActive || s.progress === 0 },
    onUpdate: s => {
      const p = s.progress
      progress = calm ? STILLS.find(([end]) => p < end)[1] : p
      const out = range(p, 0.004, 0.045)
      hero.style.opacity = 1 - out
      hero.style.transform = calm ? '' : `translateY(${-out * 60}px)`
      hero.style.visibility = out === 1 ? 'hidden' : ''
      ring.zoom = calm ? +(p > 0.1) : range(p, 0.012, 0.125) ** 1.5
      if (ring.zoom === 1 || calm) drawRing()
      bar.style.opacity = range(p, 0.13, 0.16) * (1 - range(p, 0.93, 0.96))
      barFill.style.transform = `scaleY(${range(p, 0.14, 0.95)})`
      for (const c of caps) {
        const on = p > c.from && p < c.to
        if (on !== c.on) {
          c.on = on
          gsap.killTweensOf(c.el)
          if (on) { gsap.set(c.el, { autoAlpha: 1 }); c.tl.play(0) }
          else gsap.to(c.el, { autoAlpha: 0, duration: 0.3 })
        }
      }
    },
  })

  for (const el of $$('[data-reveal]')) {
    const chars = split(el)
    if (chars.length) ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => roll(chars) })
  }
  if (!calm) for (const el of $$('[data-fade]')) gsap.from(el, { opacity: 0, y: 20, duration: 0.8, scrollTrigger: { trigger: el, start: 'top 90%' } })

  const mm = gsap.matchMedia()
  /* cards stack up; the ones behind shrink and darken */
  mm.add('(min-width: 861px)', () => {
    const list = $$('.card')
    list.forEach((card, i) => {
      card.style.setProperty('--i', i)
      if (i === list.length - 1) return
      gsap.to(card, {
        scale: calm ? 1 : 0.94 + i * 0.012, '--shade': 0.28, ease: 'none',
        scrollTrigger: { trigger: list[i + 1], start: 'top bottom-=10%', end: `top ${96 + i * 14}px`, scrub: true },
      })
    })
    /* gallery slides sideways while the section is held */
    const track = $('#track'), dist = () => track.scrollWidth - innerWidth
    const skew = v => gsap.to(track, { '--sk': `${v}deg`, duration: 0.5, ease: 'power3', overwrite: 'auto' })
    const settle = () => skew(0)
    ScrollTrigger.addEventListener('scrollEnd', settle)
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '.work', pin: '.work-pin', start: 'top top', end: () => `+=${dist() * 0.9}`, scrub: true, invalidateOnRefresh: true,
        onUpdate: s => { gsap.set('.bar-line i', { scaleX: s.progress }); if (!calm) skew(clamp(s.getVelocity() / -420, -7, 7)) },
      },
    })
        // Tabbing into the gallery and using the arrow keys moves the page, and with it the row
    const view = $('.track-view')
    const keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); lenis.scrollTo(lenis.scroll + d * 460) } }
    view.addEventListener('keydown', keys)
    return () => { ScrollTrigger.removeEventListener('scrollEnd', settle); view.removeEventListener('keydown', keys); tween.kill() }
  })
  mm.add('(max-width: 860px)', () => {
    const view = $('.track-view')
    const move = () => gsap.set('.bar-line i', { scaleX: view.scrollLeft / (view.scrollWidth - view.clientWidth) })
    view.addEventListener('scroll', move, { passive: true })
    return () => view.removeEventListener('scroll', move)
  })

  /* small scenes inside the cards */
  const query = $('#query'), words = 'boiler repair near me'
  if (calm) { query.textContent = words; $('.browser').classList.add('up') }
  else {
    ScrollTrigger.create({
      trigger: '#search', start: 'top 60%', once: true, onEnter: () => {
        const o = { n: 0 }
        gsap.to(o, { n: words.length, duration: 1.1, ease: 'none', onUpdate: () => { query.textContent = words.slice(0, Math.round(o.n)) }, onComplete: () => $('.browser').classList.add('up') })
      },
    })
    gsap.from('#chat .msg', { opacity: 0, y: 24, scale: 0.94, duration: 0.5, stagger: 0.55, ease: 'back.out(1.6)', scrollTrigger: { trigger: '#automation', start: 'top 55%' } })
    gsap.from('.phone-app', { y: 200, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '#apps', start: 'top 60%' } })
    $$('.mosaic div').forEach((col, i) => gsap.fromTo(col, { y: i % 2 ? -70 : 50 }, { y: i % 2 ? 50 : -90, ease: 'none', scrollTrigger: { trigger: '#websites', start: 'top bottom', end: 'bottom top', scrub: true } }))
    $$('[data-count]').forEach(el => {
      const end = +el.dataset.count, o = { n: end ? 0 : 9 }
      gsap.to(o, { n: end, duration: 1.5, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.n) }, scrollTrigger: { trigger: el, start: 'top 88%' } })
    })
  }

  /* message pile */
  const tilt = [-4, 3, -1.5, 4, -5]
  $$('.note').forEach((n, i) => {
    gsap.set(n, { rotation: tilt[i] })
    if (!calm) gsap.from(n, { y: 260, rotation: tilt[i] * 5, opacity: 0, duration: 1, ease: 'back.out(1.3)', delay: i * 0.07, scrollTrigger: { trigger: '#pile', start: 'top 82%' } })
    drag(n)
  })

  /* nav colour, dock */
  const nav = $('#nav')
  const paintNav = () => {
    const y = 34
    const here = $$('[data-nav]').find(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y })
    nav.classList.toggle('dark', here?.dataset.nav === 'dark')
    nav.classList.toggle('solid', scrollY > 40)
    const c = $('#contact').getBoundingClientRect().top
    dock.classList.toggle('show', progress > 0.6 && c > vh * 0.75)
  }
  lenis.on('scroll', paintNav); paintNav()
  ScrollTrigger.sort(); ScrollTrigger.refresh()
}

/* ---------- drag ---------- */
let top = 5
function drag(el) {
  let sx, sy, ox, oy, id = null
  el.addEventListener('pointerdown', e => {
    if (e.button) return
    id = e.pointerId; el.setPointerCapture(id); el.style.zIndex = ++top
    sx = e.clientX; sy = e.clientY; ox = +gsap.getProperty(el, 'x'); oy = +gsap.getProperty(el, 'y')
    gsap.to(el, { scale: 1.04, duration: 0.2 })
  })
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return
    const box = $('#pile').getBoundingClientRect()
    const x = clamp(ox + e.clientX - sx, -el.offsetLeft, box.width - el.offsetLeft - el.offsetWidth)
    const y = clamp(oy + e.clientY - sy, -el.offsetTop - 40, box.height - el.offsetTop - el.offsetHeight + 60)
    gsap.set(el, { x, y })
  })
  const end = e => { if (e.pointerId === id) { id = null; gsap.to(el, { scale: 1, duration: 0.3 }) } }
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end)
}

/* ---------- links and menus ---------- */
// Stacked cards report a stuck position, so measure them from the stack itself
function target(hash) {
  const el = $(hash)
  if (!el) return 0
  if (hash === '#top') return 0
  if (el.classList.contains('card') && vw > 860) {
    const list = $$('.card'), i = list.indexOf(el), stack = $('.stack')
    return stack.getBoundingClientRect().top + scrollY + i * (el.offsetHeight + 34) - 82 - i * 14
  }
  // A pinned section sits inside a spacer; its own top is still right
  return el.getBoundingClientRect().top + scrollY - (el.classList.contains('card') ? 80 : 0)
}
const form = setupForm(SITE)
const closeMenu = () => { root.classList.remove('menu'); const b = $('.burger'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', 'Open menu'); lenis.start() }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]')
  if (!a) return
  e.preventDefault()
  if (root.classList.contains('menu')) closeMenu()
  if (a.dataset.need) form.need(a.dataset.need)
  if ('book' in a.dataset) form.tab(true)
  if ('message' in a.dataset) form.tab(false)
  const hash = a.getAttribute('href')
  const far = Math.abs(target(hash) - scrollY) > vh * 3
  // Long jumps cut straight there instead of racing through the whole film
  lenis.scrollTo(target(hash), { immediate: calm || far, force: true, duration: 1.2 })
  history.replaceState(null, '', hash === '#top' ? location.pathname : hash)
  const dest = $(hash)
  if (dest && hash !== '#top') { dest.tabIndex = -1; dest.style.outline = 'none'; dest.focus({ preventScroll: true }) }
})
$('.burger').addEventListener('click', e => {
  const open = root.classList.toggle('menu')
  e.currentTarget.setAttribute('aria-expanded', open); e.currentTarget.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
  open ? lenis.stop() : lenis.start()
})
const drop = $('.drop'), dropBtn = $('.drop-btn')
const setDrop = on => { drop.classList.toggle('open', on); dropBtn.setAttribute('aria-expanded', on) }
if (matchMedia('(hover: hover)').matches) { drop.addEventListener('mouseenter', () => setDrop(true)); drop.addEventListener('mouseleave', () => setDrop(false)) }
dropBtn.addEventListener('click', e => { if (e.detail === 0 || !matchMedia('(hover: hover)').matches) setDrop(!drop.classList.contains('open')) })
drop.addEventListener('focusout', e => { if (!drop.contains(e.relatedTarget)) setDrop(false) })
$('.drop-panel').addEventListener('click', () => setDrop(false))
addEventListener('keydown', e => { if (e.key === 'Escape') { setDrop(false); if (root.classList.contains('menu')) { closeMenu(); $('.burger').focus() } } })

let rt
addEventListener('resize', () => {
  const nw = innerWidth, changed = nw !== vw || Math.abs(innerHeight - vh) > 120
  if (!changed) return
  vw = nw; vh = innerHeight
  if (vw > 860 && root.classList.contains('menu')) closeMenu()
  film?.resize(); drawRing()
  clearTimeout(rt); rt = setTimeout(() => $$('.split').forEach(paint), 150)
})

if (import.meta.env.DEV) window.__eversle = { lenis, still: () => film.still(), get film() { return film }, ScrollTrigger }
boot()
