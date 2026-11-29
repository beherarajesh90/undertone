export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export interface Rect extends Point, Size {}

/** The subset of Electron's `Display` the overlay needs. Kept local so this module stays pure. */
export interface DisplayLike {
  bounds: Rect
  workArea: Rect
}

const CHAT_GAP_PX = 6

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max)

/** On the top edge of the work area, just right of a chat panel that is centred on the display. */
export function initialControlPosition(display: DisplayLike, chatWidth: number): Point {
  return {
    x: display.bounds.x + Math.round((display.bounds.width + chatWidth) / 2) + CHAT_GAP_PX,
    y: display.workArea.y,
  }
}

/** Keeps a window fully inside the display's work area. */
export function clampToWorkArea(rect: Rect, display: DisplayLike): Rect {
  const { workArea } = display
  return {
    ...rect,
    x: clamp(rect.x, workArea.x, workArea.x + workArea.width - rect.width),
    y: clamp(rect.y, workArea.y, workArea.y + workArea.height - rect.height),
  }
}

/**
 * Position for the chat panel: on the control bar's top edge, left of it with a small gap, so the
 * answer starts as high as the bar does. When the left side is off the work area, it goes to the right.
 */
export function chatAnchorFor(control: Rect, chat: Size, workArea: Rect): Rect {
  const left = control.x - CHAT_GAP_PX - chat.width
  const x = left >= workArea.x ? left : control.x + control.width + CHAT_GAP_PX
  return { x, y: control.y, width: chat.width, height: chat.height }
}
