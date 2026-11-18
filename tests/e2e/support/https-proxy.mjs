// The app only accepts an https:// Supabase URL. This proxy exposes LOCAL Supabase over HTTPS
// with a throw-away self-signed certificate. It refuses any non-loopback target.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../../..')
process.loadEnvFile(path.join(root, '.env.e2e.local'))

const api = new URL(process.env.E2E_API_URL)
if (!['127.0.0.1', 'localhost'].includes(api.hostname)) {
  throw new Error(`Proxy menolak target non-lokal: ${api.hostname}`)
}

const cacheDir = path.resolve(import.meta.dirname, '../.cache')
const keyFile = path.join(cacheDir, 'key.pem')
const certFile = path.join(cacheDir, 'cert.pem')
if (!existsSync(certFile)) {
  mkdirSync(cacheDir, { recursive: true })
  execFileSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyFile, '-out', certFile, '-days', '30',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'],
    { stdio: 'ignore' },
  )
}

const listenPort = 54331
https
  .createServer({ key: readFileSync(keyFile), cert: readFileSync(certFile) }, (req, res) => {
    const upstream = http.request(
      { host: api.hostname, port: api.port, path: req.url, method: req.method, headers: req.headers },
      (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers)
        response.pipe(res)
      },
    )
    upstream.on('error', () => {
      res.statusCode = 502
      res.end('upstream error')
    })
    req.pipe(upstream)
  })
  .listen(listenPort, '127.0.0.1', () => console.log(`https proxy on 127.0.0.1:${listenPort}`))
