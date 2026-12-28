import { defineConfig, type Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function localWorkspacePlugin(): Plugin {
  const saveDir = fileURLToPath(new URL('./saved-workspace', import.meta.url))
  const spellsDir = join(saveDir, 'spells')
  const workspaceFile = join(saveDir, 'workspace.json')

  const handler = (req: any, res: any, next: () => void) => {
    if (req.method !== 'POST' || req.url !== '/__workspace/save') return next()
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      try {
        const incoming = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        mkdirSync(spellsDir, { recursive: true })

        const merged = new Map<string, { id: string; name: string; source: string }>()
        if (existsSync(workspaceFile)) {
          try {
            const prev = JSON.parse(readFileSync(workspaceFile, 'utf8'))
            for (const s of [...(prev.library ?? []), ...(prev.tabs ?? [])]) {
              if (s?.id && typeof s.source === 'string') merged.set(s.id, s)
            }
          } catch {}
        }
        for (const s of [...(incoming.library ?? []), ...(incoming.tabs ?? [])]) {
          if (s?.id && typeof s.source === 'string') merged.set(s.id, s)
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

  return {
    name: 'local-workspace',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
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
