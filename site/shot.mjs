import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { join, extname } from 'node:path'
import puppeteer from 'puppeteer-core'
// a screenshot of a built page: node site/shot.mjs <path> <width> <height> <file> [full]   (SITE_OUT: another build folder)
const out = process.env.SITE_OUT || new URL('../_site/', import.meta.url).pathname
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const s = createServer(async (q, r) => { let p = join(out, q.url.split('?')[0]); try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); r.writeHead(200, { 'content-type': T[extname(p)] || '' }); r.end(await readFile(p)) } catch { r.writeHead(404); r.end() } }).listen(0)
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const [path, w, h, name, full] = process.argv.slice(2)
const pg = await b.newPage(); await pg.setViewport({ width: +w, height: +h })
await pg.goto(`http://localhost:${s.address().port}${path}`, { waitUntil: 'networkidle0' })
await new Promise(r => setTimeout(r, 700))
await pg.screenshot({ path: name.endsWith('.png') ? name : `${name}.png`, fullPage: full === 'full' })
await b.close(); s.close()
