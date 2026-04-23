import { v4 as uuidv4 } from 'uuid'
import { AudioFingerprint } from '../types'
import { libraryDB } from './indexedDB'

const FINGERPRINT_VERSION = 1
const FFT_SIZE = 4096
const HOP_SIZE = 2048
const PEAK_THRESHOLD = 0.7
const MIN_PEAK_DISTANCE = 3

export interface FingerprintConfig {
  fftSize?: number
  hopSize?: number
  peakThreshold?: number
  minPeakDistance?: number
  sampleRate?: number
}

interface SpectrogramPoint {
  time: number
  frequency: number
  magnitude: number
}

interface Peak {
  timeBin: number
  freqBin: number
  magnitude: number
}

interface HashPair {
  hash: string
  time: number
}

export class AudioFingerprinter {
  private config: Required<FingerprintConfig>
  private audioContext: AudioContext | null = null

  constructor(config: FingerprintConfig = {}) {
    this.config = {
      fftSize: config.fftSize || FFT_SIZE,
      hopSize: config.hopSize || HOP_SIZE,
      peakThreshold: config.peakThreshold || PEAK_THRESHOLD,
      minPeakDistance: config.minPeakDistance || MIN_PEAK_DISTANCE,
      sampleRate: config.sampleRate || 44100
    }
  }

