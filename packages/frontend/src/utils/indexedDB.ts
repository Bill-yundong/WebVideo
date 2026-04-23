import { openDB, DBSchema, IDBPDatabase } from 'idb'
import { Song, AudioFingerprint } from '../types'

interface WebAudioDB extends DBSchema {
  songs: {
    key: string
    value: Song
    indexes: {
      'by-title': string
      'by-artist': string
      'by-album': string
      'by-createdAt': string
      'by-offline': boolean
    }
  }
  fingerprints: {
    key: string
    value: AudioFingerprint
    indexes: {
      'by-songId': string
      'by-hash': string
    }
  }
  audioBuffers: {
    key: string
    value: {
      songId: string
      buffer: ArrayBuffer
      sampleRate: number
      duration: number
    }
    indexes: {
      'by-songId': string
    }
  }
}

const DB_NAME = 'WebAudioDB'
const DB_VERSION = 1

class LibraryDB {
  private db: IDBPDatabase<WebAudioDB> | null = null

  async init(): Promise<void> {
    if (this.db) return

    this.db = await openDB<WebAudioDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('songs')) {
          const songStore = db.createObjectStore('songs', { keyPath: 'id' })
          songStore.createIndex('by-title', 'title')
          songStore.createIndex('by-artist', 'artist')
          songStore.createIndex('by-album', 'album')
          songStore.createIndex('by-createdAt', 'createdAt')
          songStore.createIndex('by-offline', 'offline')
        }

        if (!db.objectStoreNames.contains('fingerprints')) {
          const fpStore = db.createObjectStore('fingerprints', { keyPath: 'id' })
          fpStore.createIndex('by-songId', 'songId')
          fpStore.createIndex('by-hash', 'hash')
        }

