import React from 'react'
import { Play, Pause, MoreHorizontal, Clock, Music } from 'lucide-react'
import { Song } from '../types'

interface SongListProps {
  songs: Song[]
  onPlay: (song: Song) => void
  onMore?: (song: Song) => void
}

export const SongList: React.FC<SongListProps> = ({ songs, onPlay, onMore }) => {
  if (songs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-spotify-text">
        <Music className="w-16 h-16 mb-4 opacity-50" />
        <p className="text-lg">暂无歌曲</p>
        <p className="text-sm mt-2">上传音乐或从媒体库添加</p>
      </div>
    )
  }

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div className="w-full">
      <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-4 px-4 py-2 text-spotify-text text-sm border-b border-white/5">
        <div className="w-6">#</div>
        <div>标题</div>
        <div className="hidden md:block">专辑</div>
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4" />
        </div>
      </div>

      <div className="divide-y divide-white/5">
        {songs.map((song, index) => (
          <SongItem
            key={song.id}
            song={song}
            index={index}
            onPlay={onPlay}
            onMore={onMore}
            formatDuration={formatDuration}
          />
        ))}
      </div>
    </div>
  )
}

interface SongItemProps {
  song: Song
  index: number
  onPlay: (song: Song) => void
  onMore?: (song: Song) => void
  formatDuration: (seconds: number) => string
}

const SongItem: React.FC<SongItemProps> = ({ 
  song, 
  index, 
  onPlay, 
  onMore,
  formatDuration 
}) => {
  const [isHovered, setIsHovered] = React.useState(false)

  return (
    <div
      className={`grid grid-cols-[auto_1fr_1fr_auto] gap-4 px-4 py-2 text-sm items-center group transition-colors ${
        isHovered ? 'bg-white/5 rounded-md' : ''
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => onPlay(song)}
    >
      <div className="w-6 flex items-center justify-center">
        {isHovered ? (
          <Play className="w-4 h-4 text-white fill-current" />
        ) : (
          <span className="text-spotify-text group-hover:text-white">
            {index + 1}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 min-w-0">
        <div className="relative w-10 h-10 flex-shrink-0">
          {song.cover ? (
            <img
              src={song.cover}
              alt={song.title}
              className="w-full h-full object-cover rounded"
            />
          ) : (
            <div className="w-full h-full bg-spotify-lighter rounded flex items-center justify-center">
              <Music className="w-5 h-5 text-spotify-text" />
            </div>
          )}
          {isHovered && (
            <div className="absolute inset-0 bg-black/40 rounded flex items-center justify-center">
              <Play className="w-4 h-4 text-white fill-current" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-white font-medium truncate">{song.title}</p>
          <p className="text-spotify-text text-xs truncate">{song.artist}</p>
        </div>
      </div>

      <div className="hidden md:block min-w-0">
        <p className="text-spotify-text truncate">{song.album}</p>
      </div>

      <div className="flex items-center gap-4">
        {song.offline && (
          <div className="w-2 h-2 rounded-full bg-spotify-green" title="已下载" />
        )}
        <span className="text-spotify-text min-w-[45px] text-right">
          {formatDuration(song.duration)}
        </span>
        {onMore && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onMore(song)
            }}
            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/10 rounded transition-all"
          >
            <MoreHorizontal className="w-4 h-4 text-spotify-text" />
          </button>
        )}
      </div>
    </div>
  )
}
