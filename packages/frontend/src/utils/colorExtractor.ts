export interface ColorPalette {
  primary: string
  secondary: string
  accent: string
  background: string
  text: string
  textMuted: string
}

export interface RGB {
  r: number
  g: number
  b: number
}

export interface HSL {
  h: number
  s: number
  l: number
}

export class ColorExtractor {
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null

  constructor() {
    if (typeof window !== 'undefined') {
      this.canvas = document.createElement('canvas')
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })
    }
  }

  private ensureCanvas(): boolean {
    if (!this.canvas || !this.ctx) {
      if (typeof window === 'undefined') return false
      this.canvas = document.createElement('canvas')
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })
    }
    return !!this.canvas && !!this.ctx
  }

  async extractFromImage(
    imageUrl: string,
    quality: number = 1
  ): Promise<ColorPalette> {
    return new Promise((resolve, reject) => {
      if (!this.ensureCanvas()) {
        reject(new Error('Canvas not available'))
        return
      }

      const img = new Image()
      img.crossOrigin = 'anonymous'
      
      img.onload = () => {
        try {
          const palette = this.extractFromImageElement(img, quality)
          resolve(palette)
        } catch (err) {
          reject(err)
        }
      }

      img.onerror = () => {
        resolve(this.getDefaultPalette())
      }

      img.src = imageUrl
    })
  }

  extractFromImageElement(img: HTMLImageElement, quality: number = 1): ColorPalette {
    if (!this.ensureCanvas()) {
      return this.getDefaultPalette()
    }

    const canvas = this.canvas!
    const ctx = this.ctx!

    const maxSize = 64 * quality
    const scale = Math.min(maxSize / img.width, maxSize / img.height, 1)
    const width = Math.floor(img.width * scale)
    const height = Math.floor(img.height * scale)

    canvas.width = width
    canvas.height = height

    ctx.drawImage(img, 0, 0, width, height)

    try {
      const imageData = ctx.getImageData(0, 0, width, height)
      const pixels = imageData.data
      
      const colors: RGB[] = []
      const step = Math.max(1, Math.floor(pixels.length / 1000))

      for (let i = 0; i < pixels.length; i += 4 * step) {
        const r = pixels[i]
        const g = pixels[i + 1]
        const b = pixels[i + 2]
        const a = pixels[i + 3]

        if (a > 50) {
          colors.push({ r, g, b })
        }
      }

      if (colors.length === 0) {
        return this.getDefaultPalette()
      }

      return this.generatePalette(colors)
    } catch {
      return this.getDefaultPalette()
    }
  }

  private generatePalette(colors: RGB[]): ColorPalette {
    const k = 5
    const clusters = this.kMeansClustering(colors, k)

    clusters.sort((a, b) => {
      const sizeA = a.colors.length
      const sizeB = b.colors.length
      return sizeB - sizeA
    })

    const dominantColors = clusters.map(c => c.centroid)

    const sortedByLuminance = [...dominantColors].sort((a, b) => {
      const lumA = this.luminance(a)
      const lumB = this.luminance(b)
      return lumB - lumA
    })

    const saturated = [...dominantColors].sort((a, b) => {
      const satA = this.rgbToHsl(a).s
      const satB = this.rgbToHsl(b).s
      return satB - satA
    })

    let primary = saturated[0] || { r: 29, g: 185, b: 84 }
    
    const primaryLum = this.luminance(primary)
    if (primaryLum > 0.8) {
      primary = this.darkenColor(primary, 0.4)
    } else if (primaryLum < 0.15) {
      primary = this.lightenColor(primary, 0.3)
    }

    const secondary = sortedByLuminance[1] || this.darkenColor(primary, 0.3)
    const accent = saturated[1] || this.lightenColor(primary, 0.2)

    const background = this.generateBackground(primary)
    const { text, textMuted } = this.generateTextColors(background, primary)

    return {
      primary: this.rgbToHex(primary),
      secondary: this.rgbToHex(secondary),
      accent: this.rgbToHex(accent),
      background: this.rgbToHex(background),
      text: this.rgbToHex(text),
      textMuted: this.rgbToHex(textMuted)
    }
  }

  private kMeansClustering(colors: RGB[], k: number): { centroid: RGB; colors: RGB[] }[] {
    if (colors.length === 0) return []

    let centroids: RGB[] = []
    const step = Math.floor(colors.length / k)
    for (let i = 0; i < k && i < colors.length; i++) {
      centroids.push({ ...colors[i * step] })
    }

    for (let iteration = 0; iteration < 10; iteration++) {
      const clusters: { centroid: RGB; colors: RGB[] }[] = centroids.map(c => ({
        centroid: c,
        colors: []
      }))

      for (const color of colors) {
        let minDist = Infinity
        let closestCluster = 0

        for (let i = 0; i < centroids.length; i++) {
          const dist = this.colorDistance(color, centroids[i])
          if (dist < minDist) {
            minDist = dist
            closestCluster = i
          }
        }

        clusters[closestCluster].colors.push(color)
      }

      let changed = false
      for (let i = 0; i < clusters.length; i++) {
        if (clusters[i].colors.length === 0) continue

        const newCentroid = this.averageColor(clusters[i].colors)
        if (this.colorDistance(newCentroid, centroids[i]) > 1) {
          centroids[i] = newCentroid
          clusters[i].centroid = newCentroid
          changed = true
        }
      }

      if (!changed) break
    }

    const finalClusters: { centroid: RGB; colors: RGB[] }[] = []
    for (let i = 0; i < centroids.length; i++) {
      if (colors.length > 0) {
        finalClusters.push({
          centroid: centroids[i],
          colors: colors.filter(c => {
            let minDist = Infinity
            let closest = 0
            for (let j = 0; j < centroids.length; j++) {
              const dist = this.colorDistance(c, centroids[j])
              if (dist < minDist) {
                minDist = dist
                closest = j
              }
            }
            return closest === i
          })
        })
      }
    }

    return finalClusters.filter(c => c.colors.length > 0)
  }

  private colorDistance(c1: RGB, c2: RGB): number {
    const rDiff = c1.r - c2.r
    const gDiff = c1.g - c2.g
    const bDiff = c1.b - c2.b
    return Math.sqrt(rDiff * rDiff + gDiff * gDiff + bDiff * bDiff)
  }

  private averageColor(colors: RGB[]): RGB {
    if (colors.length === 0) return { r: 0, g: 0, b: 0 }

    let r = 0, g = 0, b = 0
    for (const color of colors) {
      r += color.r
      g += color.g
      b += color.b
    }

    return {
      r: Math.round(r / colors.length),
      g: Math.round(g / colors.length),
      b: Math.round(b / colors.length)
    }
  }

  private luminance(color: RGB): number {
    const r = color.r / 255
    const g = color.g / 255
    const b = color.b / 255

    return 0.2126 * (r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4)) +
           0.7152 * (g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4)) +
           0.0722 * (b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4))
  }

  private contrastRatio(color1: RGB, color2: RGB): number {
    const lum1 = this.luminance(color1)
    const lum2 = this.luminance(color2)
    const lighter = Math.max(lum1, lum2)
    const darker = Math.min(lum1, lum2)
    return (lighter + 0.05) / (darker + 0.05)
  }

  private rgbToHsl(color: RGB): HSL {
    const r = color.r / 255
    const g = color.g / 255
    const b = color.b / 255

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    let h = 0, s = 0
    const l = (max + min) / 2

    if (max !== min) {
      const d = max - min
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min)

      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
        case g: h = ((b - r) / d + 2) / 6; break
        case b: h = ((r - g) / d + 4) / 6; break
      }
    }

    return { h: h * 360, s, l }
  }

  private hslToRgb(hsl: HSL): RGB {
    const h = hsl.h / 360
    const s = hsl.s
    const l = hsl.l

    let r, g, b

    if (s === 0) {
      r = g = b = l
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1
        if (t > 1) t -= 1
        if (t < 1/6) return p + (q - p) * 6 * t
        if (t < 1/2) return q
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6
        return p
      }

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s
      const p = 2 * l - q
      r = hue2rgb(p, q, h + 1/3)
      g = hue2rgb(p, q, h)
      b = hue2rgb(p, q, h - 1/3)
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    }
  }

  private darkenColor(color: RGB, amount: number): RGB {
    const hsl = this.rgbToHsl(color)
    hsl.l = Math.max(0, hsl.l * (1 - amount))
    return this.hslToRgb(hsl)
  }

  private lightenColor(color: RGB, amount: number): RGB {
    const hsl = this.rgbToHsl(color)
    hsl.l = Math.min(1, hsl.l + (1 - hsl.l) * amount)
    return this.hslToRgb(hsl)
  }

  private saturateColor(color: RGB, amount: number): RGB {
    const hsl = this.rgbToHsl(color)
    hsl.s = Math.min(1, hsl.s + amount)
    return this.hslToRgb(hsl)
  }

  private generateBackground(primary: RGB): RGB {
    const hsl = this.rgbToHsl(primary)
    
    hsl.s = Math.max(0.1, hsl.s * 0.3)
    hsl.l = 0.05
    
    return this.hslToRgb(hsl)
  }

  private generateTextColors(background: RGB, accent: RGB): { text: RGB; textMuted: RGB } {
    const backgroundLum = this.luminance(background)
    
    if (backgroundLum > 0.5) {
      return {
        text: { r: 0, g: 0, b: 0 },
        textMuted: { r: 100, g: 100, b: 100 }
      }
    } else {
      return {
        text: { r: 255, g: 255, b: 255 },
        textMuted: { r: 179, g: 179, b: 179 }
      }
    }
  }

  private rgbToHex(color: RGB): string {
    const toHex = (n: number) => n.toString(16).padStart(2, '0')
    return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`
  }

  hexToRgb(hex: string): RGB | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null
  }

  hexToRgba(hex: string, alpha: number): string {
    const rgb = this.hexToRgb(hex)
    if (!rgb) return hex
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
  }

  interpolateColors(color1: string, color2: string, t: number): string {
    const rgb1 = this.hexToRgb(color1)
    const rgb2 = this.hexToRgb(color2)
    
    if (!rgb1 || !rgb2) return color1

    const interpolated: RGB = {
      r: Math.round(rgb1.r + (rgb2.r - rgb1.r) * t),
      g: Math.round(rgb1.g + (rgb2.g - rgb1.g) * t),
      b: Math.round(rgb1.b + (rgb2.b - rgb1.b) * t)
    }

    return this.rgbToHex(interpolated)
  }

  getDefaultPalette(): ColorPalette {
    return {
      primary: '#1DB954',
      secondary: '#1ed760',
      accent: '#191414',
      background: '#121212',
      text: '#ffffff',
      textMuted: '#b3b3b3'
    }
  }

  generatePulseGlow(
    baseColor: string,
    intensity: number,
    spread: number = 20
  ): string {
    const rgb = this.hexToRgb(baseColor)
    if (!rgb) return `0 0 ${spread}px ${baseColor}`
    
    const alpha = Math.min(0.8, intensity * 0.5)
    return `0 0 ${spread}px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
  }
}

export const colorExtractor = new ColorExtractor()
