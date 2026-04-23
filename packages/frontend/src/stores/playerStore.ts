import { create } from 'zustand'
import { Song, PlayerState } from '../types'

interface PlayerStore extends PlayerState {
  setCurrentSong: (song: Song | null) => void
  setIsPlaying: (isPlaying: boolean) => void
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setVolume: (volume: number) => void
  setIsMuted: (isMuted: boolean) => void
  setIsShuffle: (isShuffle: boolean) => void
  setRepeatMode: (mode: 'off' | 'all' | 'one') => void
  setAudioContext: (context: AudioContext | null) => void
  setAudioNode: (node: AudioBufferSourceNode | null) => void
  setGainNode: (node: GainNode | null) => void
  setAnalyser: (analyser: AnalyserNode | null) => void
  reset: () => void
}

const initialState: PlayerState = {
  currentSong: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.7,
  isMuted: false,
  isShuffle: false,
  repeatMode: 'off',
  audioContext: null,
  audioNode: null,
  gainNode: null,
  analyser: null
}

export const usePlayerStore = create<PlayerStore>((set) => ({
  ...initialState,
  
  setCurrentSong: (song) => set({ currentSong: song }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setCurrentTime: (time) => set({ currentTime: time }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => set({ volume }),
  setIsMuted: (isMuted) => set({ isMuted }),
  setIsShuffle: (isShuffle) => set({ isShuffle }),
  setRepeatMode: (mode) => set({ repeatMode: mode }),
  setAudioContext: (context) => set({ audioContext: context }),
  setAudioNode: (node) => set({ audioNode: node }),
  setGainNode: (node) => set({ gainNode: node }),
  setAnalyser: (analyser) => set({ analyser }),
  
  reset: () => set(initialState)
}))
