// Waveform of an audio blob drawn on a canvas.
//
// Ported from react-audio-visualize 1.2.0 (MIT, Copyright (c) 2023 Samhir
// Tarif, https://github.com/samhirtarif/react-audio-visualize): its published
// build bundles React 18's JSX runtime, which cannot render under React 19.
// Same bar computation and drawing; only the static (non-playback) path that
// the mint form uses is kept.
import { useEffect, useRef } from 'react'

const calculateBarData = (buffer, height, width, barWidth, gap) => {
  const data = buffer.getChannelData(0)
  const units = width / (barWidth + gap)
  const step = Math.floor(data.length / units)
  const amp = height / 2

  let bars = []
  let maxDataPoint = 0
  for (let i = 0; i < units; i++) {
    let negSum = 0
    let negCount = 0
    let posSum = 0
    let posCount = 0
    for (let j = 0; j < step && i * step + j < buffer.length; j++) {
      const datum = data[i * step + j]
      if (datum <= 0) {
        negSum += datum
        negCount++
      }
      if (datum > 0) {
        posSum += datum
        posCount++
      }
    }
    const bar = { max: posSum / posCount, min: negSum / negCount }
    if (bar.max > maxDataPoint) maxDataPoint = bar.max
    if (Math.abs(bar.min) > maxDataPoint) maxDataPoint = Math.abs(bar.min)
    bars.push(bar)
  }

  if (amp * 0.8 > maxDataPoint * amp) {
    const adjustmentFactor = (amp * 0.8) / maxDataPoint
    bars = bars.map((bar) => ({
      max: bar.max * adjustmentFactor,
      min: bar.min * adjustmentFactor,
    }))
  }
  return bars
}

const draw = (bars, canvas, barWidth, gap, backgroundColor, barColor) => {
  const amp = canvas.height / 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (backgroundColor !== 'transparent') {
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  ctx.fillStyle = barColor
  bars.forEach((bar, i) => {
    const x = i * (barWidth + gap)
    const y = amp + bar.min
    const h = amp + bar.max - y
    ctx.beginPath()
    if (ctx.roundRect) {
      ctx.roundRect(x, y, barWidth, h, 50)
      ctx.fill()
    } else {
      ctx.fillRect(x, y, barWidth, h)
    }
  })
}

export const AudioVisualizer = ({
  blob,
  width,
  height,
  barWidth = 2,
  gap = 1,
  style,
  backgroundColor = 'transparent',
  barColor = 'rgb(184, 184, 184)',
}) => {
  const canvasRef = useRef(null)

  useEffect(() => {
    ;(async () => {
      if (!canvasRef.current) return
      if (!blob) {
        const empty = Array.from({ length: 100 }, () => ({ max: 0, min: 0 }))
        draw(empty, canvasRef.current, barWidth, gap, backgroundColor, barColor)
        return
      }
      const audioBuffer = await blob.arrayBuffer()
      await new AudioContext().decodeAudioData(audioBuffer, (buffer) => {
        if (!canvasRef.current) return
        const bars = calculateBarData(buffer, height, width, barWidth, gap)
        draw(bars, canvasRef.current, barWidth, gap, backgroundColor, barColor)
      })
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob])

  return <canvas ref={canvasRef} width={width} height={height} style={style} />
}
