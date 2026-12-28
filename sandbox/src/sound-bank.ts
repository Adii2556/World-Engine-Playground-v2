/// <reference types="vite/client" />
/** Offline one-shot sound pool. Paths refer to prepared local CC0 assets. */
export type SoundCue = 'cast' | 'impact' | 'footstep' | 'fire' | 'energy' | 'create' | 'destroy'
const FILES: Record<SoundCue, string> = {
  cast: 'cast.wav', impact: 'impact-sound.wav', footstep: 'footstep.wav',
  fire: 'fire-sound.wav', energy: 'energy-sound.wav', create: 'create-sound.wav', destroy: 'destroy-sound.wav',
}
export class SoundBank {
  private pools = new Map<SoundCue, HTMLAudioElement[]>()
  private cursor = new Map<SoundCue, number>()
  muted = false
  constructor(private base = import.meta.env.BASE_URL + 'assets/') {}
  /** Invoke from or after a user gesture; rejected autoplay is safely ignored. */
  play(cue: SoundCue, volume = 0.35, rate = 1): void {
    if (this.muted) return
    let pool = this.pools.get(cue)
    if (!pool) {
      pool = Array.from({ length: cue === 'impact' || cue === 'footstep' ? 4 : 2 }, () => {
        const audio = new Audio(this.base + FILES[cue])
        audio.preload = 'auto'
        return audio
      })
      this.pools.set(cue, pool)
    }
    const index = (this.cursor.get(cue) ?? 0) % pool.length
    this.cursor.set(cue, index + 1)
    const sound = pool[index]
    sound.pause()
    sound.currentTime = 0
    sound.volume = Math.max(0, Math.min(1, volume))
    sound.playbackRate = Math.max(0.5, Math.min(2, rate))
    void sound.play().catch(() => {})
  }
  dispose(): void {
    for (const pool of this.pools.values()) for (const sound of pool) { sound.pause(); sound.removeAttribute('src'); sound.load() }
    this.pools.clear()
    this.cursor.clear()
  }
}