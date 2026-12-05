import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development the React app runs on http://localhost:5173 and forwards
// every /api and /uploads request to the Web API. The browser therefore sees ONE
// site, so the secure login cookie works without extra CORS rules.
const api = 'https://localhost:7088'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: api, changeOrigin: true, secure: false },
      '/uploads': { target: api, changeOrigin: true, secure: false }
    }
  },
  // "npm run build" puts the finished site inside the API's wwwroot,
  // so in production the API serves the website and the data from one address.
  build: {
    outDir: '../backend/LostAndFound.Api/wwwroot',
    emptyOutDir: false
  }
})
