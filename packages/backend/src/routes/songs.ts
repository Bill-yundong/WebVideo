import { Router, Request, Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { Song } from '../types/index.js'

const router = Router()

const mockSongs: Song[] = [
  {
    id: uuidv4(),
    title: 'Dreams',
    artist: 'Fleetwood Mac',
    album: 'Rumours',
    duration: 257,
    cover: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=music%20album%20cover%20art%20dark%20blue%20aesthetic%20with%20guitar&image_size=square',
    url: '',
    metadata: { genre: 'Rock', year: 1977 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
]

router.get('/', async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const pageSize = parseInt(req.query.pageSize as string) || 20
    const search = req.query.search as string
    
    let filteredSongs = [...mockSongs]
    
    if (search) {
      const searchLower = search.toLowerCase()
      filteredSongs = filteredSongs.filter(song => 
        song.title.toLowerCase().includes(searchLower) ||
        song.artist.toLowerCase().includes(searchLower) ||
        song.album.toLowerCase().includes(searchLower)
      )
    }
    
    const startIndex = (page - 1) * pageSize
    const paginatedSongs = filteredSongs.slice(startIndex, startIndex + pageSize)
    
    res.json({
      songs: paginatedSongs,
      total: filteredSongs.length,
      page,
      pageSize
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch songs' })
  }
})

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const song = mockSongs.find(s => s.id === req.params.id)
    
    if (!song) {
      return res.status(404).json({ error: 'Song not found' })
    }
    
    res.json(song)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch song' })
  }
})

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const index = mockSongs.findIndex(s => s.id === req.params.id)
    
    if (index === -1) {
      return res.status(404).json({ error: 'Song not found' })
    }
    
    mockSongs.splice(index, 1)
    res.json({ success: true, message: 'Song deleted successfully' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete song' })
  }
})

export { router as songsRouter }
