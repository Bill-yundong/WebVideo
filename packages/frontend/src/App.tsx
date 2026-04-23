import { useState } from 'react'
import { Music, Home, Search, Library, Heart, Clock, Play, Pause, SkipBack, SkipForward, Volume2, Shuffle, Repeat, List, Mic2 } from 'lucide-react'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import { WaveformVisualizer } from './components/WaveformVisualizer'
import { SongList } from './components/SongList'
import { PlayerControls } from './components/PlayerControls'
import { useLibraryStore } from './stores/libraryStore'

function App() {
  const { 
    currentSong, 
    isPlaying, 
    currentTime, 
    duration,
    volume,
    play,
    pause,
    seek,
    setVolume,
    togglePlay,
    next,
    previous
  } = useAudioPlayer()
  
  const { songs, addSong, removeSong, isInitialized } = useLibraryStore()
  const [activeTab, setActiveTab] = useState<'home' | 'search' | 'library'>('home')
  
  // 模拟一些示例歌曲
  const sampleSongs = [
    {
      id: '1',
      title: 'Dreams',
      artist: 'Fleetwood Mac',
      album: 'Rumours',
      duration: 257,
      cover: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=music%20album%20cover%20art%20dark%20blue%20aesthetic%20with%20guitar&image_size=square',
      url: ''
    },
    {
      id: '2',
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      album: 'A Night at the Opera',
      duration: 354,
      cover: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=rock%20music%20album%20cover%20dramatic%20purple%20aesthetic&image_size=square',
      url: ''
    },
    {
      id: '3',
      title: 'Hotel California',
      artist: 'Eagles',
      album: 'Hotel California',
      duration: 391,
      cover: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=country%20rock%20music%20album%20cover%20warm%20orange%20sunset&image_size=square',
      url: ''
    }
  ]

  return (
    <div className="flex flex-col h-screen bg-black">
      {/* 主内容区域 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 侧边栏 */}
        <aside className="w-64 bg-black flex flex-col p-2 gap-2">
          {/* 主导航 */}
          <nav className="bg-spotify-light rounded-lg p-4">
            <div className="flex items-center gap-2 mb-6">
              <Music className="w-8 h-8 text-spotify-green" />
              <span className="text-xl font-bold">Web Audio</span>
            </div>
            <ul className="space-y-4">
              <li>
                <button
                  onClick={() => setActiveTab('home')}
                  className={`flex items-center gap-4 w-full text-left font-semibold transition-colors ${
                    activeTab === 'home' ? 'text-white' : 'text-spotify-text hover:text-white'
                  }`}
                >
                  <Home className="w-6 h-6" />
                  <span>首页</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('search')}
                  className={`flex items-center gap-4 w-full text-left font-semibold transition-colors ${
                    activeTab === 'search' ? 'text-white' : 'text-spotify-text hover:text-white'
                  }`}
                >
                  <Search className="w-6 h-6" />
                  <span>搜索</span>
                </button>
              </li>
            </ul>
          </nav>

          {/* 媒体库 */}
          <div className="flex-1 bg-spotify-light rounded-lg p-4 overflow-hidden flex flex-col">
            <button className="flex items-center gap-2 text-spotify-text hover:text-white font-semibold mb-4 transition-colors">
              <Library className="w-6 h-6" />
              <span>媒体库</span>
            </button>
            
            <div className="flex-1 overflow-y-auto scrollbar-hide">
              <div className="space-y-2">
                <div className="flex items-center gap-3 p-2 rounded-md hover:bg-spotify-lighter cursor-pointer transition-colors">
                  <div className="w-12 h-12 bg-gradient-to-br from-spotify-green to-purple-600 rounded-md flex items-center justify-center">
                    <Heart className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">喜欢的音乐</p>
                    <p className="text-xs text-spotify-text">播放列表</p>
                  </div>
                </div>
                
                {songs.map((song, index) => (
                  <div 
                    key={song.id} 
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-spotify-lighter cursor-pointer transition-colors"
                    onClick={() => play(song)}
                  >
                    <div className="w-12 h-12 bg-spotify-lighter rounded-md flex items-center justify-center">
                      <Music className="w-6 h-6 text-spotify-text" />
                    </div>
                    <div>
                      <p className="font-medium text-sm truncate">{song.title}</p>
                      <p className="text-xs text-spotify-text">{song.artist}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* 主内容 */}
        <main className="flex-1 bg-gradient-to-b from-spotify-light to-black overflow-y-auto scrollbar-hide p-6">
          {/* 顶部栏 */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
              <button className="w-8 h-8 rounded-full bg-black/40 flex items-center justify-center hover:bg-black/60 transition-colors">
                <Clock className="w-4 h-4 rotate-180" />
              </button>
              <button className="w-8 h-8 rounded-full bg-black/40 flex items-center justify-center hover:bg-black/60 transition-colors">
                <Clock className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex items-center gap-3">
              <button className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-full font-semibold text-sm hover:scale-105 transition-transform">
                <Mic2 className="w-4 h-4" />
                识别音乐
              </button>
              <div className="w-8 h-8 rounded-full bg-spotify-green flex items-center justify-center">
                <span className="text-sm font-semibold text-black">U</span>
              </div>
            </div>
          </div>

          {/* 内容区域 */}
          <div className="space-y-8">
            {/* 波形可视化区域 */}
            {currentSong && (
              <div className="bg-spotify-light/50 rounded-xl p-6 backdrop-blur-sm">
                <div className="flex items-center gap-6 mb-6">
                  <img 
                    src={currentSong.cover} 
                    alt={currentSong.title}
                    className="w-48 h-48 rounded-lg shadow-2xl"
                  />
                  <div>
                    <p className="text-sm font-medium mb-2">正在播放</p>
                    <h1 className="text-4xl font-bold mb-4 text-shadow">{currentSong.title}</h1>
                    <p className="text-spotify-text">{currentSong.artist}</p>
                  </div>
                </div>
                
                <div className="bg-black/30 rounded-lg p-4">
                  <WaveformVisualizer 
                    isPlaying={isPlaying}
                    currentTime={currentTime}
                    duration={duration}
                    onSeek={seek}
                  />
                </div>
              </div>
            )}

            {/* 推荐歌曲列表 */}
            <section>
              <h2 className="text-2xl font-bold mb-4">为你推荐</h2>
              <SongList 
                songs={sampleSongs}
                onPlay={play}
              />
            </section>

            {/* 库中的歌曲 */}
            {songs.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold mb-4">我的媒体库 ({songs.length})</h2>
                <SongList 
                  songs={songs}
                  onPlay={play}
                />
              </section>
            )}
          </div>
        </main>
      </div>

      {/* 底部播放控制栏 */}
      {currentSong && (
        <PlayerControls
          currentSong={currentSong}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          onTogglePlay={togglePlay}
          onNext={next}
          onPrevious={previous}
          onSeek={seek}
          onVolumeChange={setVolume}
        />
      )}
    </div>
  )
}

export default App
