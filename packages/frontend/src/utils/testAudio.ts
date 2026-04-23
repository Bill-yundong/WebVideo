export class TestAudioGenerator {
  private audioContext: AudioContext | null = null

  private initAudioContext(): AudioContext {
    if (!this.audioContext) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      this.audioContext = new AudioContextClass({ sampleRate: 44100 })
    }
    return this.audioContext
  }

  generateTone(
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.3
  ): AudioBuffer {
    const ctx = this.initAudioContext()
    const sampleRate = ctx.sampleRate
    const numSamples = sampleRate * duration
    const buffer = ctx.createBuffer(2, numSamples, sampleRate)

    for (let channel = 0; channel < 2; channel++) {
      const channelData = buffer.getChannelData(channel)
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate
        const angle = frequency * 2 * Math.PI * t
        let sample = 0

        switch (type) {
          case 'sine':
            sample = Math.sin(angle)
            break
          case 'square':
            sample = Math.sin(angle) > 0 ? 1 : -1
            break
          case 'sawtooth':
            sample = 2 * ((t * frequency) % 1) - 1
            break
          case 'triangle':
            sample = 2 * Math.abs(2 * ((t * frequency) % 1) - 1) - 1
            break
        }

        const envelope = this.applyEnvelope(t, duration)
        channelData[i] = sample * volume * envelope
      }
    }

    return buffer
  }

  generateMelody(melody: { note: string; duration: number; type?: OscillatorType }[]): AudioBuffer {
    const ctx = this.initAudioContext()
    const sampleRate = ctx.sampleRate
    const totalDuration = melody.reduce((sum, m) => sum + m.duration, 0)
    const numSamples = Math.floor(sampleRate * totalDuration)
    const buffer = ctx.createBuffer(2, numSamples, sampleRate)

    let currentSample = 0
    const noteFrequencies: Record<string, number> = {
      'C4': 261.63, 'C#4': 277.18, 'D4': 293.66, 'D#4': 311.13,
      'E4': 329.63, 'F4': 349.23, 'F#4': 369.99, 'G4': 392.00,
      'G#4': 415.30, 'A4': 440.00, 'A#4': 466.16, 'B4': 493.88,
      'C5': 523.25, 'C#5': 554.37, 'D5': 587.33, 'D#5': 622.25,
      'E5': 659.25, 'F5': 698.46, 'F#5': 739.99, 'G5': 783.99
    }

    for (const { note, duration, type = 'sine' } of melody) {
      const frequency = noteFrequencies[note] || 440
      const noteSamples = Math.floor(sampleRate * duration)

      for (let channel = 0; channel < 2; channel++) {
        const channelData = buffer.getChannelData(channel)
        
        for (let i = 0; i < noteSamples && (currentSample + i) < numSamples; i++) {
          const t = i / sampleRate
          const angle = frequency * 2 * Math.PI * t
          let sample = 0

          switch (type) {
            case 'sine':
              sample = Math.sin(angle)
              break
            case 'square':
              sample = Math.sin(angle) > 0 ? 1 : -1
              break
            case 'sawtooth':
              sample = 2 * ((t * frequency) % 1) - 1
              break
            case 'triangle':
              sample = 2 * Math.abs(2 * ((t * frequency) % 1) - 1) - 1
              break
          }

          const envelope = this.applyEnvelope(t, duration)
          channelData[currentSample + i] = sample * 0.25 * envelope
        }
      }

      currentSample += noteSamples
    }

    return buffer
  }

  private applyEnvelope(t: number, duration: number): number {
    const attackTime = 0.1
    const releaseTime = 0.2
    const sustainLevel = 0.8

    if (t < attackTime) {
      return t / attackTime
    }

    const releaseStart = duration - releaseTime
    if (t >= releaseStart) {
      return sustainLevel * (1 - (t - releaseStart) / releaseTime)
    }

    return sustainLevel
  }

  generateChord(frequencies: number[], duration: number, type: OscillatorType = 'sine'): AudioBuffer {
    const ctx = this.initAudioContext()
    const sampleRate = ctx.sampleRate
    const numSamples = sampleRate * duration
    const buffer = ctx.createBuffer(2, numSamples, sampleRate)

    for (let channel = 0; channel < 2; channel++) {
      const channelData = buffer.getChannelData(channel)
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate
        let sample = 0

        for (const freq of frequencies) {
          const angle = freq * 2 * Math.PI * t
          let waveSample = 0

          switch (type) {
            case 'sine':
              waveSample = Math.sin(angle)
              break
            case 'square':
              waveSample = Math.sin(angle) > 0 ? 1 : -1
              break
            case 'sawtooth':
              waveSample = 2 * ((t * freq) % 1) - 1
              break
            case 'triangle':
              waveSample = 2 * Math.abs(2 * ((t * freq) % 1) - 1) - 1
              break
          }

          sample += waveSample
        }

        sample = sample / frequencies.length
        const envelope = this.applyEnvelope(t, duration)
        channelData[i] = sample * 0.3 * envelope
      }
    }

    return buffer
  }

  generateBackgroundMusic(duration: number = 60): AudioBuffer {
    const ctx = this.initAudioContext()
    const sampleRate = ctx.sampleRate
    const numSamples = sampleRate * duration
    const buffer = ctx.createBuffer(2, numSamples, sampleRate)

    const baseFrequency = 110
    const chordProgression = [
      [0, 4, 7],
      [3, 7, 10],
      [5, 9, 12],
      [0, 4, 7],
      [7, 11, 14],
      [3, 7, 10],
      [0, 4, 7],
      [5, 9, 12]
    ]

    const chordDuration = 4
    const beatDuration = 0.5

    for (let channel = 0; channel < 2; channel++) {
      const channelData = buffer.getChannelData(channel)

      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate
        let sample = 0

        const chordIndex = Math.floor(t / chordDuration) % chordProgression.length
        const chord = chordProgression[chordIndex]

        const beatTime = t % beatDuration
        const isBeat = beatTime < 0.1

        for (const semitone of chord) {
          const freq = baseFrequency * Math.pow(2, semitone / 12)
          
          const beatEnvelope = isBeat ? 0.3 : 0.15
          
          const angle = freq * 2 * Math.PI * t
          const waveSample = Math.sin(angle)
          sample += waveSample * beatEnvelope
          
          const octaveFreq = freq * 2
          const octaveAngle = octaveFreq * 2 * Math.PI * t
          sample += Math.sin(octaveAngle) * beatEnvelope * 0.3
        }

        if (isBeat) {
          const drumFreq = 80 * (1 - beatTime / 0.1)
          const drumAngle = drumFreq * 2 * Math.PI * beatTime
          const drumSample = Math.sin(drumAngle) * (1 - beatTime / 0.1)
          sample += drumSample * 0.4
        }

        const lfoFreq = 0.2
        const lfoAngle = lfoFreq * 2 * Math.PI * t
        const lfoSample = Math.sin(lfoAngle)
        sample *= 0.8 + 0.2 * lfoSample

        channelData[i] = sample * 0.25
      }
    }

    return buffer
  }

  dispose(): void {
    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }
  }
}

