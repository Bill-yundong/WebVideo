import { useState, useEffect, useCallback, useRef } from 'react'
import { colorExtractor, ColorPalette } from '../utils/colorExtractor'
import { usePlayerStore } from '../stores/playerStore'

export interface DynamicTheme extends ColorPalette {
  pulseIntensity: number
  isPulsing: boolean
  glowSpread: number
}

const DEFAULT_PALETTE: ColorPalette = {
  primary: '#1DB954',
  secondary: '#1ed760',
  accent: '#191414',
  background: '#121212',
  text: '#ffffff',
  textMuted: '#b3b3b3'
}

export const useDynamicTheme = () => {
  const [currentPalette, setCurrentPalette] = useState<ColorPalette>(DEFAULT_PALETTE)
  const [targetPalette, setTargetPalette] = useState<ColorPalette>(DEFAULT_PALETTE)
  const [isExtracting, setIsExtracting] = useState(false)
  const [pulseIntensity, setPulseIntensity] = useState(0)
  const [glowSpread, setGlowSpread] = useState(20)
  
  const { isPlaying, analyser, currentSong } = usePlayerStore()
  
  const animationRef = useRef<number>(0)
  const transitionProgressRef = useRef(1)
  const currentPaletteRef = useRef<ColorPalette>({ ...DEFAULT_PALETTE })

  const extractFromImage = useCallback(async (imageUrl: string | undefined) => {
    if (!imageUrl) {
      setTargetPalette(DEFAULT_PALETTE)
      return
    }

    setIsExtracting(true)
    
    try {
      const palette = await colorExtractor.extractFromImage(imageUrl)
      setTargetPalette(palette)
      transitionProgressRef.current = 0
    } catch (error) {
      console.error('Failed to extract colors:', error)
      setTargetPalette(DEFAULT_PALETTE)
    } finally {
      setIsExtracting(false)
    }
  }, [])

  useEffect(() => {
    if (currentSong?.cover) {
      extractFromImage(currentSong.cover)
    } else {
      setTargetPalette(DEFAULT_PALETTE)
      transitionProgressRef.current = 0
    }
  }, [currentSong?.cover, extractFromImage])

  useEffect(() => {
    const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3)

    const animate = () => {
      if (transitionProgressRef.current < 1) {
        transitionProgressRef.current = Math.min(1, transitionProgressRef.current + 0.02)
        const easedProgress = easeOutCubic(transitionProgressRef.current)

        const interpolated: ColorPalette = {
          primary: colorExtractor.interpolateColors(
            currentPaletteRef.current.primary,
            targetPalette.primary,
            easedProgress
          ),
          secondary: colorExtractor.interpolateColors(
            currentPaletteRef.current.secondary,
            targetPalette.secondary,
            easedProgress
          ),
          accent: colorExtractor.interpolateColors(
            currentPaletteRef.current.accent,
            targetPalette.accent,
            easedProgress
          ),
          background: colorExtractor.interpolateColors(
            currentPaletteRef.current.background,
            targetPalette.background,
            easedProgress
          ),
          text: colorExtractor.interpolateColors(
            currentPaletteRef.current.text,
            targetPalette.text,
            easedProgress
          ),
          textMuted: colorExtractor.interpolateColors(
            currentPaletteRef.current.textMuted,
            targetPalette.textMuted,
            easedProgress
          )
        }

        currentPaletteRef.current = interpolated
        setCurrentPalette(interpolated)
      }

      if (isPlaying && analyser) {
        const frequencyData = new Uint8Array(analyser.frequencyBinCount)
        analyser.getByteFrequencyData(frequencyData)

        let sum = 0
        const relevantBins = Math.min(frequencyData.length / 4, 32)
        for (let i = 0; i < relevantBins; i++) {
          sum += frequencyData[i]
        }
        const average = sum / relevantBins
        const normalizedIntensity = average / 255

        const bassIntensity = frequencyData[0] / 255
        const combinedIntensity = (normalizedIntensity * 0.6 + bassIntensity * 0.4)
        
        const targetIntensity = Math.max(0.1, combinedIntensity)
        const currentIntensity = pulseIntensity
        const smoothedIntensity = currentIntensity + (targetIntensity - currentIntensity) * 0.15
        
        setPulseIntensity(smoothedIntensity)
        setGlowSpread(15 + smoothedIntensity * 40)
      } else {
        setPulseIntensity(0.3)
        setGlowSpread(20)
      }

      animationRef.current = requestAnimationFrame(animate)
    }

    animationRef.current = requestAnimationFrame(animate)

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [targetPalette, isPlaying, analyser, pulseIntensity])

  const getThemeWithPulse = useCallback((): DynamicTheme => {
    const intensity = pulseIntensity
    const pulseFactor = 0.8 + intensity * 0.4

    const pulsePrimary = colorExtractor.hexToRgb(currentPalette.primary)
    const pulseBackground = colorExtractor.hexToRgb(currentPalette.background)

    let pulsatingBackground = currentPalette.background
    if (pulseBackground && pulsePrimary && isPlaying) {
      const bgHsl = colorExtractor['rgbToHsl'].call(colorExtractor, pulseBackground)
      bgHsl.l = Math.min(0.15, bgHsl.l + intensity * 0.08)
      bgHsl.s = Math.min(0.2, bgHsl.s + intensity * 0.1)
      const newBg = colorExtractor['hslToRgb'].call(colorExtractor, bgHsl)
      pulsatingBackground = colorExtractor['rgbToHex'].call(colorExtractor, newBg)
    }

    return {
      ...currentPalette,
      pulseIntensity: intensity,
      isPulsing: isPlaying && intensity > 0.2,
      glowSpread: glowSpread,
      background: pulsatingBackground
    }
  }, [currentPalette, pulseIntensity, isPlaying, glowSpread])

  const getGlowStyle = useCallback((color?: string, intensity?: number, spread?: number) => {
    const useColor = color || currentPalette.primary
    const useIntensity = intensity !== undefined ? intensity : pulseIntensity
    const useSpread = spread || glowSpread

    return {
      boxShadow: colorExtractor.generatePulseGlow(useColor, useIntensity, useSpread),
      transition: 'box-shadow 0.1s ease-out'
    }
  }, [currentPalette.primary, pulseIntensity, glowSpread])

  const resetTheme = useCallback(() => {
    setTargetPalette(DEFAULT_PALETTE)
    transitionProgressRef.current = 0
  }, [])

  const setCustomPalette = useCallback((palette: Partial<ColorPalette>) => {
    const newPalette = { ...DEFAULT_PALETTE, ...palette }
    setTargetPalette(newPalette)
    transitionProgressRef.current = 0
  }, [])

  return {
    theme: getThemeWithPulse(),
    currentPalette,
    targetPalette,
    isExtracting,
    pulseIntensity,
    glowSpread,
    isPulsing: isPlaying && pulseIntensity > 0.2,
    
    extractFromImage,
    getGlowStyle,
    resetTheme,
    setCustomPalette
  }
}
