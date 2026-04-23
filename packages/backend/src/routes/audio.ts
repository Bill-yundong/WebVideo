import { Router, Request, Response } from 'express'
import multer from 'multer'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import fs from 'fs'
import { Song, UploadResponse } from '../types/index.js'

const router = Router()

const uploadDir = path.join(process.cwd(), 'uploads')
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname)
    const filename = `${uuidv4()}${ext}`
    cb(null, filename)
  }
})

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /mp3|wav|ogg|flac|aac|m4a/
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase())
    const mimetype = allowedTypes.test(file.mimetype)
    
    if (extname && mimetype) {
      return cb(null, true)
    }
    cb(new Error('Only audio files are allowed'))
  }
})

router.post('/upload', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ 
        success: false, 
        error: 'No audio file provided' 
      } as UploadResponse)
    }

    const song: Song = {
      id: uuidv4(),
      title: req.body.title || path.basename(req.file.originalname, path.extname(req.file.originalname)),
      artist: req.body.artist || 'Unknown Artist',
      album: req.body.album || 'Unknown Album',
      duration: parseInt(req.body.duration) || 0,
      cover: req.body.cover,
      url: `/uploads/${req.file.filename}`,
      metadata: {
        genre: req.body.genre,
        year: req.body.year ? parseInt(req.body.year) : undefined,
        trackNumber: req.body.trackNumber ? parseInt(req.body.trackNumber) : undefined
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    res.json({
      success: true,
      song
    } as UploadResponse)
  } catch (error) {
    const err = error as Error
    res.status(500).json({ 
      success: false, 
      error: err.message || 'Failed to upload audio' 
    } as UploadResponse)
  }
})

router.get('/stream/:filename', async (req: Request, res: Response) => {
  try {
    const filename = req.params.filename
    const filePath = path.join(uploadDir, filename)
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Audio file not found' })
    }

    const stat = fs.statSync(filePath)
    const fileSize = stat.size
    const range = req.headers.range

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-')
      const start = parseInt(parts[0], 10)
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1
      const chunksize = (end - start) + 1
      const file = fs.createReadStream(filePath, { start, end })
      
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'audio/mpeg'
      })
      
      file.pipe(res)
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'audio/mpeg'
      })
      
      fs.createReadStream(filePath).pipe(res)
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to stream audio' })
  }
})

export { router as audioRouter }
