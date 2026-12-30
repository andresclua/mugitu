// the screenshot and the short video of a showcase site: node scripts/showcase-shot.mjs <slug> <url> [hover:<css selector>]
// writes site/showcase/<slug>.jpg (1600x1000) and <slug>.mp4 (800x500, 10 s, no sound). The video is the page scrolling;
// with hover:<selector> it is the pointer going over each element that matches instead, for a site whose motion is there.
// Needs Chrome (CHROME_PATH) and ffmpeg.
import puppeteer from 'puppeteer-core'
import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'

const [slug, url, act = ''] = process.argv.slice(2), hover = act.startsWith('hover:') && act.slice(6), out = new URL(`../site/showcase/${slug}`, import.meta.url).pathname
if (!/^[a-z0-9-]+$/.test(slug || '') || !/^https:\/\//.test(url || '')) { console.error('usage: node scripts/showcase-shot.mjs <slug> <https url>'); process.exit(1) }
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
  args: ['--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'] })
const page = await browser.newPage(), wait = ms => new Promise(r => setTimeout(r, ms))
await page.setViewport({ width: 1600, height: 1000 })
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })
await wait(4000)
await page.screenshot({ path: out + '.jpg', type: 'jpeg', quality: 80 })
const rec = await page.screencast({ path: out + '.webm' })
await wait(1200)
// three screens down at a steady pace with the mouse wheel, which smooth-scroll libraries follow too
await page.mouse.move(800, 500)
if (hover) {
  const spots = await page.$$eval(hover, els => els.map(e => e.getBoundingClientRect()).filter(r => r.width && r.bottom > 0 && r.top < innerHeight).map(r => [r.x + r.width / 2, r.y + r.height / 2]))
  if (!spots.length) { console.error(`nothing on screen matches ${hover}`); process.exit(1) }
  for (const [x, y] of spots) { await page.mouse.move(x, y, { steps: 20 }); await wait(8000 / spots.length) }
} else for (let i = 0; i < 160; i++) { await page.mouse.wheel({ deltaY: 3000 / 160 }); await wait(50) }
await wait(800)
await rec.stop()
await browser.close()
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.webm', '-t', '10', '-an', '-vf', 'scale=800:500,fps=24', '-c:v', 'libx264', '-crf', '31', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out + '.mp4'])
rmSync(out + '.webm')
console.log(`site/showcase/${slug}.jpg and .mp4 written`)
