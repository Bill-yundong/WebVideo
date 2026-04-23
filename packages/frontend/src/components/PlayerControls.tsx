import React, { useCallback, useEffect, useRef, useState } from 'react'
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2, 
  VolumeX, 
  Volume1,
  Shuffle, 
  Repeat, 
  Repeat1,
  List,
  Heart,
  Mic2,
  Maximize2,
  Minimize2
} from 'lucide-react'
import { usePlayerStore } from '../stores/playerStore'
import { useDynamicTheme } from '../hooks/useDynamicTheme'
import { colorExtractor } from '../utils/colorExtractor'
import { Song } from '../types'

interface PlayerControlsProps {
  currentSong: Song | null
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
  onSeek: (time: number) => void
  onVolumeChange: (volume: number) => void
}

export const PlayerControls: React.FC<PlayerControlsProps> = ({
  currentSong,
  isPlaying,
  currentTime,
  duration,
  volume,
  onTogglePlay,
  onNext,
  onPrevious,
  onSeek,
  onVolumeChange
}) => {
  const { isShuffle, repeatMode, setIsShuffle, setRepeatMode } = usePlayerStore()
  const { theme, getGlowStyle } = useDynamicTheme()
  const [isLiked, setIsLiked] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const progressRef = useRef<HTMLDivElement>(null)
  const volumeRef = useRef<HTMLDivElement>(null)
  const [isDraggingProgress, setIsDraggingProgress] = useState(false)
  const [isDraggingVolume, setIsDraggingVolume] = useState(false)

  const formatTime = (seconds: number): string => {
    if (!isFinite(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  const handleProgressClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || duration === 0) return
    
    const rect = progressRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const newProgress = x / rect.width
    const newTime = newProgress * duration
    
    onSeek(newTime)
  }, [duration, onSeek])

  const handleProgressMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    setIsDraggingProgress(true)
    handleProgressClick(e)
  }, [handleProgressClick])

  const handleProgressMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (isDraggingProgress) {
      handleProgressClick(e)
    }
  }, [isDraggingProgress, handleProgressClick])

  const handleProgressMouseUp = useCallback(() => {
    setIsDraggingProgress(false)
  }, [])

  const handleVolumeClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!volumeRef.current) return
    
    const rect = volumeRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const newVolume = x / rect.width
    
    onVolumeChange(Math.max(0, Math.min(1, newVolume)))
  }, [onVolumeChange])

  const handleVolumeMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    setIsDraggingVolume(true)
    handleVolumeClick(e)
  }, [handleVolumeClick])

  const handleVolumeMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (isDraggingVolume) {
      handleVolumeClick(e)
    }
  }, [isDraggingVolume, handleVolumeClick])

  const handleVolumeMouseUp = useCallback(() => {
    setIsDraggingVolume(false)
  }, [])

  const toggleMute = useCallback(() => {
    if (volume > 0) {
      onVolumeChange(0)
    } else {
      onVolumeChange(0.7)
    }
  }, [volume, onVolumeChange])

  const toggleShuffle = useCallback(() => {
    setIsShuffle(!isShuffle)
  }, [isShuffle, setIsShuffle])

  const toggleRepeat = useCallback(() => {
    const modes: ('off' | 'all' | 'one')[] = ['off', 'all', 'one']
    const currentIndex = modes.indexOf(repeatMode)
    const nextIndex = (currentIndex + 1) % modes.length
    setRepeatMode(modes[nextIndex])
  }, [repeatMode, setRepeatMode])

  useEffect(() => {
    const handleMouseUp = () => {
      setIsDraggingProgress(false)
      setIsDraggingVolume(false)
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingProgress && progressRef.current) {
        const rect = progressRef.current.getBoundingClientRect()
        const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
        const newProgress = x / rect.width
        const newTime = newProgress * duration
        onSeek(newTime)
      }
      
      if (isDraggingVolume && volumeRef.current) {
        const rect = volumeRef.current.getBoundingClientRect()
        const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
        const newVolume = x / rect.width
        onVolumeChange(Math.max(0, Math.min(1, newVolume)))
      }
    }

    if (isDraggingProgress || isDraggingVolume) {
      window.addEventListener('mouseup', handleMouseUp)
      window.addEventListener('mousemove', handleMouseMove)
    }

    return () => {
      window.removeEventListener('mouseup', handleMouseUp)
      window.removeEventListener('mousemove', handleMouseMove)
    }
  }, [isDraggingProgress, isDraggingVolume, duration, onSeek, onVolumeChange])

  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2

  const pulseScale = theme.isPulsing ? 1 + theme.pulseIntensity * 0.05 : 1

  return (
    <div 
      className="border-t transition-all duration-500 ease-out"
      style={{ 
        backgroundColor: theme.background,
        borderColor: colorExtractor.hexToRgba(theme.primary, 0.2),
        ...getGlowStyle(theme.primary, theme.pulseIntensity * 0.3, 30)
      }}
    >
      <div className="h-1 bg-transparent group cursor-pointer">
        <div
          ref={progressRef}
          className="relative h-full flex items-center"
          onMouseDown={handleProgressMouseDown}
          onMouseMove={handleProgressMouseMove}
          onMouseUp={handleProgressMouseUp}
          onMouseLeave={handleProgressMouseUp}
        >
          <div 
            className="absolute w-full h-1 rounded-full"
            style={{ backgroundColor: colorExtractor.hexToRgba(theme.text, 0.2) }}
          >
            <div 
              className="h-full rounded-full transition-colors group-hover:brightness-110"
              style={{ 
                width: `${progress}%`,
                backgroundColor: theme.primary,
                transition: 'background-color 0.3s ease'
              }}
            >
              <div 
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ 
                  backgroundColor: theme.text,
                  left: `calc(${progress}% - 6px)`,
                  ...getGlowStyle(theme.primary, 0.8, 10)
                }} 
              />
            </div>
          </div>
        </div>
      </div>

      <div className="h-[90px] px-4 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0 w-[30%]">
          {currentSong ? (
            <>
              <div 
                className="w-14 h-14 flex-shrink-0 rounded overflow-hidden"
                style={getGlowStyle(theme.primary, theme.pulseIntensity * 0.5, 15)}
              >
                {currentSong.cover ? (
                  <img
                    src={currentSong.cover}
                    alt={currentSong.title}
                    className="w-full h-full object-cover"
                    style={{ 
                      transform: `scale(${pulseScale})`,
                      transition: 'transform 0.1s ease-out'
                    }}
                  />
                ) : (
                  <div 
                    className="w-full h-full flex items-center justify-center transition-colors duration-300"
                    style={{ backgroundColor: theme.secondary }}
                  >
                    <Play className="w-6 h-6" style={{ color: theme.text }} />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p 
                  className="text-sm font-medium truncate hover:underline cursor-pointer transition-colors duration-300"
                  style={{ color: theme.text }}
                >
                  {currentSong.title}
                </p>
                <p 
                  className="text-xs truncate hover:underline cursor-pointer transition-colors duration-300"
                  style={{ color: theme.textMuted }}
                >
                  {currentSong.artist}
                </p>
              </div>
              <button
                onClick={() => setIsLiked(!isLiked)}
                className="ml-2 flex-shrink-0 hover:scale-110 transition-transform"
              >
                <Heart 
                  className={`w-4 h-4 transition-colors duration-300 ${
                    isLiked ? 'fill-current' : 'hover:text-white'
                  }`}
                  style={{ 
                    color: isLiked ? theme.primary : theme.textMuted 
                  }}
                />
              </button>
            </>
          ) : (
            <div style={{ color: theme.textMuted }} className="text-sm">
              未选择歌曲
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 w-[40%]">
          <div className="flex items-center gap-4">
            <button
              onClick={toggleShuffle}
              className="p-1 transition-colors duration-300"
              style={{ color: isShuffle ? theme.primary : theme.textMuted }}
            >
              <Shuffle 
                className="w-4 h-4" 
                style={{ 
                  filter: isShuffle ? `drop-shadow(0 0 4px ${theme.primary})` : 'none'
                }}
              />
            </button>

            <button
              onClick={onPrevious}
              className="transition-colors duration-200 hover:scale-110 active:scale-95"
              style={{ color: theme.text }}
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={onTogglePlay}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95"
              style={{ 
                backgroundColor: theme.text,
                ...getGlowStyle(theme.primary, isPlaying ? theme.pulseIntensity * 0.8 : 0.3, 20),
                transform: `scale(${pulseScale})`
              }}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 text-black fill-current" />
              ) : (
                <Play className="w-4 h-4 text-black fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={onNext}
              className="transition-colors duration-200 hover:scale-110 active:scale-95"
              style={{ color: theme.text }}
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={toggleRepeat}
              className="p-1 transition-colors duration-300"
              style={{ color: repeatMode !== 'off' ? theme.primary : theme.textMuted }}
            >
              {repeatMode === 'one' ? (
                <Repeat1 
                  className="w-4 h-4"
                  style={{ 
                    filter: repeatMode !== 'off' ? `drop-shadow(0 0 4px ${theme.primary})` : 'none'
                  }}
                />
              ) : (
                <Repeat 
                  className="w-4 h-4"
                  style={{ 
                    filter: repeatMode !== 'off' ? `drop-shadow(0 0 4px ${theme.primary})` : 'none'
                  }}
                />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 w-full">
            <span 
              className="text-xs min-w-[45px] text-right transition-colors duration-300"
              style={{ color: theme.textMuted }}
            >
              {formatTime(currentTime)}
            </span>
            <span style={{ color: theme.textMuted }} className="text-xs">/</span>
            <span 
              className="text-xs min-w-[45px] transition-colors duration-300"
              style={{ color: theme.textMuted }}
            >
              {formatTime(duration)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 w-[30%]">
          <button 
            className="transition-colors duration-200 hover:scale-110"
            style={{ color: theme.textMuted }}
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button 
            className="transition-colors duration-200 hover:scale-110"
            style={{ color: theme.textMuted }}
          >
            <List className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              className="transition-colors duration-200 hover:scale-110"
              style={{ color: theme.textMuted }}
            >
              <VolumeIcon className="w-4 h-4" />
            </button>

            <div
              ref={volumeRef}
              className="relative w-24 h-1 flex items-center cursor-pointer group"
              onMouseDown={handleVolumeMouseDown}
              onMouseMove={handleVolumeMouseMove}
              onMouseUp={handleVolumeMouseUp}
              onMouseLeave={handleVolumeMouseUp}
            >
              <div 
                className="absolute w-full h-1 rounded-full"
                style={{ backgroundColor: colorExtractor.hexToRgba(theme.text, 0.2) }}
              >
                <div 
                  className="h-full rounded-full transition-colors group-hover:brightness-110"
                  style={{ 
                    width: `${volume * 100}%`,
                    backgroundColor: theme.primary,
                    transition: 'background-color 0.3s ease'
                  }}
                >
                  <div 
                    className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ 
                      backgroundColor: theme.text,
                      left: `calc(${volume * 100}% - 6px)`,
                      ...getGlowStyle(theme.primary, 0.6, 8)
                    }} 
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="transition-colors duration-200 hover:scale-110"
            style={{ color: theme.textMuted }}
          >
            {isExpanded ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
