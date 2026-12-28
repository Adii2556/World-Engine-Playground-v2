import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { createWorkspaceSaveHandler } from '../vite.config'
import { scenario } from '../src/scenarios/library'
import { defaultSettings } from '../src/engine/costs'

const directories: string[] = []
function handler() {
  const dir = mkdtempSync(join(tmpdir(), 'wep-mirror-'))
  directories.push(dir)
  const save = createWorkspaceSaveHandler(dir)
  return {
    dir,
    post(body: string | Buffer) {
      return new Promise<number>((resolve) => {
        const request = Object.assign(new PassThrough(), { method: 'POST', url: '/__workspace/save' })
        const response = { statusCode: 200, setHeader() {}, end() { resolve(this.statusCode) } }
        save(request, response, () => resolve(404))
        request.end(body)
      })
    },
  }
}
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})
function payload(id = 'sample', source = 'Print(1)') {
  const world = scenario()
  return { version: 2, tabs: [{ id, name: 'Sample', source }], active: id,
    library: [], world, baseline: world, settings: defaultSettings, scenarios: [], font: 13 }
}
describe('local workspace mirror', () => {
  it('mirrors saved spell source and retains previous saved IDs on subsequent saves', async () => {
    const { dir, post } = handler()
    expect(await post(JSON.stringify(payload()))).toBe(200)
    expect(await post(JSON.stringify(payload('second', 'Print(2)')))).toBe(200)
    expect(readFileSync(join(dir, 'spells', 'Sample__sample.spell'), 'utf8')).toBe('Print(1)')
    expect(readFileSync(join(dir, 'spells', 'Sample__second.spell'), 'utf8')).toBe('Print(2)')
    expect(JSON.parse(readFileSync(join(dir, 'workspace.json'), 'utf8')).library).toHaveLength(2)
  })
  it('rejects unsafe spell IDs and malformed workspace requests before writing files', async () => {
    const { dir, post } = handler()
    expect(await post(JSON.stringify(payload('../escape')))).toBe(400)
    expect(await post('invalid JSON')).toBe(400)
    expect(await post(JSON.stringify({ tabs: [] }))).toBe(400)
    expect(readdirSync(dir)).toEqual([])
  })
  it('rejects oversized requests without retaining their contents', async () => {
    const { dir, post } = handler()
    expect(await post(Buffer.alloc(16 * 1024 * 1024 + 1))).toBe(413)
    expect(readdirSync(dir)).toEqual([])
  })
})
