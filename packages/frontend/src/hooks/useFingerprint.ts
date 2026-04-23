import { useState, useCallback, useEffect } from 'react'
import { fingerprinter, AudioFingerprinter } from '../utils/audioFingerprint'
import { AudioFingerprint } from '../types'
import { libraryDB } from '../utils/indexedDB'

interface FingerprintState {
  isGenerating: boolean
  isRecognizing: boolean
  error: string | null
  lastFingerprint: AudioFingerprint | null
  recognitionResult: {
    recognized: boolean
    match?: AudioFingerprint
    confidence: number
  } | null
}

export const useFingerprint = () => {
  const [state, setState] = useState<FingerprintState>({
    isGenerating: false,
    isRecognizing: false,
    error: null,
    lastFingerprint: null,
    recognitionResult: null
  })

  const generateFromFile = useCallback(async (file: File, songId?: string) => {
    setState(prev => ({ ...prev, isGenerating: true, error: null }))
    
    try {
      const fingerprint = await fingerprinter.generateFingerprintFromFile(file, songId)
      
      setState(prev => ({
        ...prev,
        isGenerating: false,
        lastFingerprint: fingerprint
      }))
      
      return fingerprint
    } catch (error) {
      const err = error as Error
      setState(prev => ({
        ...prev,
        isGenerating: false,
        error: err.message || 'Failed to generate fingerprint'
      }))
      return null
    }
  }, [])

  const generateFromAudioBuffer = useCallback(async (arrayBuffer: ArrayBuffer, songId?: string) => {
    setState(prev => ({ ...prev, isGenerating: true, error: null }))
    
    try {
      const fingerprint = await fingerprinter.generateFingerprint(arrayBuffer, songId)
      
      setState(prev => ({
        ...prev,
        isGenerating: false,
        lastFingerprint: fingerprint
      }))
      
      return fingerprint
    } catch (error) {
      const err = error as Error
      setState(prev => ({
        ...prev,
        isGenerating: false,
        error: err.message || 'Failed to generate fingerprint'
      }))
      return null
    }
  }, [])

  const recognizeFromMicrophone = useCallback(async (duration: number = 10) => {
    setState(prev => ({ 
      ...prev, 
      isRecognizing: true, 
      error: null,
      recognitionResult: null
    }))
    
    try {
      const sampleFingerprint = await fingerprinter.generateFingerprintFromMicrophone(duration)
      
      const result = await fingerprinter.recognizeAudio(sampleFingerprint)
      
      setState(prev => ({
        ...prev,
        isRecognizing: false,
        lastFingerprint: sampleFingerprint,
        recognitionResult: result
      }))
      
      return result
    } catch (error) {
      const err = error as Error
      setState(prev => ({
        ...prev,
        isRecognizing: false,
        error: err.message || 'Failed to recognize audio'
      }))
      return { recognized: false, confidence: 0 }
    }
  }, [])

  const recognizeFromFile = useCallback(async (file: File) => {
    setState(prev => ({ 
      ...prev, 
      isRecognizing: true, 
      error: null,
      recognitionResult: null
    }))
    
    try {
      const sampleFingerprint = await fingerprinter.generateFingerprintFromFile(file)
      
      const result = await fingerprinter.recognizeAudio(sampleFingerprint)
      
      setState(prev => ({
        ...prev,
        isRecognizing: false,
        lastFingerprint: sampleFingerprint,
        recognitionResult: result
      }))
      
      return result
    } catch (error) {
      const err = error as Error
      setState(prev => ({
        ...prev,
        isRecognizing: false,
        error: err.message || 'Failed to recognize audio'
      }))
      return { recognized: false, confidence: 0 }
    }
  }, [])

  const saveFingerprint = useCallback(async (fingerprint: AudioFingerprint) => {
    try {
      await libraryDB.addFingerprint(fingerprint)
      return true
    } catch (error) {
      const err = error as Error
      setState(prev => ({
        ...prev,
        error: err.message || 'Failed to save fingerprint'
      }))
      return false
    }
  }, [])

  const compareHashes = useCallback((hash1: string, hash2: string): number => {
    return fingerprinter.compareFingerprints(hash1, hash2)
  }, [])

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }))
  }, [])

  const clearResult = useCallback(() => {
    setState(prev => ({ ...prev, recognitionResult: null }))
  }, [])

  return {
    ...state,
    
    generateFromFile,
    generateFromAudioBuffer,
    recognizeFromMicrophone,
    recognizeFromFile,
    saveFingerprint,
    compareHashes,
    clearError,
    clearResult
  }
}
