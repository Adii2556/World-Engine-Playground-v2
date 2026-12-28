import { defineConfig, type Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

type MirrorSpell = { id: string; name: string; source: string }
const validMirrorSpell = (s: any): s is MirrorSpell =>
  s && typeof s.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(s.id) &&
  typeof s.name === 'string' && typeof s.source === 'string'
const mirrorLimit = 16 * 1024 * 1024
const mirrorMeta = '<meta name="wep-workspace-mirror" content="enabled">'

export function createWorkspaceSaveHandler(saveDir: string) {
  const spellsDir = join(saveDir, 'spells')
  const workspaceFile = join(saveDir, 'workspace.json')

  return (req: any, res: any, next: () => void) => {
    if (req.method !== 'POST' || req.url !== '/__workspace/save') return next()
    const chunks: Buffer[] = []
    let size = 0
    let tooLarge = false
    req.on('data', (c: Buffer) => {
      if (tooLarge) return
      size += c.length
      if (size > mirrorLimit) {
        tooLarge = true
        chunks.length = 0
        res.statusCode = 413
        res.end('Workspace exceeds the local mirror size limit.')
      } else chunks.push(c)
    })
    req.on('end', () => {
      if (tooLarge) return
      let incoming: any
      try {
        incoming = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        res.statusCode = 400
        res.end('Invalid workspace JSON.')
        return
      }
      if (incoming?.version !== 2 ||
        !Array.isArray(incoming.tabs) || !incoming.tabs.every(validMirrorSpell) ||
        !incoming.tabs.some((s: MirrorSpell) => s.id === incoming.active) ||
        !Array.isArray(incoming.library) || !incoming.library.every(validMirrorSpell) ||
        !incoming.world || !incoming.baseline || !incoming.settings || !Array.isArray(incoming.scenarios)) {
        res.statusCode = 400
        res.end('Invalid workspace or spell identity.')
        return
      }
      try {
        mkdirSync(spellsDir, { recursive: true })

        const merged = new Map<string, MirrorSpell>()
        if (existsSync(workspaceFile)) {
          try {
            const prev = JSON.parse(readFileSync(workspaceFile, 'utf8'))
            for (const s of [...(prev.library ?? []), ...(prev.tabs ?? [])]) {
              if (validMirrorSpell(s)) merged.set(s.id, s)
            }
          } catch {}
        }
        for (const s of [...(incoming.library ?? []), ...(incoming.tabs ?? [])]) {
          merged.set(s.id, s)
        }

        const out = { ...incoming, library: [...merged.values()] }
        writeFileSync(workspaceFile, JSON.stringify(out, null, 2), 'utf8')
        for (const spell of merged.values()) {
          const safe =
            (spell.name || spell.id)
              .replace(/[^a-zA-Z0-9_-]+/g, '_')
              .replace(/^_+|_+$/g, '') || 'spell'
          writeFileSync(join(spellsDir, `${safe}__${spell.id}.spell`), spell.source, 'utf8')
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.end('{"ok":true}')
      } catch (err) {
        res.statusCode = 500
        res.end(String(err))
      }
    })
  }
}
function localWorkspacePlugin(): Plugin {
  const handler = createWorkspaceSaveHandler(fileURLToPath(new URL('./saved-workspace', import.meta.url)))
  return {
    name: 'local-workspace',
    transformIndexHtml(_html, ctx) {
      return ctx.server ? [{ tag: 'meta', attrs: { name: 'wep-workspace-mirror', content: 'enabled' }, injectTo: 'head' }] : []
    },
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        if (req.method !== 'GET' || (path !== '/' && path !== '/index.html')) return next()
        const index = resolve(server.config.root, server.config.build.outDir, 'index.html')
        if (!existsSync(index)) return next()
        const html = readFileSync(index, 'utf8').replace('</head>', mirrorMeta + '</head>')
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(html)
      })
    },
  }
}

// The pinned Lucide tarball nests its ESM entry below the path in its manifest.
export default defineConfig({
  server: {
    host: "0.0.0.0",
    allowedHosts: [".trycloudflare.com"],
  },
  plugins: [
    localWorkspacePlugin(),
    {
      name: 'offline-html',
      enforce: 'post',
      generateBundle(_options, bundle) {
        const page = bundle['index.html']
        if (!page || page.type !== 'asset')
          throw Error('Missing application HTML')
        let html = String(page.source)
        for (const [name, file] of Object.entries(bundle)) {
          if (file.type === 'chunk' && file.isEntry) {
            html = html.replace(
              /<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/,
              () =>
                '<script type="module">' +
                file.code.replace(/<\/script/gi, '<\\/script') +
                '</script>',
            )
            delete bundle[name]
          }
          if (file.type === 'asset' && name.endsWith('.css')) {
            html = html.replace(
              /<link rel="stylesheet"[^>]*>/,
              () => '<style>' + file.source + '</style>',
            )
            delete bundle[name]
          }
        }
        page.source = html
      },
    },
  ],
  resolve: {
    alias: [
      {
        find: /^lucide$/,
        replacement: fileURLToPath(
          new URL(
            './node_modules/lucide/dist/esm/lucide/src/lucide.js',
            import.meta.url,
          ),
        ),
      },
    ],
  },
})
