import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const { headers } = JSON.parse(await readFile(new URL('vercel.json', import.meta.url)))
const port = process.env.PORT ?? 5173
const root = new URL('public/', import.meta.url)
const TYPE = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.woff2': 'font/woff2' }

http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname, file = new URL('.' + (path === '/' ? '/index.html' : path), root)
  for (const h of headers) if (new RegExp(`^${h.source}$`).test(path)) for (const { key, value } of h.headers) res.setHeader(key, value)
  try {
    const body = await readFile(file)
    res.setHeader('Content-Type', TYPE[extname(file.pathname)] ?? 'application/octet-stream')
    res.end(body)
  } catch { res.writeHead(404).end('Not found') }
}).listen(port, 'localhost', () => console.log('http://localhost:' + port))
