import React, { useEffect, useRef, useCallback } from 'react'
import { usePlayerStore } from '../stores/playerStore'

interface FrequencyVisualizerProps {
  type?: 'bars' | 'circular' | 'wave'
  height?: number
  barCount?: number
  color?: string
  backgroundColor?: string
}

export const FrequencyVisualizer: React.FC<FrequencyVisualizerProps> = ({
  type = 'bars',
  height = 200,
  barCount = 64,
  color = '#1DB954',
  backgroundColor = 'transparent'
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)
  const { analyser, isPlaying } = usePlayerStore()

  const drawBars = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    canvasHeight: number,
    dataArray: Uint8Array,
    bufferLength: number
  ) => {
    const barWidth = (width / barCount) * 2.5
    let x = 0

    for (let i = 0; i < barCount; i++) {
      const dataIndex = Math.floor((i / barCount) * bufferLength)
      const barHeight = (dataArray[dataIndex] / 255) * canvasHeight
      
      const gradient = ctx.createLinearGradient(0, canvasHeight - barHeight, 0, canvasHeight)
      gradient.addColorStop(0, color)
      gradient.addColorStop(1, `${color}66`)
      
      ctx.fillStyle = gradient
      const roundedHeight = Math.max(2, barHeight * 0.9)
      const y = canvasHeight - roundedHeight
      
      const radius = 2
      ctx.beginPath()
      ctx.roundRect(x, y, barWidth - 2, roundedHeight, [radius, radius, 0, 0])
      ctx.fill()

      ctx.fillStyle = `${color}22`
      ctx.beginPath()
      ctx.roundRect(x, canvasHeight - barHeight * 0.3, barWidth - 2, barHeight * 0.3, [radius, radius, 0, 0])
      ctx.fill()

      x += barWidth
    }
  }, [barCount, color])

  const drawCircular = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    canvasHeight: number,
    dataArray: Uint8Array,
    bufferLength: number
  ) => {
    const centerX = width / 2
    const centerY = canvasHeight / 2
    const radius = Math.min(width, canvasHeight) * 0.35
    const barCountLocal = 180

    for (let i = 0; i < barCountLocal; i++) {
      const dataIndex = Math.floor((i / barCountLocal) * bufferLength)
      const barHeight = (dataArray[dataIndex] / 255) * radius * 0.8
      
      const angle = (i / barCountLocal) * Math.PI * 2 - Math.PI / 2
      const innerRadius = radius
      const outerRadius = radius + barHeight
      
      const x1 = centerX + Math.cos(angle) * innerRadius
      const y1 = centerY + Math.sin(angle) * innerRadius
      const x2 = centerX + Math.cos(angle) * outerRadius
      const y2 = centerY + Math.sin(angle) * outerRadius

      const brightness = Math.min(1, 0.3 + (barHeight / (radius * 0.8)) * 0.7)
      ctx.strokeStyle = color
      ctx.globalAlpha = brightness
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    
    ctx.globalAlpha = 1

    const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
    gradient.addColorStop(0, `${color}33`)
    gradient.addColorStop(0.7, `${color}11`)
    gradient.addColorStop(1, `${color}00`)
    
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
    ctx.fill()
  }, [color])

  const drawWave = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    canvasHeight: number,
    dataArray: Uint8Array
  ) => {
    const centerY = canvasHeight / 2
    
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const gradient = ctx.createLinearGradient(0, 0, width, 0)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.5, `${color}CC`)
    gradient.addColorStop(1, color)

    ctx.strokeStyle = gradient

    ctx.beginPath()
    
    const sliceWidth = width / dataArray.length
    let x = 0

    for (let i = 0; i < dataArray.length; i++) {
      const v = dataArray[i] / 128.0
      const y = (v * centerY) * 0.8

      if (i === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }

      x += sliceWidth
    }

    ctx.stroke()

    ctx.lineTo(width, centerY)
    ctx.lineTo(0, centerY)
    ctx.closePath()

    const fillGradient = ctx.createLinearGradient(0, centerY - 50, 0, centerY + 50)
    fillGradient.addColorStop(0, `${color}33`)
    fillGradient.addColorStop(0.5, `${color}11`)
    fillGradient.addColorStop(1, `${color}33`)

    ctx.fillStyle = fillGradient
    ctx.fill()
  }, [color])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const canvasHeight = canvas.height

    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, canvasHeight)

    if (analyser && isPlaying) {
      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)
      analyser.getByteFrequencyData(dataArray)

      switch (type) {
        case 'circular':
          drawCircular(ctx, width, canvasHeight, dataArray, bufferLength)
          break
        case 'wave':
          const timeData = new Uint8Array(analyser.fftSize)
          analyser.getByteTimeDomainData(timeData)
          drawWave(ctx, width, canvasHeight, timeData)
          break
        case 'bars':
        default:
          drawBars(ctx, width, canvasHeight, dataArray, bufferLength)
          break
      }
    } else {
      ctx.strokeStyle = `${color}33`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, canvasHeight / 2)
      
      for (let i = 0; i <= width; i += 10) {
        const y = canvasHeight / 2 + Math.sin(i * 0.05) * 20
        ctx.lineTo(i, y)
      }
      
      ctx.stroke()
    }

    animationRef.current = requestAnimationFrame(draw)
  }, [analyser, isPlaying, type, color, backgroundColor, drawBars, drawCircular, drawWave])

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

    draw()

    return () => {
      window.removeEventListener('resize', resizeCanvas)
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [height, draw])

  return (
    <canvas
      ref={canvasRef}
      className="w-full"
      style={{ height: `${height}px` }}
    />
  )
}
