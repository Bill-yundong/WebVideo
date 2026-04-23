import { create } from 'zustand'
import { Song, LibraryState } from '../types'
import { libraryDB } from '../utils/indexedDB'

interface LibraryStore extends LibraryState {
  initLibrary: () => Promise<void>
  addSong: (song: Song) => Promise<void>
  addSongs: (songs: Song[]) => Promise<void>
  removeSong: (songId: string) => Promise<void>
  updateSong: (song: Song) => Promise<void>
  getSong: (songId: string) => Promise<Song | undefined>
  searchSongs: (query: string) => Promise<Song[]>
  clearLibrary: () => Promise<void>
  syncWithServer: () => Promise<void>
}

export const useLibraryStore = create<LibraryStore>((set, get) => ({
  songs: [],
  isInitialized: false,
  isLoading: false,
  error: null,

  initLibrary: async () => {
    set({ isLoading: true, error: null })
    try {
      await libraryDB.init()
      const songs = await libraryDB.getAllSongs()
      set({ songs, isInitialized: true, isLoading: false })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false, isInitialized: true })
    }
  },

  addSong: async (song: Song) => {
    set({ isLoading: true, error: null })
    try {
      await libraryDB.addSong(song)
      const currentSongs = get().songs
      set({ 
        songs: [...currentSongs, song], 
        isLoading: false 
      })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false })
    }
  },

  addSongs: async (songs: Song[]) => {
    set({ isLoading: true, error: null })
    try {
      for (const song of songs) {
        await libraryDB.addSong(song)
      }
      const currentSongs = get().songs
      set({ 
        songs: [...currentSongs, ...songs], 
        isLoading: false 
      })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false })
    }
  },

  removeSong: async (songId: string) => {
    set({ isLoading: true, error: null })
    try {
      await libraryDB.deleteSong(songId)
      const currentSongs = get().songs
      set({ 
        songs: currentSongs.filter(s => s.id !== songId), 
        isLoading: false 
      })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false })
    }
  },

  updateSong: async (song: Song) => {
    set({ isLoading: true, error: null })
    try {
      const updatedSong = { ...song, updatedAt: new Date().toISOString() }
      await libraryDB.updateSong(updatedSong)
      const currentSongs = get().songs
      set({ 
        songs: currentSongs.map(s => s.id === song.id ? updatedSong : s), 
        isLoading: false 
      })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false })
    }
  },

  getSong: async (songId: string) => {
    try {
      return await libraryDB.getSong(songId)
    } catch (error) {
      const err = error as Error
      set({ error: err.message })
      return undefined
    }
  },

  searchSongs: async (query: string) => {
    try {
      return await libraryDB.searchSongs(query)
    } catch (error) {
      const err = error as Error
      set({ error: err.message })
      return []
    }
  },

  clearLibrary: async () => {
    set({ isLoading: true, error: null })
    try {
      await libraryDB.clearAll()
      set({ songs: [], isLoading: false })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false })
    }
  },

  syncWithServer: async () => {
    set({ isLoading: true, error: null })
    try {
      const response = await fetch('/api/songs')
      const data = await response.json()
      
      if (data.songs && Array.isArray(data.songs)) {
        await get().addSongs(data.songs)
      }
      
      set({ isLoading: false })
    } catch (error) {
      const err = error as Error
      set({ error: err.message, isLoading: false })
    }
  }
}))