export const testAudioGenerator = new TestAudioGenerator()

export const generateSampleSong = (title: string, artist: string, index: number) => {
  const melodies = [
    [
      { note: 'C4', duration: 0.5, type: 'sine' },
      { note: 'D4', duration: 0.5, type: 'sine' },
      { note: 'E4', duration: 0.5, type: 'sine' },
      { note: 'F4', duration: 0.5, type: 'sine' },
      { note: 'G4', duration: 0.5, type: 'sine' },
      { note: 'A4', duration: 0.5, type: 'sine' },
      { note: 'B4', duration: 0.5, type: 'sine' },
      { note: 'C5', duration: 1.0, type: 'sine' },
    ],
    [
      { note: 'E4', duration: 0.4, type: 'square' },
      { note: 'G4', duration: 0.4, type: 'square' },
      { note: 'B4', duration: 0.4, type: 'square' },
      { note: 'A4', duration: 0.4, type: 'square' },
      { note: 'G4', duration: 0.4, type: 'square' },
      { note: 'E4', duration: 0.4, type: 'square' },
      { note: 'D4', duration: 0.4, type: 'square' },
      { note: 'C4', duration: 0.8, type: 'square' },
    ],
    [
      { note: 'C5', duration: 0.3, type: 'triangle' },
      { note: 'C4', duration: 0.3, type: 'triangle' },
      { note: 'G4', duration: 0.3, type: 'triangle' },
      { note: 'C5', duration: 0.3, type: 'triangle' },
      { note: 'E5', duration: 0.3, type: 'triangle' },
      { note: 'G4', duration: 0.3, type: 'triangle' },
      { note: 'C5', duration: 0.3, type: 'triangle' },
      { note: 'E5', duration: 0.3, type: 'triangle' },
      { note: 'G5', duration: 0.6, type: 'triangle' },
    ]
  ]

  const melody = melodies[index % melodies.length]
  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
  const generator = new TestAudioGenerator()
  const audioBuffer = generator.generateMelody(melody)
  generator.dispose()

  return {
    id: `sample-${index + 1}`,
    title,
    artist,
    album: 'Web Audio Demo',
    duration: melody.reduce((sum, m) => sum + m.duration, 0),
    cover: getDefaultCover(index),
    url: '',
    audioBuffer,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
}

export const getDefaultCover = (index: number): string => {
  const covers = [
    'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=400&h=400&fit=crop',
    'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=400&fit=crop',
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&h=400&fit=crop',
    'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&h=400&fit=crop',
    'https://images.unsplash.com/photo-1504898770365-14faca6a7320?w=400&h=400&fit=crop',
    'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400&h=400&fit=crop'
  ]
  return covers[index % covers.length]
}
