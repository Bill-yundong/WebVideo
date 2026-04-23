export interface Song {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  cover?: string
  url: string
  audioBuffer?: AudioBuffer
  metadata?: {
    genre?: string
    year?: number
    trackNumber?: number
  }
  fingerprint?: string
  offline?: boolean
  createdAt: string
  updatedAt: string
}

export interface PlayerState {
  currentSong: Song | null
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  isShuffle: boolean
  repeatMode: 'off' | 'all' | 'one'
  audioContext: AudioContext | null
  audioNode: AudioBufferSourceNode | null
  gainNode: GainNode | null
  analyser: AnalyserNode | null
}

export interface LibraryState {
  songs: Song[]
  isInitialized: boolean
  isLoading: boolean
  error: string | null
}

export interface AudioFingerprint {
  id: string
  songId: string
  hash: string
  confidence: number
  createdAt: string
}

export interface WaveformData {
  peaks: number[]
  duration: number
  samples: number
}

export interface UploadSongRequest {
  title?: string
  artist?: string
  album?: string
  genre?: string
  year?: number
  trackNumber?: number
  audioFile: File
  coverImage?: File
}
