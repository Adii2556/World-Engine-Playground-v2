import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const repository = fileURLToPath(new URL('..', import.meta.url))

export default defineConfig({
  root,
  base: './',
  server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { allow: [repository] } },
  preview: { host: '127.0.0.1', port: 4174, strictPort: true },
  build: { outDir: 'dist' },
  resolve: {
    alias: [{
      find: /^lucide$/,
      replacement: fileURLToPath(new URL('../node_modules/lucide/dist/esm/lucide/src/lucide.js', import.meta.url)),
    }],
  },
})
