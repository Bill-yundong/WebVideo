export interface Song {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  cover?: string
  url: string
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

export interface AudioFingerprint {
  id: string
  songId: string
  hash: string
  confidence: number
  createdAt: string
}

export interface UploadResponse {
  success: boolean
  song?: Song
  error?: string
}

export interface SearchResult {
  songs: Song[]
  total: number
  page: number
  pageSize: number
}
