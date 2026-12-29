import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

/** Start Vite directly so the caller can terminate exactly its own server. */
export async function startSandboxServer({ port, dev = false, stdio = 'inherit' }) {
  const url = `http://127.0.0.1:${port}`
  if (await fetch(url).then(() => true, () => false)) throw Error(`Sandbox port ${port} is already in use.`)
  const args = ['node_modules/vite/bin/vite.js', ...(dev ? [] : ['preview']), '--config', 'sandbox/vite.config.ts', '--port', String(port), '--strictPort']
  const server = spawn(process.execPath, args, { stdio })
  try {
    for (let attempt = 0; attempt < 300; attempt++) {
      if (server.exitCode !== null || server.signalCode !== null) throw Error('Sandbox server exited during startup.')
      if (await fetch(url).then(response => response.ok, () => false)) return { server, url }
      await delay(100)
    }
    throw Error('Sandbox server did not start within 30 seconds.')
  } catch (error) {
    server.kill()
    throw error
  }
}
