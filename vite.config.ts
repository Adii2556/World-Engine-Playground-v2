import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
// The pinned Lucide tarball nests its ESM entry below the path in its manifest.
export default defineConfig({
  plugins: [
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
