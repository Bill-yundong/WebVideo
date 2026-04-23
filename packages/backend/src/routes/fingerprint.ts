import { Router, Request, Response } from 'express'
import multer from 'multer'
import { v4 as uuidv4 } from 'uuid'
import { AudioFingerprint } from '../types/index.js'

const router = Router()

const upload = multer({
  limits: {
    fileSize: 10 * 1024 * 1024
  }
})

const mockFingerprints: AudioFingerprint[] = []

const generateFingerprint = (): string => {
  const hash = []
  for (let i = 0; i < 32; i++) {
    hash.push(Math.floor(Math.random() * 16).toString(16))
  }
  return hash.join('')
}

const calculateConfidence = (hash1: string, hash2: string): number => {
  if (hash1.length !== hash2.length) return 0
  
  let matches = 0
  for (let i = 0; i < hash1.length; i++) {
    if (hash1[i] === hash2[i]) {
      matches++
    }
  }
  
  return matches / hash1.length
}

router.post('/generate', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file && !req.body.audioData) {
      return res.status(400).json({ error: 'No audio data provided' })
    }

    const fingerprint: AudioFingerprint = {
      id: uuidv4(),
      songId: req.body.songId || uuidv4(),
      hash: generateFingerprint(),
      confidence: 1.0,
      createdAt: new Date().toISOString()
    }

    mockFingerprints.push(fingerprint)

    res.json({
      success: true,
      fingerprint
    })
  } catch (error) {
    const err = error as Error
    res.status(500).json({ 
      error: 'Failed to generate fingerprint',
      message: err.message 
    })
  }
})

router.post('/recognize', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file && !req.body.audioData) {
      return res.status(400).json({ error: 'No audio data provided' })
    }

    const sampleHash = generateFingerprint()
    
    let bestMatch: AudioFingerprint | null = null
    let bestConfidence = 0

    for (const fingerprint of mockFingerprints) {
      const confidence = calculateConfidence(sampleHash, fingerprint.hash)
      if (confidence > bestConfidence && confidence > 0.7) {
        bestConfidence = confidence
        bestMatch = fingerprint
      }
    }

    if (bestMatch) {
      res.json({
        success: true,
        recognized: true,
        match: bestMatch,
        confidence: bestConfidence
      })
    } else {
      res.json({
        success: true,
        recognized: false,
        message: 'No matching song found',
        sampleHash
      })
    }
  } catch (error) {
    const err = error as Error
    res.status(500).json({ 
      error: 'Failed to recognize audio',
      message: err.message 
    })
  }
})

router.post('/compare', async (req: Request, res: Response) => {
  try {
    const { hash1, hash2 } = req.body

    if (!hash1 || !hash2) {
      return res.status(400).json({ error: 'Both hashes are required' })
    }

    const confidence = calculateConfidence(hash1, hash2)
    const isMatch = confidence > 0.8

    res.json({
      success: true,
      isMatch,
      confidence,
      threshold: 0.8
    })
  } catch (error) {
    const err = error as Error
    res.status(500).json({ 
      error: 'Failed to compare fingerprints',
      message: err.message 
    })
  }
})

export { router as fingerprintRouter }
