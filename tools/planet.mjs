// Renders public/planet-land.webp and public/planet-cloud.webp, the two maps behind the film's planet.
// Needs the dev server: PUPPETEER=<path to puppeteer-core.js> node tools/planet.mjs
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
const { default: puppeteer } = await import(pathToFileURL(process.env.PUPPETEER).href)
const b = await puppeteer.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const page = await b.newPage()
page.on('console', m => console.log(m.text())); page.on('pageerror', e => console.log(e.message))
await page.goto('http://127.0.0.1:5180/tools/planet.html')
await page.waitForFunction('window.maps', { timeout: 60000 })
for (const k of ['land', 'cloud']) {
  const url = await page.evaluate(k => window.maps[k], k)
  const buf = Buffer.from(url.split(',')[1], 'base64')
  fs.writeFileSync(`public/planet-${k}.webp`, buf); console.log(k, Math.round(buf.length / 1024), 'KB')
}
await b.close()
