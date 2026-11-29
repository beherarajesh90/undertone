import { describe, expect, it } from 'vitest'
import { clampToWorkArea, initialControlPosition, chatAnchorFor } from './geometry'

const display = {
  bounds: { x: 0, y: 0, width: 1920, height: 1080 },
  workArea: { x: 0, y: 0, width: 1920, height: 1040 },
}

describe('initialControlPosition', () => {
  it('puts the bar in the top-left corner of the work area', () => {
    expect(initialControlPosition(display)).toEqual({ x: 0, y: 0 })
  })

  it('respects a display offset on multi-monitor setups', () => {
    const second = {
      bounds: { x: 1920, y: 0, width: 1000, height: 800 },
      workArea: { x: 1920, y: 30, width: 1000, height: 770 },
    }
    expect(initialControlPosition(second)).toEqual({ x: 1920, y: 30 })
  })
})

describe('clampToWorkArea', () => {
  it('leaves bounds inside the work area unchanged', () => {
    expect(clampToWorkArea({ x: 100, y: 100, width: 163, height: 50 }, display)).toEqual({
      x: 100,
      y: 100,
      width: 163,
      height: 50,
    })
  })

  it('clamps bounds that overflow the right and bottom edges', () => {
    expect(clampToWorkArea({ x: 1900, y: 1030, width: 163, height: 50 }, display)).toEqual({
      x: 1757,
      y: 990,
      width: 163,
      height: 50,
    })
  })

  it('clamps negative positions to the work area origin', () => {
    expect(clampToWorkArea({ x: -40, y: -10, width: 163, height: 50 }, display)).toEqual({
      x: 0,
      y: 0,
      width: 163,
      height: 50,
    })
  })
})

describe('chatAnchorFor', () => {
  const chat = { width: 540, height: 140 }

  it('puts the chat right of the control bar on the same top edge, with a 6px gap', () => {
    const anchor = chatAnchorFor({ x: 0, y: 0, width: 54, height: 164 }, chat, display.workArea)
    expect(anchor).toEqual({ x: 60, y: 0, width: 540, height: 140 })
  })

  it('prefers the right side when the chat fits on both', () => {
    const anchor = chatAnchorFor({ x: 700, y: 0, width: 54, height: 164 }, chat, display.workArea)
    expect(anchor.x).toBe(760)
  })

  it('flips the chat to the left of the bar when it would not fit on the right', () => {
    const anchor = chatAnchorFor({ x: 1800, y: 30, width: 54, height: 164 }, chat, display.workArea)
    expect(anchor).toEqual({ x: 1254, y: 30, width: 540, height: 140 })
  })
})
