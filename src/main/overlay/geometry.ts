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

/** The top-left corner of the work area. */
export function initialControlPosition(display: DisplayLike): Point {
  return { x: display.workArea.x, y: display.workArea.y }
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
 * Position for the chat panel: on the control bar's top edge, right of it with a small gap, so the
 * answer starts as high as the bar does. When the right side is off the work area, it goes to the left.
 */
export function chatAnchorFor(control: Rect, chat: Size, workArea: Rect): Rect {
  const right = control.x + control.width + CHAT_GAP_PX
  const fitsRight = right + chat.width <= workArea.x + workArea.width
  const x = fitsRight ? right : control.x - CHAT_GAP_PX - chat.width
  return { x, y: control.y, width: chat.width, height: chat.height }
}
