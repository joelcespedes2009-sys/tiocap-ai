import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const ollamaProxyGuard = {
  name: 'ollama-proxy-guard',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const pathname = (req.url || '').split('?')[0]

      if (pathname !== '/ollama' && !pathname.startsWith('/ollama/')) {
        return next()
      }

      if (req.method === 'POST' && pathname === '/ollama/api/chat') {
        return next()
      }

      res.statusCode = 403
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'Ruta no permitida' }))
    })
  }
}

export default defineConfig({
  plugins: [vue(), ollamaProxyGuard],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api/, '')
      },
      '^/ollama/api/chat$': {
        target: 'http://127.0.0.1:11434',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/ollama/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.removeHeader('origin')
          })
        }
      }
    }
  }
})
