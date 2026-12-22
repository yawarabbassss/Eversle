// Renders tools/thumbs.html into public/work/*.webp
// Usage (from the project folder): npm i -D puppeteer-core, then node tools/thumbs.mjs
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const lib = process.env.PUPPETEER ? pathToFileURL(process.env.PUPPETEER).href : 'puppeteer-core'
const puppeteer = (await import(lib)).default
const browser = await puppeteer.launch({ channel: 'chrome', args: ['--allow-file-access-from-files'] })
const page = await browser.newPage()
await page.setViewport({ width: 1980, height: 1400 })
await page.goto(pathToFileURL(path.resolve('tools/thumbs.html')).href)
await page.evaluate(() => document.fonts.ready)
for (const el of await page.$$('.s')) {
  const id = await el.evaluate(n => n.id)
  await el.screenshot({ path: `public/work/${id}.webp`, type: 'webp', quality: 80 })
}
if (process.argv[2]) await page.screenshot({ path: process.argv[2], type: 'jpeg', fullPage: true })
await browser.close()
