import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import dotenv from 'dotenv'
import { songsRouter } from './routes/songs.js'
import { audioRouter } from './routes/audio.js'
import { fingerprintRouter } from './routes/fingerprint.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({
  origin: ['http://localhost:3000'],
  credentials: true
}))

app.use(morgan('dev'))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'Web Audio Platform API'
  })
})

app.use('/api/songs', songsRouter)
app.use('/api/audio', audioRouter)
app.use('/api/fingerprint', fingerprintRouter)

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err)
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  })
})

app.listen(PORT, () => {
  console.log(`🚀 Web Audio Platform API 服务运行在端口 ${PORT}`)
  console.log(`📋 API 文档: http://localhost:${PORT}/api/health`)
})
