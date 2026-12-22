import type { CombatAudioCue, CombatAudioSink } from '../combat/types'

export type GameAudioCue =
  | CombatAudioCue
  | 'level-up'
  | 'pickup'
  | 'rare-drop'
  | 'equip'
  | 'victory'
  | 'defeat'
  | 'ui-click'
  | 'crit-hit'
  | 'reliquary-open'
  | 'reliquary-legendary'
  | 'boss-telegraph-molten'
  | 'boss-telegraph-astral'
  | 'boss-enrage-sting'
  | 'parry-glint'
  | 'urn-break'

export interface AudioSettings {
  muted: boolean
  masterVolume: number
  sfxVolume: number
}

export const DEFAULT_AUDIO_SETTINGS: Readonly<AudioSettings> = {
  muted: false,
  masterVolume: 0.7,
  sfxVolume: 0.8,
}

export type AudioEngineState = 'unavailable' | 'uninitialized' | 'suspended' | 'running' | 'muted'
export type MusicIntensity = 'explore' | 'combat' | 'boss'

/**
 * Original procedural Web Audio synthesizer for PROJECT ECLIPSE.
 * Unlocks lazily on the first user gesture, suspends automatically when the tab hides,
 * and requires zero external audio files or network requests.
 */
export class AudioEngine implements CombatAudioSink {
  private context: AudioContext | null = null
  private masterGain: GainNode | null = null
  private bgmGain: GainNode | null = null
  private bgmTimer: number | null = null
  private bgmStep = 0
  private musicIntensity: MusicIntensity = 'explore'
  private noiseBuffer: AudioBuffer | null = null
  private settings: AudioSettings
  private unlocked = false
  private disposed = false
  private lastPlayedAt = new Map<GameAudioCue, number>()

  constructor(initial?: Partial<AudioSettings>) {
    this.settings = {
      muted: Boolean(initial?.muted ?? DEFAULT_AUDIO_SETTINGS.muted),
      masterVolume: clamp01(initial?.masterVolume ?? DEFAULT_AUDIO_SETTINGS.masterVolume),
      sfxVolume: clamp01(initial?.sfxVolume ?? DEFAULT_AUDIO_SETTINGS.sfxVolume),
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.addEventListener('pointerdown', this.handleGesture, { passive: true })
      window.addEventListener('keydown', this.handleGesture, { passive: true })
      document.addEventListener('visibilitychange', this.handleVisibilityChange)
    }
  }

  unlock(): void {
    if (this.disposed || typeof window === 'undefined') return
    const AudioCtx = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    if (!this.context) {
      try {
        this.context = new AudioCtx()
        this.masterGain = this.context.createGain()
        this.masterGain.connect(this.context.destination)
        this.bgmGain = this.context.createGain()
        this.bgmGain.gain.value = 0.16
        this.bgmGain.connect(this.masterGain)
        this.syncGain()
        this.noiseBuffer = createNoiseBuffer(this.context)
        this.startGothicAmbience()
      } catch {
        this.context = null
        return
      }
    }

    this.unlocked = true
    if (this.context.state === 'suspended' && !this.settings.muted && document.visibilityState === 'visible') {
      void this.context.resume().catch(() => {})
    }
  }

  setSettings(next: Partial<AudioSettings>): void {
    if (typeof next.muted === 'boolean') this.settings.muted = next.muted
    if (typeof next.masterVolume === 'number') this.settings.masterVolume = clamp01(next.masterVolume)
    if (typeof next.sfxVolume === 'number') this.settings.sfxVolume = clamp01(next.sfxVolume)
    this.syncGain()
    if (!this.settings.muted && this.unlocked && this.context?.state === 'suspended') {
      void this.context.resume().catch(() => {})
    }
  }

  getSettings(): Readonly<AudioSettings> {
    return { ...this.settings }
  }

  setMusicIntensity(next: MusicIntensity): void {
    this.musicIntensity = next
  }

  getMusicIntensity(): MusicIntensity {
    return this.musicIntensity
  }

  getState(): AudioEngineState {
    if (typeof window === 'undefined') return 'unavailable'
    const hasApi = Boolean(
      window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext,
    )
    if (!hasApi) return 'unavailable'
    if (this.settings.muted) return 'muted'
    if (!this.context) return 'uninitialized'
    return this.context.state === 'running' ? 'running' : 'suspended'
  }

