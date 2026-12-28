import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SoundBank } from '../sandbox/src/sound-bank'
class FakeAudio {
  static all: FakeAudio[] = []
  preload = ''; currentTime = 0; volume = 1; playbackRate = 1
  plays = 0; pauses = 0; loads = 0
  constructor(public src: string) { FakeAudio.all.push(this) }
  pause() { this.pauses++ }
  play() { this.plays++; return Promise.resolve() }
  removeAttribute(name: string) { if (name === 'src') this.src = '' }
  load() { this.loads++ }
}
beforeEach(() => { FakeAudio.all = []; vi.stubGlobal('Audio', FakeAudio) })
afterEach(() => vi.unstubAllGlobals())
it('lazily pools local sounds, clamps parameters, mutes and disposes', () => {
  const bank = new SoundBank('/offline/assets/')
  expect(FakeAudio.all).toHaveLength(0)
  for (let i = 0; i < 6; i++) bank.play('impact', 3, 4)
  expect(FakeAudio.all).toHaveLength(4)
  expect(FakeAudio.all[0].src).toBe('/offline/assets/impact-sound.wav')
  expect(FakeAudio.all[0].plays).toBe(2)
  expect(FakeAudio.all[0].volume).toBe(1)
  expect(FakeAudio.all[0].playbackRate).toBe(2)
  bank.muted = true; bank.play('cast')
  expect(FakeAudio.all).toHaveLength(4)
  bank.muted = false; bank.play('create')
  expect(FakeAudio.all[4].src).toBe('/offline/assets/create-sound.wav')
  bank.dispose()
  expect(FakeAudio.all.every(a => !a.src && a.loads === 1)).toBe(true)
})