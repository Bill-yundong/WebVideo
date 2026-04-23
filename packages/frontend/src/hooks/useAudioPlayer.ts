import { useCallback, useEffect, useRef } from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { Song } from '../types'
import { libraryDB } from '../utils/indexedDB'

export const useAudioPlayer = () => {
  const {
    currentSong,
    isPlaying,
    currentTime,
    duration,
    volume,
    audioContext,
    audioNode,
    gainNode,
    analyser,
    setCurrentSong,
    setIsPlaying,
    setCurrentTime,
    setDuration,
    setVolume,
    setAudioContext,
    setAudioNode,
    setGainNode,
    setAnalyser,
    reset
  } = usePlayerStore()

  const startTimeRef = useRef<number>(0)
  const pauseTimeRef = useRef<number>(0)
  const animationFrameRef = useRef<number>(0)
  const audioBufferRef = useRef<AudioBuffer | null>(null)

  const initAudioContext = useCallback(() => {
    if (audioContext) return audioContext

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new AudioContextClass()
    
    const gain = ctx.createGain()
    gain.gain.value = volume
    gain.connect(ctx.destination)

    const analyserNode = ctx.createAnalyser()
    analyserNode.fftSize = 2048
    analyserNode.connect(gain)

    setAudioContext(ctx)
    setGainNode(gain)
    setAnalyser(analyserNode)

    return ctx
  }, [audioContext, volume, setAudioContext, setGainNode, setAnalyser])

  const loadSong = useCallback(async (song: Song): Promise<AudioBuffer | null> => {
    const ctx = initAudioContext()
    if (!ctx) return null

    if (audioBufferRef.current) {
      return audioBufferRef.current
    }

    if (song.offline) {
      const cachedBuffer = await libraryDB.getAudioBuffer(song.id, ctx)
      if (cachedBuffer) {
        audioBufferRef.current = cachedBuffer
        setDuration(cachedBuffer.duration)
        return cachedBuffer
      }
    }

    if (song.audioBuffer) {
      audioBufferRef.current = song.audioBuffer
      setDuration(song.audioBuffer.duration)
      return song.audioBuffer
    }

    if (song.url) {
      try {
        const response = await fetch(song.url)
        const arrayBuffer = await response.arrayBuffer()
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
        
        audioBufferRef.current = audioBuffer
        setDuration(audioBuffer.duration)
        
        return audioBuffer
      } catch (error) {
        console.error('Failed to load audio:', error)
        return null
      }
    }

    return null
  }, [initAudioContext, setDuration])

  const play = useCallback(async (song?: Song) => {
    const ctx = initAudioContext()
    if (!ctx || !gainNode || !analyser) return

    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    if (song && song.id !== currentSong?.id) {
      if (audioNode) {
        audioNode.stop()
        audioNode.onended = null
      }

      audioBufferRef.current = null
      pauseTimeRef.current = 0
      setCurrentTime(0)
      setCurrentSong(song)
    }

    const targetSong = song || currentSong
    if (!targetSong) return

    const buffer = await loadSong(targetSong)
    if (!buffer) return

    if (audioNode) {
      audioNode.stop()
      audioNode.onended = null
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(analyser)

    const offset = pauseTimeRef.current
    startTimeRef.current = ctx.currentTime - offset
    source.start(0, offset)

    source.onended = () => {
      setIsPlaying(false)
      pauseTimeRef.current = 0
      setCurrentTime(0)
    }

    setAudioNode(source)
    setIsPlaying(true)
    setDuration(buffer.duration)
  }, [
    initAudioContext,
    gainNode,
    analyser,
    audioContext,
    audioNode,
    currentSong,
    loadSong,
    setCurrentSong,
    setCurrentTime,
    setIsPlaying,
    setDuration,
    setAudioNode
  ])

  const pause = useCallback(() => {
    if (!audioNode || !audioContext || !isPlaying) return

    audioNode.stop()
    audioNode.onended = null

    pauseTimeRef.current = audioContext.currentTime - startTimeRef.current
    setIsPlaying(false)
    setCurrentTime(pauseTimeRef.current)
  }, [audioNode, audioContext, isPlaying, setIsPlaying, setCurrentTime])

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause()
    } else {
      play()
    }
  }, [isPlaying, play, pause])

  const seek = useCallback((time: number) => {
    if (!audioContext) return

    pauseTimeRef.current = Math.max(0, Math.min(time, duration))
    setCurrentTime(pauseTimeRef.current)

    if (isPlaying) {
      play()
    }
  }, [audioContext, duration, isPlaying, play, setCurrentTime])

  const setVolumeLevel = useCallback((newVolume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, newVolume))
    setVolume(clampedVolume)
    
    if (gainNode) {
      gainNode.gain.value = clampedVolume
    }
  }, [gainNode, setVolume])

  const next = useCallback(() => {
    const { songs } = usePlayerStore.getState()
    const currentIndex = songs.findIndex(s => s.id === currentSong?.id)
    
    if (currentIndex < songs.length - 1) {
      play(songs[currentIndex + 1])
    } else if (songs.length > 0) {
      play(songs[0])
    }
  }, [currentSong, play])

  const previous = useCallback(() => {
    const { songs } = usePlayerStore.getState()
    const currentIndex = songs.findIndex(s => s.id === currentSong?.id)
    
    if (currentIndex > 0) {
      play(songs[currentIndex - 1])
    } else if (songs.length > 0) {
      play(songs[songs.length - 1])
    }
  }, [currentSong, play])

  const getFrequencyData = useCallback((): Uint8Array | null => {
    if (!analyser) return null
    
    const dataArray = new Uint8Array(analyser.frequencyBinCount)
    analyser.getByteFrequencyData(dataArray)
    return dataArray
  }, [analyser])

  const getTimeDomainData = useCallback((): Uint8Array | null => {
    if (!analyser) return null
    
    const dataArray = new Uint8Array(analyser.fftSize)
    analyser.getByteTimeDomainData(dataArray)
    return dataArray
  }, [analyser])

  useEffect(() => {
    const updateTime = () => {
      if (isPlaying && audioContext) {
        const currentTime = audioContext.currentTime - startTimeRef.current
        setCurrentTime(currentTime)
      }
      animationFrameRef.current = requestAnimationFrame(updateTime)
    }

    if (isPlaying) {
      animationFrameRef.current = requestAnimationFrame(updateTime)
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [isPlaying, audioContext, setCurrentTime])

  useEffect(() => {
    return () => {
      if (audioNode) {
        audioNode.onended = null
      }
    }
  }, [audioNode])

  return {
    currentSong,
    isPlaying,
    currentTime,
    duration,
    volume,
    analyser,
    
    play,
    pause,
    togglePlay,
    seek,
    setVolume: setVolumeLevel,
    next,
    previous,
    
    getFrequencyData,
    getTimeDomainData,
    initAudioContext,
    reset
  }
}
