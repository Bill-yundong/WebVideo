import { useState, useEffect } from 'react'
import { 
  Music, 
  Home, 
  Search, 
  Library, 
  Heart, 
  Clock, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2, 
  Shuffle, 
  Repeat, 
  List, 
  Mic2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import { WaveformVisualizer } from './components/WaveformVisualizer'
import { SongList } from './components/SongList'
import { PlayerControls } from './components/PlayerControls'
import { useLibraryStore } from './stores/libraryStore'
import { generateSampleSong, getDefaultCover } from './utils/testAudio'
import { useFingerprint } from './hooks/useFingerprint'
import { Song } from './types'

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
  
  const { songs, addSong, removeSong, isInitialized, initLibrary } = useLibraryStore()
  const { 
    isRecognizing, 
    error: fingerprintError, 
    recognitionResult,
    recognizeFromMicrophone,
    clearError,
    clearResult
  } = useFingerprint()
  
  const [activeTab, setActiveTab] = useState<'home' | 'search' | 'library'>('home')
  const [showRecognizeModal, setShowRecognizeModal] = useState(false)
  const [sampleSongs, setSampleSongs] = useState<Song[]>([])
  const [isLoadingSamples, setIsLoadingSamples] = useState(true)

  useEffect(() => {
    initLibrary()
  }, [initLibrary])

  useEffect(() => {
    const loadSampleSongs = () => {
      setIsLoadingSamples(true)
      
      try {
        const songs: Song[] = [
          {
            ...generateSampleSong('Dreams', 'Fleetwood Mac', 0),
            album: 'Rumours',
            cover: getDefaultCover(0)
          },
          {
            ...generateSampleSong('Bohemian Rhapsody', 'Queen', 1),
            album: 'A Night at the Opera',
            cover: getDefaultCover(1)
          },
          {
            ...generateSampleSong('Hotel California', 'Eagles', 2),
            album: 'Hotel California',
            cover: getDefaultCover(2)
          }
        ]
        
        setSampleSongs(songs)
      } catch (error) {
        console.error('Failed to load sample songs:', error)
        
        const fallbackSongs: Song[] = [
          {
            id: 'sample-1',
            title: 'Dreams',
            artist: 'Fleetwood Mac',
            album: 'Rumours',
            duration: 257,
            cover: getDefaultCover(0),
            url: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: 'sample-2',
            title: 'Bohemian Rhapsody',
            artist: 'Queen',
            album: 'A Night at the Opera',
            duration: 354,
            cover: getDefaultCover(1),
            url: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: 'sample-3',
            title: 'Hotel California',
            artist: 'Eagles',
            album: 'Hotel California',
            duration: 391,
            cover: getDefaultCover(2),
            url: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        ]
        
        setSampleSongs(fallbackSongs)
      } finally {
        setIsLoadingSamples(false)
      }
    }

    loadSampleSongs()
  }, [])

  const handleRecognizeMusic = async () => {
    setShowRecognizeModal(true)
    clearError()
    clearResult()
    
    try {
      await recognizeFromMicrophone(5)
    } catch (err) {
      console.error('Recognition failed:', err)
    }
  }

  const closeRecognizeModal = () => {
    setShowRecognizeModal(false)
    clearError()
    clearResult()
  }

  const getRecognitionMessage = () => {
    if (isRecognizing) {
      return '正在听音乐...'
    }
    if (fingerprintError) {
      return fingerprintError
    }
    if (recognitionResult) {
      if (recognitionResult.recognized) {
        return `识别成功！置信度: ${(recognitionResult.confidence * 100).toFixed(1)}%`
      } else {
        return '未能识别该歌曲，请尝试再次识别'
      }
    }
    return '准备就绪'
  }

  return (
    <div className="flex flex-col h-screen bg-black">
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-black flex flex-col p-2 gap-2">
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
                    <div className="w-12 h-12 bg-spotify-lighter rounded-md flex items-center justify-center overflow-hidden">
                      {song.cover ? (
                        <img
                          src={song.cover}
                          alt={song.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement
                            target.style.display = 'none'
                            target.nextElementSibling?.classList.remove('hidden')
                          }}
                        />
                      ) : null}
                      <Music className={`w-6 h-6 text-spotify-text ${song.cover ? 'hidden' : ''}`} />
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

        <main className="flex-1 bg-gradient-to-b from-spotify-light to-black overflow-y-auto scrollbar-hide p-6">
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
              <button 
                onClick={handleRecognizeMusic}
                className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-full font-semibold text-sm hover:scale-105 transition-transform active:scale-95"
              >
                <Mic2 className="w-4 h-4" />
                识别音乐
              </button>
              <div className="w-8 h-8 rounded-full bg-spotify-green flex items-center justify-center">
                <span className="text-sm font-semibold text-black">U</span>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            {currentSong && (
              <div className="bg-spotify-light/50 rounded-xl p-6 backdrop-blur-sm">
                <div className="flex items-center gap-6 mb-6">
                  <div className="w-48 h-48 rounded-lg shadow-2xl overflow-hidden bg-spotify-lighter flex-shrink-0">
                    {currentSong.cover ? (
                      <img 
                        src={currentSong.cover} 
                        alt={currentSong.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.style.display = 'none'
                          target.nextElementSibling?.classList.remove('hidden')
                        }}
                      />
                    ) : null}
                    <div className={`w-full h-full flex items-center justify-center ${currentSong.cover ? 'hidden' : ''}`}>
                      <Music className="w-16 h-16 text-spotify-text" />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-2">正在播放</p>
                    <h1 className="text-4xl font-bold mb-4 text-shadow">{currentSong.title}</h1>
                    <p className="text-spotify-text">{currentSong.artist}</p>
                    <p className="text-spotify-text text-sm mt-1">{currentSong.album}</p>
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

            <section>
              <h2 className="text-2xl font-bold mb-4">为你推荐</h2>
              {isLoadingSamples ? (
                <div className="flex flex-col items-center justify-center py-16 text-spotify-text">
                  <Loader2 className="w-8 h-8 animate-spin mb-4" />
                  <p>加载示例歌曲中...</p>
                </div>
              ) : (
                <SongList 
                  songs={sampleSongs}
                  onPlay={play}
                />
              )}
            </section>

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

      {showRecognizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-spotify-light rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">识别音乐</h3>
              <button
                onClick={closeRecognizeModal}
                className="text-spotify-text hover:text-white transition-colors p-1 hover:bg-white/10 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center py-8">
              {isRecognizing ? (
                <div className="relative">
                  <div className="w-24 h-24 rounded-full bg-spotify-green/20 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-spotify-green/40 animate-pulse" />
                  </div>
                  <Loader2 className="absolute inset-0 m-auto w-8 h-8 text-spotify-green animate-spin" />
                </div>
              ) : fingerprintError ? (
                <div className="w-24 h-24 rounded-full bg-red-500/20 flex items-center justify-center">
                  <AlertCircle className="w-12 h-12 text-red-500" />
                </div>
              ) : recognitionResult ? (
                <div className={`w-24 h-24 rounded-full flex items-center justify-center ${
                  recognitionResult.recognized 
                    ? 'bg-spotify-green/20' 
                    : 'bg-yellow-500/20'
                }`}>
                  {recognitionResult.recognized ? (
                    <CheckCircle2 className="w-12 h-12 text-spotify-green" />
                  ) : (
                    <AlertCircle className="w-12 h-12 text-yellow-500" />
                  )}
                </div>
              ) : (
                <div className="w-24 h-24 rounded-full bg-white/10 flex items-center justify-center">
                  <Mic2 className="w-12 h-12 text-white" />
                </div>
              )}

              <p className={`mt-6 text-lg font-medium text-center ${
                fingerprintError ? 'text-red-400' : 
                (recognitionResult && !recognitionResult.recognized) ? 'text-yellow-400' : 
                'text-white'
              }`}>
                {getRecognitionMessage()}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleRecognizeMusic}
                disabled={isRecognizing}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-white text-black rounded-full font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:scale-105 active:scale-95"
              >
                {isRecognizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  识别中...
                </>
              ) : (
                <>
                  <Mic2 className="w-4 h-4" />
                  再次识别
                </>
              )}
              </button>
              <button
                onClick={closeRecognizeModal}
                className="px-6 py-3 bg-white/10 text-white rounded-full font-semibold transition-all hover:bg-white/20 active:scale-95"
              >
                关闭
              </button>
            </div>

            <p className="mt-4 text-xs text-spotify-text text-center">
              点击"识别音乐"将访问您的麦克风以录制周围的音频进行识别
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