  private initAudioContext(): AudioContext {
    if (!this.audioContext) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      this.audioContext = new AudioContextClass({
        sampleRate: this.config.sampleRate
      })
    }
    return this.audioContext
  }

  async generateFingerprintFromFile(
    file: File,
    songId?: string
  ): Promise<AudioFingerprint> {
    const arrayBuffer = await file.arrayBuffer()
    return this.generateFingerprint(arrayBuffer, songId)
  }

  async generateFingerprint(
    audioData: ArrayBuffer,
    songId?: string
  ): Promise<AudioFingerprint> {
    const ctx = this.initAudioContext()
    const audioBuffer = await ctx.decodeAudioData(audioData)
    
    const monoBuffer = this.convertToMono(audioBuffer)
    const spectrogram = this.computeSpectrogram(monoBuffer)
    const peaks = this.findPeaks(spectrogram)
    const hash = this.generateHash(peaks)

    return {
      id: uuidv4(),
      songId: songId || uuidv4(),
      hash: this.compressHash(hash),
      confidence: 1.0,
      createdAt: new Date().toISOString()
    }
  }

  async generateFingerprintFromMicrophone(
    duration: number = 10
  ): Promise<AudioFingerprint> {
    const ctx = this.initAudioContext()
    
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('您的浏览器不支持麦克风访问功能')
    }

    let stream: MediaStream | null = null
    
    try {
      stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      })
    } catch (error) {
      const err = error as Error
      if (err.name === 'NotAllowedError') {
        throw new Error('麦克风权限被拒绝，请在浏览器设置中允许访问麦克风')
      } else if (err.name === 'NotFoundError') {
        throw new Error('未检测到麦克风设备，请确保设备已连接')
      } else {
        throw new Error(`无法访问麦克风: ${err.message}`)
      }
    }

    try {
      const source = ctx.createMediaStreamSource(stream)
      const bufferSize = 2048
      const recordedData: Float32Array[] = []
      
      let scriptProcessor: ScriptProcessorNode | null = null
      
      try {
        scriptProcessor = ctx.createScriptProcessor(bufferSize, 1, 1)
        
        return new Promise((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            if (scriptProcessor) {
              scriptProcessor.onaudioprocess = null
              source.disconnect()
              scriptProcessor.disconnect()
            }
            stream?.getTracks().forEach(track => track.stop())
            
            try {
              const totalSamples = recordedData.reduce((sum, chunk) => sum + chunk.length, 0)
              const mergedData = new Float32Array(totalSamples)
              let offset = 0
              
              for (const chunk of recordedData) {
                mergedData.set(chunk, offset)
                offset += chunk.length
              }
              
              const recordedBuffer = ctx.createBuffer(1, mergedData.length, ctx.sampleRate)
              recordedBuffer.getChannelData(0).set(mergedData)
              
              const monoBuffer = this.convertToMono(recordedBuffer)
              const spectrogram = this.computeSpectrogram(monoBuffer)
              const peaks = this.findPeaks(spectrogram)
              const hash = this.generateHash(peaks)
              
              const fingerprint: AudioFingerprint = {
                id: uuidv4(),
                songId: uuidv4(),
                hash: this.compressHash(hash),
                confidence: 1.0,
                createdAt: new Date().toISOString()
              }
              
              resolve(fingerprint)
            } catch (err) {
              const error = err as Error
              reject(new Error(`音频处理失败: ${error.message}`))
            }
          }, duration * 1000)
          
          scriptProcessor!.onaudioprocess = (e) => {
            const inputData = e.inputBuffer.getChannelData(0)
            recordedData.push(new Float32Array(inputData))
          }
          
          source.connect(scriptProcessor!)
          scriptProcessor!.connect(ctx.destination)
          
        })
      } catch (error) {
        stream.getTracks().forEach(track => track.stop())
        const err = error as Error
        throw new Error(`音频录制失败: ${err.message}`)
      }
      
    } catch (error) {
      stream.getTracks().forEach(track => track.stop())
      throw error
    }
  }

  private convertToMono(audioBuffer: AudioBuffer): Float32Array {
    const numberOfChannels = audioBuffer.numberOfChannels
    const length = audioBuffer.length
    
    if (numberOfChannels === 1) {
      return audioBuffer.getChannelData(0)
    }
    
    const monoData = new Float32Array(length)
    const channelData = []
    
    for (let i = 0; i < numberOfChannels; i++) {
      channelData.push(audioBuffer.getChannelData(i))
    }
    
    for (let i = 0; i < length; i++) {
      let sum = 0
      for (let ch = 0; ch < numberOfChannels; ch++) {
        sum += channelData[ch][i]
      }
      monoData[i] = sum / numberOfChannels
    }
    
    return monoData
  }

  private computeSpectrogram(audioData: Float32Array): number[][] {
    const { fftSize, hopSize } = this.config
    
    const numFrames = Math.floor((audioData.length - fftSize) / hopSize) + 1
    const spectrogram: number[][] = []
    const frequencyBinCount = fftSize / 2
    
    for (let frame = 0; frame < numFrames; frame++) {
      const start = frame * hopSize
      let frameData = audioData.slice(start, start + fftSize)
      
      if (frameData.length < fftSize) {
        const padded = new Float32Array(fftSize)
        padded.set(frameData)
        frameData = padded
      }
      
      const windowed = this.applyWindow(frameData, fftSize)
      const fftResult = this.performFFT(windowed)
      
      const magnitudes = new Array(frequencyBinCount).fill(0)
      for (let i = 0; i < frequencyBinCount; i++) {
        const real = fftResult.real[i]
        const imag = fftResult.imag[i]
        magnitudes[i] = Math.sqrt(real * real + imag * imag)
      }
      
      spectrogram.push(magnitudes)
    }
    
    return spectrogram
  }

  private applyWindow(data: Float32Array, size: number): Float32Array {
    const windowed = new Float32Array(data)
    for (let i = 0; i < size && i < data.length; i++) {
      this.hann(i, size, windowed)
    }
    return windowed
  }

  private hann(n: number, N: number, output: Float32Array): void {
    const value = 0.5 * (1 - Math.cos(2 * Math.PI * n / N))
    output[n] *= value
  }

  private performFFT(data: Float32Array): { real: Float32Array; imag: Float32Array } {
    const n = data.length
    const real = new Float32Array(data)
    const imag = new Float32Array(n).fill(0)
    
    const bits = Math.log2(n)
    for (let i = 0; i < n; i++) {
      const j = this.reverseBits(i, bits)
      if (j > i) {
        [real[i], real[j]] = [real[j], real[i]]
        [imag[i], imag[j]] = [imag[j], imag[i]]
      }
    }
    
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len
      const wlen = { real: Math.cos(ang), imag: Math.sin(ang) }
      
      for (let i = 0; i < n; i += len) {
        let w = { real: 1, imag: 0 }
        
        for (let j = 0; j < len / 2; j++) {
          const uIdx = i + j
          const vIdx = i + j + len / 2
          
          const vReal = real[vIdx] * w.real - imag[vIdx] * w.imag
          const vImag = real[vIdx] * w.imag + imag[vIdx] * w.real
          
          real[vIdx] = real[uIdx] - vReal
          imag[vIdx] = imag[uIdx] - vImag
          real[uIdx] += vReal
          imag[uIdx] += vImag
          
          const nextWReal = w.real * wlen.real - w.imag * wlen.imag
          const nextWImag = w.real * wlen.imag + w.imag * wlen.real
          w = { real: nextWReal, imag: nextWImag }
        }
      }
    }
    
    return { real, imag }
  }

  private reverseBits(x: number, bits: number): number {
    let y = 0
    for (let i = 0; i < bits; i++) {
      y = (y << 1) | (x & 1)
      x >>= 1
    }
    return y
  }

  private findPeaks(spectrogram: number[][]): Peak[] {
    const { peakThreshold, minPeakDistance } = this.config
    const peaks: Peak[] = []
    
    const maxMagnitude = Math.max(...spectrogram.flat())
    
    for (let t = minPeakDistance; t < spectrogram.length - minPeakDistance; t++) {
      const frame = spectrogram[t]
      
      for (let f = minPeakDistance; f < frame.length - minPeakDistance; f++) {
        const magnitude = frame[f]
        
        if (magnitude < peakThreshold * maxMagnitude) continue
        
        let isPeak = true
        for (let dt = -minPeakDistance; dt <= minPeakDistance && isPeak; dt++) {
          for (let df = -minPeakDistance; df <= minPeakDistance && isPeak; df++) {
            if (dt === 0 && df === 0) continue
            
            const neighbor = spectrogram[t + dt]?.[f + df]
            if (neighbor !== undefined && neighbor >= magnitude) {
              isPeak = false
            }
          }
        }
        
        if (isPeak) {
          peaks.push({
            timeBin: t,
            freqBin: f,
            magnitude
          })
        }
      }
    }
    
    peaks.sort((a, b) => b.magnitude - a.magnitude)
    return peaks.slice(0, 500)
  }

  private generateHash(peaks: Peak[]): HashPair[] {
    const hashPairs: HashPair[] = []
    const targetZoneSize = 5
    
    for (let i = 0; i < peaks.length; i++) {
      const anchor = peaks[i]
      
      for (let j = 1; j <= targetZoneSize && i + j < peaks.length; j++) {
        const target = peaks[i + j]
        
        const timeDelta = target.timeBin - anchor.timeBin
        const freqDelta = target.freqBin - anchor.freqBin
        
        if (timeDelta > 0 && timeDelta < 200) {
          const hash = this.hashPointPair(
            anchor.freqBin,
            target.freqBin,
            timeDelta
          )
          
          hashPairs.push({
            hash,
            time: anchor.timeBin
          })
        }
      }
    }
    
    return hashPairs
  }

  private hashPointPair(f1: number, f2: number, deltaT: number): string {
    return `${f1.toString(16)}-${f2.toString(16)}-${deltaT.toString(16)}`
  }

  private compressHash(hashPairs: HashPair[]): string {
    const sortedHashes = [...hashPairs]
      .sort((a, b) => a.time - b.time)
      .map(p => p.hash)
      .join('|')
    
    let hash = 5381
    for (let i = 0; i < sortedHashes.length; i++) {
      hash = ((hash << 5) + hash + sortedHashes.charCodeAt(i))
      hash = hash >>> 0
    }
    
    return hash.toString(16).padStart(32, '0')
  }

  compareFingerprints(hash1: string, hash2: string): number {
    if (hash1.length !== hash2.length) return 0
    
    let matches = 0
    const total = Math.min(hash1.length, hash2.length)
    
    for (let i = 0; i < total; i++) {
      if (hash1[i] === hash2[i]) {
        matches++
      }
    }
    
    return matches / total
  }

  async recognizeAudio(
    sampleFingerprint: AudioFingerprint,
    threshold: number = 0.7
  ): Promise<{ 
    recognized: boolean; match?: AudioFingerprint; confidence: number }> {
    const allFingerprints = await libraryDB.searchFingerprint(
      sampleFingerprint.hash,
      threshold
    )
    
    if (allFingerprints) {
      const confidence = this.compareFingerprints(
        sampleFingerprint.hash,
        allFingerprints.hash
      )
      
      if (confidence >= threshold) {
        return {
          recognized: true,
          match: allFingerprints,
          confidence
        }
      }
    }
    
    return {
      recognized: false,
      confidence: 0
    }
  }

  async saveFingerprint(fingerprint: AudioFingerprint): Promise<void> {
    await libraryDB.addFingerprint(fingerprint)
  }

  dispose(): void {
    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }
  }
}

export const fingerprinter = new AudioFingerprinter()