        if (!db.objectStoreNames.contains('audioBuffers')) {
          const bufferStore = db.createObjectStore('audioBuffers', { keyPath: 'songId' })
          bufferStore.createIndex('by-songId', 'songId')
        }
      }
    })
  }

  async getDB(): Promise<IDBPDatabase<WebAudioDB>> {
    if (!this.db) {
      await this.init()
    }
    if (!this.db) {
      throw new Error('Database not initialized')
    }
    return this.db
  }

  async addSong(song: Song): Promise<void> {
    const db = await this.getDB()
    await db.put('songs', song)
  }

  async getSong(id: string): Promise<Song | undefined> {
    const db = await this.getDB()
    return await db.get('songs', id)
  }

  async getAllSongs(): Promise<Song[]> {
    const db = await this.getDB()
    return await db.getAll('songs')
  }

  async updateSong(song: Song): Promise<void> {
    const db = await this.getDB()
    const existing = await db.get('songs', song.id)
    if (existing) {
      await db.put('songs', { ...existing, ...song, updatedAt: new Date().toISOString() })
    }
  }

  async deleteSong(id: string): Promise<void> {
    const db = await this.getDB()
    await db.delete('songs', id)
    await db.delete('audioBuffers', id)
    
    const tx = db.transaction('fingerprints', 'readwrite')
    const index = tx.store.index('by-songId')
    const range = IDBKeyRange.only(id)
    let cursor = await index.openCursor(range)
    while (cursor) {
      await cursor.delete()
      cursor = await cursor.continue()
    }
    await tx.done
  }

  async searchSongs(query: string): Promise<Song[]> {
    const db = await this.getDB()
    const allSongs = await db.getAll('songs')
    const queryLower = query.toLowerCase()
    
    return allSongs.filter(song => 
      song.title.toLowerCase().includes(queryLower) ||
      song.artist.toLowerCase().includes(queryLower) ||
      song.album.toLowerCase().includes(queryLower)
    )
  }

  async getSongsByArtist(artist: string): Promise<Song[]> {
    const db = await this.getDB()
    const index = db.transaction('songs').store.index('by-artist')
    return await index.getAll(artist)
  }

  async getSongsByAlbum(album: string): Promise<Song[]> {
    const db = await this.getDB()
    const index = db.transaction('songs').store.index('by-album')
    return await index.getAll(album)
  }

  async getOfflineSongs(): Promise<Song[]> {
    const db = await this.getDB()
    const index = db.transaction('songs').store.index('by-offline')
    return await index.getAll(true)
  }

  async getRecentlyAdded(limit: number = 20): Promise<Song[]> {
    const db = await this.getDB()
    const index = db.transaction('songs').store.index('by-createdAt')
    const allSongs = await index.getAll(null, 'prev')
    return allSongs.slice(0, limit)
  }

  async saveAudioBuffer(
    songId: string,
    buffer: AudioBuffer
  ): Promise<void> {
    const db = await this.getDB()
    const arrayBuffer = this.audioBufferToArrayBuffer(buffer)
    
    await db.put('audioBuffers', {
      songId,
      buffer: arrayBuffer,
      sampleRate: buffer.sampleRate,
      duration: buffer.duration
    })
  }

  async getAudioBuffer(
    songId: string,
    audioContext: AudioContext
  ): Promise<AudioBuffer | null> {
    const db = await this.getDB()
    const data = await db.get('audioBuffers', songId)
    
    if (!data) return null
    
    return this.arrayBufferToAudioBuffer(
      data.buffer,
      data.sampleRate,
      audioContext
    )
  }

  async deleteAudioBuffer(songId: string): Promise<void> {
    const db = await this.getDB()
    await db.delete('audioBuffers', songId)
  }

  async addFingerprint(fingerprint: AudioFingerprint): Promise<void> {
    const db = await this.getDB()
    await db.put('fingerprints', fingerprint)
  }

  async getFingerprintBySongId(songId: string): Promise<AudioFingerprint | undefined> {
    const db = await this.getDB()
    const index = db.transaction('fingerprints').store.index('by-songId')
    const results = await index.getAll(songId)
    return results[0]
  }

  async searchFingerprint(hash: string, threshold: number = 0.8): Promise<AudioFingerprint | null> {
    const db = await this.getDB()
    const allFingerprints = await db.getAll('fingerprints')
    
    let bestMatch: AudioFingerprint | null = null
    let bestConfidence = 0
    
    for (const fp of allFingerprints) {
      const confidence = this.compareHashes(hash, fp.hash)
      if (confidence > threshold && confidence > bestConfidence) {
        bestConfidence = confidence
        bestMatch = { ...fp, confidence }
      }
    }
    
    return bestMatch
  }

  async clearAll(): Promise<void> {
    const db = await this.getDB()
    const tx = db.transaction(['songs', 'fingerprints', 'audioBuffers'], 'readwrite')
    await Promise.all([
      tx.store.clear(),
      tx.objectStore('fingerprints').clear(),
      tx.objectStore('audioBuffers').clear()
    ])
    await tx.done
  }

  async getStats(): Promise<{
    totalSongs: number
    offlineSongs: number
    totalSize: number
  }> {
    const db = await this.getDB()
    const songs = await db.getAll('songs')
    const offlineSongs = songs.filter(s => s.offline)
    
    let totalSize = 0
    const buffers = await db.getAll('audioBuffers')
    for (const buffer of buffers) {
      totalSize += buffer.buffer.byteLength
    }
    
    return {
      totalSongs: songs.length,
      offlineSongs: offlineSongs.length,
      totalSize
    }
  }

  private audioBufferToArrayBuffer(audioBuffer: AudioBuffer): ArrayBuffer {
    const numberOfChannels = audioBuffer.numberOfChannels
    const length = audioBuffer.length
    
    const buffer = new ArrayBuffer(length * numberOfChannels * 4)
    const view = new Float32Array(buffer)
    
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const channelData = audioBuffer.getChannelData(channel)
      for (let i = 0; i < length; i++) {
        view[i * numberOfChannels + channel] = channelData[i]
      }
    }
    
    return buffer
  }

  private arrayBufferToAudioBuffer(
    arrayBuffer: ArrayBuffer,
    sampleRate: number,
    audioContext: AudioContext
  ): AudioBuffer {
    const view = new Float32Array(arrayBuffer)
    
    const numberOfChannels = 2
    const length = view.length / numberOfChannels
    
    const audioBuffer = audioContext.createBuffer(
      numberOfChannels,
      length,
      sampleRate
    )
    
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const channelData = audioBuffer.getChannelData(channel)
      for (let i = 0; i < length; i++) {
        channelData[i] = view[i * numberOfChannels + channel]
      }
    }
    
    return audioBuffer
  }

  private compareHashes(hash1: string, hash2: string): number {
    if (hash1.length !== hash2.length) return 0
    
    let matches = 0
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] === hash2[i]) {
        matches++
      }
    }
    
    return matches / hash1.length
  }
}

export const libraryDB = new LibraryDB()
