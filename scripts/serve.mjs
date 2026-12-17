// Local preview of the production files. Requires only Node.js.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.svg': 'image/svg+xml',
}
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  // Only serve the entry point and the built, flat Vite assets directory.
  const entry = path === '/' || path === '/index.html'
  if (!entry && !/^\/assets\/[a-zA-Z0-9._-]+$/.test(path)) {
    res.writeHead(404).end()
    return
  }
  const name = entry ? 'index.html' : basename(path)
  try {
    const data = await readFile(entry ? join(root, name) : join(root, 'assets', name))
    res.writeHead(200, { 'Content-Type': types[extname(name)] ?? 'application/octet-stream' }).end(data)
  } catch {
    res.writeHead(404).end('Build missing. Run npm run build.')
  }
})
const port = Number(process.env.PORT ?? 4173)
server.on('error', (e) => {
  console.error(e.message)
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => console.log('CHM: http://127.0.0.1:' + server.address().port))
