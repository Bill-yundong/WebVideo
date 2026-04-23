import React, { useEffect, useRef, useCallback, useState } from 'react'
import { usePlayerStore } from '../stores/playerStore'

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
  color = '#1DB954',
  progressColor = '#1DB954'
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)
  const { analyser } = usePlayerStore()
  const [isDragging, setIsDragging] = useState(false)

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const canvasHeight = canvas.height
    const centerY = canvasHeight / 2

    ctx.fillStyle = 'transparent'
    ctx.fillRect(0, 0, width, canvasHeight)

    if (analyser && isPlaying) {
      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)
      analyser.getByteTimeDomainData(dataArray)

      const barWidth = (width / bufferLength) * 2.5
      let x = 0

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
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.stroke()

      const freqData = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(freqData)

      const freqBarWidth = width / freqData.length * 8
      let freqX = 0

      ctx.fillStyle = `${color}33`
      
      for (let i = 0; i < freqData.length; i++) {
        const barHeight = (freqData[i] / 255) * canvasHeight * 0.3
        const freqY = centerY - barHeight

        ctx.fillRect(freqX, freqY, freqBarWidth - 1, barHeight)
        ctx.fillRect(freqX, centerY, freqBarWidth - 1, barHeight)

        freqX += freqBarWidth
      }
    } else {
      const segments = 100
      const segmentWidth = width / segments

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

      ctx.strokeStyle = `${color}66`
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.fillStyle = `${color}11`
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
        const gradient = ctx.createLinearGradient(0, 0, progressX, 0)
        gradient.addColorStop(0, `${progressColor}1A`)
        gradient.addColorStop(1, `${progressColor}0D`)
        
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, progressX, canvasHeight)

        ctx.strokeStyle = progressColor
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(progressX, 0)
        ctx.lineTo(progressX, canvasHeight)
        ctx.stroke()

        ctx.fillStyle = progressColor
        ctx.beginPath()
        ctx.arc(progressX, centerY, 5, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    animationRef.current = requestAnimationFrame(drawWaveform)
  }, [analyser, isPlaying, currentTime, duration, color, progressColor])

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
        style={{ height: `${height}px` }}
        onClick={handleClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      />
    </div>
  )
}
