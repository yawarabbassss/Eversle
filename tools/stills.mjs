// Renders public/astronaut.webp and public/share.jpg from the live scene.
// Needs the dev server: PUPPETEER=<path to puppeteer-core.js> node tools/stills.mjs
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
const { default: puppeteer } = await import(pathToFileURL(process.env.PUPPETEER).href)
const b = await puppeteer.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const p = await b.newPage()
await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 })
await p.goto('http://127.0.0.1:5180/')
await p.waitForFunction(() => window.__eversle && !document.documentElement.classList.contains('booting'), { timeout: 40000 })
await new Promise(r => setTimeout(r, 3000))
await p.addStyleTag({ content: '.links,.nav-cta,.hero-side{display:none!important}' })
await p.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 86 })
const url = await p.evaluate(() => window.__eversle.still())
fs.writeFileSync('public/astronaut.webp', Buffer.from(url.split(',')[1], 'base64'))
await b.close()
