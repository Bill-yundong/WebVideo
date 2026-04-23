import React, { useEffect, useRef, useCallback, useState } from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { useDynamicTheme } from '../hooks/useDynamicTheme'

interface WaveformVisualizerProps {
  isPlaying: boolean
  currentTime: number
  duration: number
  onSeek?: (time: number) => void
  height?: number
  color?: string
  progressColor?: string
}

export const WaveformVisualizer: React.FC<WaveformVisualizerProps> = ({
  isPlaying,
  currentTime,
  duration,
  onSeek,
  height = 120,
  color: propColor,
  progressColor: propProgressColor
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)
  const { analyser } = usePlayerStore()
  const { theme } = useDynamicTheme()
  const [isDragging, setIsDragging] = useState(false)

  const primaryColor = propColor || theme.primary
  const backgroundColor = theme.background

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const canvasHeight = canvas.height
    const centerY = canvasHeight / 2

    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, canvasHeight)

    if (analyser && isPlaying) {
      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)
      analyser.getByteTimeDomainData(dataArray)

      const barWidth = (width / bufferLength) * 2.5
      let x = 0

      const glowIntensity = theme.pulseIntensity * 0.5
      const glowRadius = 10 + theme.pulseIntensity * 20
      
      ctx.shadowBlur = glowRadius
      ctx.shadowColor = primaryColor

      ctx.beginPath()
      ctx.moveTo(0, centerY)

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0
        const y = (v * centerY)

        if (i === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }

        x += barWidth
      }

      ctx.lineTo(width, centerY)
      ctx.strokeStyle = primaryColor
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.shadowBlur = 0
      
      const freqData = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(freqData)

      const freqBarWidth = width / freqData.length * 8
      let freqX = 0

      const gradient = ctx.createLinearGradient(0, canvasHeight, 0, 0)
      gradient.addColorStop(0, primaryColor + '33')
      gradient.addColorStop(1, primaryColor + '00')
      ctx.fillStyle = gradient
      
      for (let i = 0; i < freqData.length; i++) {
        const intensity = freqData[i] / 255
        const amplifiedIntensity = Math.pow(intensity, 0.7)
        const barHeight = amplifiedIntensity * canvasHeight * 0.25 * (1 + theme.pulseIntensity * 0.3)
        const barY = centerY - barHeight

        const alpha = 0.1 + amplifiedIntensity * 0.15
        ctx.fillStyle = primaryColor + Math.floor(alpha * 255).toString(16).padStart(2, '0')
        
        ctx.fillRect(freqX, barY, freqBarWidth - 1, barHeight)
        ctx.fillRect(freqX, centerY, freqBarWidth - 1, barHeight)

        freqX += freqBarWidth
      }
    } else {
      const segments = 100
      const segmentWidth = width / segments

      const gradient = ctx.createLinearGradient(0, 0, width, 0)
      gradient.addColorStop(0, primaryColor + '99')
      gradient.addColorStop(0.5, primaryColor)
      gradient.addColorStop(1, primaryColor + '99')

      ctx.strokeStyle = gradient
      ctx.lineWidth = 1.5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      
      ctx.beginPath()
      ctx.moveTo(0, centerY)

      for (let i = 0; i <= segments; i++) {
        const x = i * segmentWidth
        const amplitude = Math.sin(i * 0.1) * 0.5 + Math.cos(i * 0.05) * 0.3
        const y = centerY + amplitude * (canvasHeight * 0.3)

        if (i === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      }

      ctx.stroke()

      ctx.fillStyle = primaryColor + '11'
      for (let i = 0; i <= segments; i++) {
        const x = i * segmentWidth
        const amplitude = Math.sin(i * 0.15) * 0.5 + Math.cos(i * 0.08) * 0.3
        const barHeight = Math.abs(amplitude) * canvasHeight * 0.15
        const barY = centerY - barHeight

        ctx.fillRect(x, barY, segmentWidth - 1, barHeight * 2)
      }
    }

    if (duration > 0) {
      const progress = currentTime / duration
      const progressX = progress * width

      if (progressX > 0) {
        const progressGradient = ctx.createLinearGradient(0, 0, progressX, 0)
        progressGradient.addColorStop(0, primaryColor + '1A')
        progressGradient.addColorStop(1, primaryColor + '0D')
        
        ctx.fillStyle = progressGradient
        ctx.fillRect(0, 0, progressX, canvasHeight)

        ctx.strokeStyle = primaryColor
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(progressX, 0)
        ctx.lineTo(progressX, canvasHeight)
        ctx.stroke()

        ctx.fillStyle = primaryColor
        ctx.beginPath()
        ctx.arc(progressX, centerY, 5 + theme.pulseIntensity * 3, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = theme.text
        ctx.beginPath()
        ctx.arc(progressX, centerY, 2, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    animationRef.current = requestAnimationFrame(drawWaveform)
  }, [analyser, isPlaying, currentTime, duration, primaryColor, backgroundColor, theme])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * window.devicePixelRatio
      canvas.height = height * window.devicePixelRatio
      
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
      }
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    drawWaveform()

    return () => {
      window.removeEventListener('resize', resizeCanvas)
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [height, drawWaveform])

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSeek || duration === 0) return

    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const progress = x / rect.width
    const time = progress * duration

    onSeek(time)
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true)
    handleClick(e)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      handleClick(e)
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleMouseLeave = () => {
    setIsDragging(false)
  }

  return (
    <div className="relative w-full">
      <canvas
        ref={canvasRef}
        className="w-full cursor-pointer"
        style={{ 
          height: `${height}px`,
          borderRadius: '8px',
          transition: 'box-shadow 0.1s ease-out',
          boxShadow: isPlaying && theme.pulseIntensity > 0.3
            ? `0 0 ${20 + theme.pulseIntensity * 40}px ${primaryColor}44`
            : 'none'
        }}
        onClick={handleClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      />
    </div>
  )
}
