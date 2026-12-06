// Serves the repo, opens test/dom/index.html in headless Chrome and prints the results.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = new URL('../../', import.meta.url).pathname
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css' }
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  if (!path.startsWith(root)) { res.writeHead(403).end(); return }
  let body
  try { body = await readFile(path) } catch { res.writeHead(404).end(); return }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'text/plain' }).end(body)
}).listen(0)
const port = server.address().port
const only = process.argv.slice(2)
const files = (await readdir(new URL('.', import.meta.url))).filter(f => f.endsWith('.test.js') && (!only.length || only.some(o => f.includes(o))))

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--no-sandbox']
})
let failed = 0
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 800, height: 600 })
  page.on('pageerror', e => { console.log('page error:', e.message); failed++ })
  await page.goto(`http://localhost:${port}/test/dom/index.html?files=${files.join(',')}`)
  const results = await page.waitForFunction(() => window.__results, { timeout: 600000 }).then(h => h.jsonValue())
    .catch(async e => { console.log('stopped in: ' + await page.evaluate(() => window.__current).catch(() => '?')); throw e })
  for (const r of results) {
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.file} › ${r.name}${r.ok ? '' : `\n     ${r.error}`}`)
    if (!r.ok) failed++
  }
  console.log(`\n${results.length - failed} passed, ${failed} failed`)
} finally {
  await browser.close()
  server.close()
}
process.exit(failed ? 1 : 0)
