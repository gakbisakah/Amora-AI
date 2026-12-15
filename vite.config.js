import fs from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const appConfig = JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url), 'utf8'))

function localApiMiddleware() {
  return {
    name: 'amora-local-api',
    configureServer(server) {
      server.middlewares.use('/api/monitor', async (req, res, next) => {
        if (!['GET', 'POST', 'DELETE'].includes(req.method)) return next()
        try {
          if (req.method === 'POST') {
            const chunks = []
            for await (const c of req) chunks.push(c)
            const raw = Buffer.concat(chunks).toString('utf8')
            req.body = raw ? JSON.parse(raw) : {}
          }

          const resWrap = {
            statusCode: 200,
            status(code) {
              this.statusCode = code
              return this
            },
            json(payload) {
              res.statusCode = this.statusCode
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(payload))
            },
            end(msg = '') {
              res.statusCode = this.statusCode
              res.end(msg)
            },
          }

          const { default: handler } = await server.ssrLoadModule('/api/monitor.js')
          await handler(req, resWrap)
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err.message }))
        }
      })

      server.middlewares.use(appConfig.api.localPath, async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          const chunks = []
          for await (const c of req) chunks.push(c)
          const raw = Buffer.concat(chunks).toString('utf8')
          req.body = raw ? JSON.parse(raw) : {}

          const resWrap = {
            statusCode: 200,
            status(code) {
              this.statusCode = code
              return this
            },
            json(payload) {
              res.statusCode = this.statusCode
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(payload))
            },
            end(msg = '') {
              res.statusCode = this.statusCode
              res.end(msg)
            },
          }

          const { default: handler } = await import('./api/ai.js')
          await handler(req, resWrap)
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err.message }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined) process.env[k] = v
  }
  return {
    base: '/',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
    plugins: [react(), localApiMiddleware()],
  }
})
