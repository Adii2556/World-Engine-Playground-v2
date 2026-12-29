import { spawn } from 'node:child_process'
import { startSandboxServer } from './sandbox-server.mjs'

const dev = process.env.WEP_SANDBOX_TEST_MODE === 'dev'
const port = Number(process.env.WEP_SANDBOX_TEST_PORT ?? (dev ? 5174 : 4174))
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid sandbox test port.')
const { server } = await startSandboxServer({ port, dev })
let runner
const stop = () => { runner?.kill(); server.kill() }
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
try {
  runner = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--config', 'sandbox/playwright.config.ts', ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, WEP_SANDBOX_TEST_EXTERNAL_SERVER: '1' },
  })
  process.exitCode = await new Promise((resolve, reject) => {
    runner.once('error', reject)
    runner.once('exit', code => resolve(code ?? 1))
  })
} finally { server.kill() }