  play(cue: GameAudioCue): void {
    if (this.disposed || this.settings.muted) return
    if (this.settings.masterVolume <= 0 || this.settings.sfxVolume <= 0) return
    if (!this.context || !this.masterGain || this.context.state !== 'running') return

    const nowMs = performance.now()
    const prev = this.lastPlayedAt.get(cue) ?? 0
    if (nowMs - prev < 45) return
    this.lastPlayedAt.set(cue, nowMs)

    const t = this.context.currentTime
    switch (cue) {
      case 'attack-swing-light':
        this.playNoise(t, 0.09, 950, 0.14)
        this.playTone(t, 'triangle', 190, 95, 0.08, 0.14)
        return
      case 'attack-swing-heavy':
        this.playNoise(t, 0.14, 620, 0.2)
        this.playTone(t, 'sawtooth', 145, 58, 0.16, 0.18)
        return
      case 'bolt-cast':
        this.playTone(t, 'triangle', 580, 260, 0.09, 0.14)
        return
      case 'attack-hit':
        this.playNoise(t, 0.075, 1350, 0.19)
        this.playTone(t, 'sine', 115, 42, 0.09, 0.24)
        this.playTone(t, 'square', 220, 88, 0.065, 0.13)
        return
      case 'skill-cleave':
        this.playNoise(t, 0.26, 520, 0.26)
        this.playTone(t, 'sine', 95, 34, 0.26, 0.28)
        this.playTone(t, 'sawtooth', 165, 52, 0.24, 0.2)
        return
      case 'skill-nova':
        this.playTone(t, 'sine', 260, 520, 0.24, 0.16)
        this.playTone(t + 0.04, 'triangle', 390, 180, 0.26, 0.14)
        return
      case 'skill-volley':
        this.playTone(t, 'triangle', 740, 340, 0.08, 0.13)
        this.playTone(t + 0.04, 'triangle', 820, 360, 0.08, 0.11)
        return
      case 'skill-frost':
        this.playNoise(t, 0.2, 2400, 0.16)
        this.playTone(t, 'sine', 880, 440, 0.22, 0.13)
        return
      case 'skill-lance':
        this.playTone(t, 'sawtooth', 920, 280, 0.16, 0.15)
        return
      case 'skill-buff':
        this.playTone(t, 'triangle', 220, 330, 0.16, 0.16)
        this.playTone(t + 0.08, 'triangle', 330, 440, 0.18, 0.14)
        return
      case 'dodge':
        this.playNoise(t, 0.11, 1450, 0.14)
        this.playTone(t, 'sine', 310, 180, 0.1, 0.08)
        return
      case 'parry-clang':
        // Visceral Sekiro / Gate of Mists metallic steel-clash chime
        this.playNoise(t, 0.06, 3600, 0.22)
        this.playTone(t, 'triangle', 1680, 1520, 0.26, 0.22)
        this.playTone(t, 'sine', 2540, 2410, 0.34, 0.18)
        this.playTone(t + 0.02, 'sine', 3380, 3180, 0.38, 0.11)
        return
      case 'poise-break':
        // Heavy sub-bass guard shatter + resonant crystalline bell
        this.playNoise(t, 0.18, 920, 0.26)
        this.playTone(t, 'sine', 112, 34, 0.34, 0.32)
        this.playTone(t + 0.03, 'triangle', 640, 960, 0.28, 0.16)
        return
      case 'boss-horn':
        // Ominous dark-fantasy gothic war horn chord (D2 + A2 + F3)
        this.playTone(t, 'sawtooth', 73.4, 71.8, 0.95, 0.18)
        this.playTone(t + 0.04, 'sawtooth', 110.0, 108.4, 0.9, 0.14)
        this.playTone(t + 0.08, 'triangle', 174.6, 169.0, 0.85, 0.12)
        return
      case 'enemy-telegraph':
        this.playTone(t, 'sawtooth', 165, 195, 0.14, 0.11)
        return
      case 'boss-telegraph':
        this.playTone(t, 'sawtooth', 105, 82, 0.3, 0.18)
        return
      case 'enemy-hit':
      case 'player-hit':
        this.playTone(t, 'sawtooth', 135, 58, 0.12, 0.19)
        return
      case 'enemy-death':
        this.playTone(t, 'triangle', 220, 72, 0.2, 0.15)
        return
      case 'boss-death':
        this.playNoise(t, 0.45, 380, 0.24)
        this.playTone(t, 'sawtooth', 130, 42, 0.5, 0.22)
        return
      case 'player-death':
      case 'defeat':
        this.playTone(t, 'triangle', 196, 130, 0.28, 0.18)
        this.playTone(t + 0.22, 'triangle', 146, 98, 0.42, 0.18)
        return
      case 'pickup':
        this.playTone(t, 'sine', 520, 740, 0.1, 0.12)
        return
      case 'rare-drop':
        // Majestic dark-fantasy legendary chime chord fanfare (D5 - A5 - D6 - F6)
        this.playTone(t, 'sine', 587.3, 587.3, 0.45, 0.16)
        this.playTone(t + 0.07, 'triangle', 880, 880, 0.42, 0.15)
        this.playTone(t + 0.15, 'sine', 1174.7, 1174.7, 0.52, 0.16)
        this.playTone(t + 0.24, 'triangle', 1396.9, 1396.9, 0.55, 0.11)
        return
      case 'equip':
        this.playTone(t, 'triangle', 340, 460, 0.08, 0.11)
        return
      case 'level-up':
        this.playTone(t, 'triangle', 293, 440, 0.2, 0.16)
        this.playTone(t + 0.12, 'triangle', 440, 587, 0.28, 0.16)
        return
      case 'victory':
        this.playTone(t, 'triangle', 293, 293, 0.18, 0.16)
        this.playTone(t + 0.15, 'triangle', 370, 370, 0.18, 0.16)
        this.playTone(t + 0.3, 'triangle', 440, 587, 0.42, 0.18)
        return
      case 'ui-click':
        this.playTone(t, 'sine', 420, 360, 0.045, 0.07)
        return
      case 'crit-hit':
        // Crisp metallic critical strike ring + deep impact punch
        this.playNoise(t, 0.09, 2400, 0.16)
        this.playTone(t, 'sine', 165, 52, 0.11, 0.22)
        this.playTone(t + 0.01, 'triangle', 1240, 1680, 0.14, 0.11)
        return
      case 'reliquary-open':
        // Heavy arcane chest unlatch + rising shimmer
        this.playTone(t, 'triangle', 220, 330, 0.16, 0.14)
        this.playTone(t + 0.08, 'sine', 440, 660, 0.22, 0.14)
        this.playTone(t + 0.16, 'triangle', 660, 880, 0.28, 0.13)
        return
      case 'reliquary-legendary':
        // Grand cathedral golden arpeggio fanfare (D5 - F#5 - A5 - D6 - F#6)
        this.playNoise(t, 0.25, 1800, 0.14)
        this.playTone(t, 'sawtooth', 146.8, 146.8, 0.7, 0.14)
        this.playTone(t + 0.04, 'triangle', 587.3, 587.3, 0.55, 0.17)
        this.playTone(t + 0.11, 'sine', 740.0, 740.0, 0.52, 0.16)
        this.playTone(t + 0.18, 'triangle', 880.0, 880.0, 0.58, 0.17)
        this.playTone(t + 0.26, 'sine', 1174.7, 1174.7, 0.68, 0.18)
        this.playTone(t + 0.34, 'triangle', 1480.0, 1480.0, 0.72, 0.13)
        return
      case 'boss-telegraph-molten':
        // Deep volcanic furnace rumble for Molten Colossus slams/fissures
        this.playNoise(t, 0.32, 280, 0.22)
        this.playTone(t, 'sawtooth', 88, 36, 0.36, 0.24)
        this.playTone(t + 0.05, 'sine', 64, 28, 0.34, 0.22)
        return
      case 'boss-telegraph-astral':
        // Crystalline void resonance for Astral Hierophant beams/volleys
        this.playTone(t, 'sine', 620, 1180, 0.28, 0.14)
        this.playTone(t + 0.04, 'triangle', 930, 1520, 0.24, 0.11)
        this.playNoise(t + 0.02, 0.18, 2800, 0.08)
        return
      case 'boss-enrage-sting':
        // Dramatic Phase II Boss Enrage brass/organ swell
        this.playNoise(t, 0.42, 420, 0.2)
        this.playTone(t, 'sawtooth', 110, 73.42, 0.62, 0.2)
        this.playTone(t + 0.06, 'sawtooth', 164.81, 146.83, 0.58, 0.16)
        this.playTone(t + 0.12, 'triangle', 440, 293.66, 0.54, 0.14)
        return
      case 'parry-glint':
        // Crisp Sekiro / Gate-of-Mists metallic sword glint chime before parryable Boss strike
        this.playTone(t, 'sine', 1680, 2420, 0.16, 0.14)
        this.playTone(t + 0.02, 'triangle', 2280, 3120, 0.14, 0.09)
        return
      case 'urn-break':
        // Ceramic shatter burst + tiny metallic coin clink
        this.playNoise(t, 0.14, 1900, 0.2)
        this.playTone(t, 'triangle', 420, 140, 0.11, 0.15)
        this.playTone(t + 0.05, 'sine', 1320, 1760, 0.09, 0.1)
        return
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.removeEventListener('pointerdown', this.handleGesture)
      window.removeEventListener('keydown', this.handleGesture)
      document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    }
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer)
      this.bgmTimer = null
    }
    if (this.context) {
      void this.context.close().catch(() => {})
      this.context = null
      this.masterGain = null
      this.bgmGain = null
      this.noiseBuffer = null
    }
  }

  private handleGesture = (): void => {
    this.unlock()
  }

  private handleVisibilityChange = (): void => {
    if (!this.context) return
    if (document.visibilityState === 'hidden') {
      if (this.context.state === 'running') void this.context.suspend().catch(() => {})
    } else if (this.unlocked && !this.settings.muted && this.context.state === 'suspended') {
      void this.context.resume().catch(() => {})
    }
  }

  private startGothicAmbience(): void {
    if (this.bgmTimer !== null || typeof window === 'undefined') return
    // Adaptive Gothic Symphony: Explore (solemn organ), Combat (driving drums + bass), Boss (epic brass + rapid war-drums)
    const progression: ReadonlyArray<readonly [number, number, number]> = [
      [73.42, 110.0, 174.61], // Dm
      [58.27, 87.31, 174.61], // Bb
      [65.41, 98.0, 196.0],   // C
      [55.0, 82.41, 164.81],  // A
    ]
    const bossProgression: ReadonlyArray<readonly [number, number, number]> = [
      [73.42, 110.0, 146.83], // Dm power
      [58.27, 87.31, 116.54], // Bb power
      [98.0, 146.83, 196.0],  // Gm power
      [82.41, 110.0, 164.81], // A tension
    ]

    const triggerDrum = (t: number, startHz: number, endHz: number, peak: number): void => {
      if (!this.context || !this.bgmGain) return
      const drumOsc = this.context.createOscillator()
      const drumGain = this.context.createGain()
      drumOsc.type = 'sine'
      drumOsc.frequency.setValueAtTime(startHz, t)
      drumOsc.frequency.exponentialRampToValueAtTime(endHz, t + 0.34)
      drumGain.gain.setValueAtTime(0.001, t)
      drumGain.gain.linearRampToValueAtTime(peak, t + 0.025)
      drumGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42)
      drumOsc.connect(drumGain)
      drumGain.connect(this.bgmGain)
      drumOsc.start(t)
      drumOsc.stop(t + 0.45)
    }

    const playTick = (): void => {
      if (this.disposed || this.settings.muted || !this.context || !this.bgmGain || this.context.state !== 'running') {
        return
      }
      const t = this.context.currentTime
      const step = this.bgmStep
      this.bgmStep += 1
      const mode = this.musicIntensity
      const barLength = mode === 'explore' ? 6 : 4
      const beatInBar = step % barLength
      const barIndex = Math.floor(step / barLength)

      if (beatInBar === 0) {
        const chords = mode === 'boss' ? bossProgression : progression
        const chord = chords[barIndex % chords.length]
        const chordDur = mode === 'explore' ? 3.8 : 2.55
        const filterPeak = mode === 'boss' ? 880 : mode === 'combat' ? 560 : 400
        const vol = mode === 'boss' ? 0.19 : mode === 'combat' ? 0.16 : 0.13

        for (const freq of chord) {
          const osc = this.context.createOscillator()
          const filter = this.context.createBiquadFilter()
          const gain = this.context.createGain()
          osc.type = 'sawtooth'
          osc.frequency.setValueAtTime(freq, t)
          filter.type = 'lowpass'
          filter.frequency.setValueAtTime(240, t)
          filter.frequency.linearRampToValueAtTime(filterPeak, t + chordDur * 0.45)
          filter.frequency.linearRampToValueAtTime(220, t + chordDur)
          gain.gain.setValueAtTime(0.0001, t)
          gain.gain.linearRampToValueAtTime(vol, t + (mode === 'boss' ? 0.25 : 0.7))
          gain.gain.exponentialRampToValueAtTime(0.0001, t + chordDur)
          osc.connect(filter)
          filter.connect(gain)
          gain.connect(this.bgmGain)
          osc.start(t)
          osc.stop(t + chordDur + 0.05)
        }
        triggerDrum(t, mode === 'boss' ? 78 : 64, 34, mode === 'boss' ? 0.42 : 0.28)
      } else if (mode === 'explore' && (beatInBar === 2 || beatInBar === 4)) {
        // Subtle Eastern Xianxia Guqin pentatonic plucked chime (D4-F4-G4-A4-C5-D5)
        const guqinScale = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33]
        const note = guqinScale[(barIndex * 3 + step) % guqinScale.length]
        const osc = this.context.createOscillator()
        const gain = this.context.createGain()
        const lp = this.context.createBiquadFilter()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(note, t)
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(1650, t)
        lp.frequency.exponentialRampToValueAtTime(340, t + 1.35)
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.linearRampToValueAtTime(0.065, t + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.45)
        osc.connect(lp)
        lp.connect(gain)
        gain.connect(this.bgmGain)
        osc.start(t)
        osc.stop(t + 1.5)
      } else if (mode === 'combat' && beatInBar === 2) {
        triggerDrum(t, 68, 36, 0.24)
      } else if (mode === 'boss') {
        // Driving boss percussion + high tense string ostinato on off-beats
        triggerDrum(t, beatInBar === 2 ? 74 : 62, 34, beatInBar === 2 ? 0.36 : 0.22)
        const ostinatoNotes = [293.66, 349.23, 329.63, 440.0] // D4 F4 E4 A4
        const freq = ostinatoNotes[step % ostinatoNotes.length]
        const osc = this.context.createOscillator()
        const gain = this.context.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.linearRampToValueAtTime(0.09, t + 0.04)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.52)
        osc.connect(gain)
        gain.connect(this.bgmGain)
        osc.start(t)
        osc.stop(t + 0.55)
      }
    }
    playTick()
    this.bgmTimer = window.setInterval(playTick, 650)
  }

  private syncGain(): void {
    if (!this.masterGain || !this.context) return
    const level = this.settings.muted ? 0 : this.settings.masterVolume * this.settings.sfxVolume
    this.masterGain.gain.setTargetAtTime(level, this.context.currentTime, 0.015)
  }

  private playTone(
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    gainPeak: number,
  ): void {
    if (!this.context || !this.masterGain) return
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(startFreq, startTime)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration)
    gain.gain.setValueAtTime(0.0001, startTime)
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)
    osc.connect(gain)
    gain.connect(this.masterGain)
    osc.start(startTime)
    osc.stop(startTime + duration + 0.02)
  }

  private playNoise(
    startTime: number,
    duration: number,
    cutoffHz: number,
    gainPeak: number,
  ): void {
    if (!this.context || !this.masterGain || !this.noiseBuffer) return
    const source = this.context.createBufferSource()
    source.buffer = this.noiseBuffer
    const filter = this.context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoffHz, startTime)
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(gainPeak, startTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    source.start(startTime)
    source.stop(startTime + duration + 0.02)
  }
}

function createNoiseBuffer(context: AudioContext): AudioBuffer {
  const sampleRate = context.sampleRate
  const length = Math.floor(sampleRate * 0.5)
  const buffer = context.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1
  }
  return buffer
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.7
  return Math.max(0, Math.min(1, value))
}
