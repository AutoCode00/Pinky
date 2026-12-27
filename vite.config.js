import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
export default defineConfig({
  base: process.env.BASE_PATH ? process.env.BASE_PATH.replace(/\/?$/, '/') : '/',
  plugins: [preact()],
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
})
