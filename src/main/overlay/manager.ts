import type { AppState } from '@shared/state'
import { chatAnchorFor, clampToWorkArea, initialControlPosition, type DisplayLike, type Point, type Rect, type Size } from './geometry'
import {
  CHAT_MIN_HEIGHT,
  CHAT_WIDTH,
  CONTROL_SIZE,
  chatHeightFor,
  contentProtectionFor,
  isFocusable,
  overlayWindowOptions,
  type OverlayKind,
  type OverlayWindowOptions,
} from './window-options'

/** The subset of Electron's `BrowserWindow` the manager drives, so tests can supply a fake. */
export interface OverlayWindow {
  setContentProtection(enabled: boolean): void
  setFocusable(enabled: boolean): void
  isFocusable(): boolean
  setSkipTaskbar(skip: boolean): void
  /** Pin above other windows at the highest level; the default `floating` level loses to fullscreen apps. */
  setAlwaysOnTop(flag: boolean, level: 'screen-saver'): void
  show(): void
  hide(): void
  isVisible(): boolean
  getBounds(): Rect
  /**
   * Moves and sizes in one call. Never move with a bare position: on Windows at fractional DPI scaling,
   * Electron rounds the size up on every `setPosition`, so a dragged window grows without limit.
   */
  setBounds(rect: Rect): void
  setSize(width: number, height: number): void
  setOpacity(value: number): void
  isDestroyed(): boolean
  destroy(): void
  loadRoute(route: string): void
}

export interface OverlayManagerDeps {
  createWindow(kind: OverlayKind, options: OverlayWindowOptions): OverlayWindow
  primaryDisplay(): DisplayLike
  displayMatching(rect: Rect): DisplayLike
  platform: NodeJS.Platform
  schedule(fn: () => void, delayMs: number): void
}

export interface OverlayManager {
  update(state: AppState): void
  getWindow(kind: OverlayKind): OverlayWindow | null
  forEachWindow(fn: (window: OverlayWindow, kind: OverlayKind) => void): void
  moveControlBy(delta: { deltaX?: number; deltaY?: number }): void
  setControlPosition(point: Point): void
  resetControlPosition(): void
  dispose(): void
}

/** Transparent windows paint a white frame on first show on Windows; showing at opacity 0 hides it. */
export const FADE_IN_DELAY_MS = 30

const ROUTES: Record<OverlayKind, string> = { control: '/control', chat: '/chat' }

export function createOverlayManager(deps: OverlayManagerDeps): OverlayManager {
  const windows: Record<OverlayKind, OverlayWindow | null> = { control: null, chat: null }
  /** The size each window should have. Moves use it, because a window's reported size may have drifted. */
  const sizes: Record<OverlayKind, Size> = { control: CONTROL_SIZE, chat: { width: CHAT_WIDTH, height: CHAT_MIN_HEIGHT } }

  const live = (kind: OverlayKind): OverlayWindow | null => {
    const w = windows[kind]
    return w && !w.isDestroyed() ? w : null
  }

  function ensureWindows(state: AppState): { control: OverlayWindow; chat: OverlayWindow } {
    let control = live('control')
    if (!control) {
      const position = initialControlPosition(deps.primaryDisplay(), CHAT_WIDTH)
      sizes.control = { width: state.controlWidth, height: CONTROL_SIZE.height }
      control = deps.createWindow('control', overlayWindowOptions('control', state, position))
      control.setAlwaysOnTop(true, 'screen-saver')
      control.loadRoute(ROUTES.control)
      windows.control = control
    }
    let chat = live('chat')
    if (!chat) {
      sizes.chat = { width: CHAT_WIDTH, height: chatHeightFor(state) }
      chat = deps.createWindow('chat', overlayWindowOptions('chat', state))
      chat.setAlwaysOnTop(true, 'screen-saver')
      chat.loadRoute(ROUTES.chat)
      windows.chat = chat
      anchorChat()
    }
    return { control, chat }
  }

  function showWithoutFlash(window: OverlayWindow): void {
    // Windows can drop topmost order across hide/show, so assert it again before each show.
    window.setAlwaysOnTop(true, 'screen-saver')
    if (deps.platform === 'darwin') {
      window.show()
      return
    }
    window.setOpacity(0)
    window.show()
    deps.schedule(() => {
      if (!window.isDestroyed()) window.setOpacity(1)
    }, FADE_IN_DELAY_MS)
  }

  function syncVisibility(window: OverlayWindow, shouldShow: boolean): void {
    if (shouldShow === window.isVisible()) return
    if (shouldShow) showWithoutFlash(window)
    else window.hide()
  }

  function syncFocus(window: OverlayWindow, state: AppState): void {
    const focusable = isFocusable(state)
    if (focusable === window.isFocusable()) return
    window.setFocusable(focusable)
    window.setSkipTaskbar(true)
  }

  function anchorChat(): void {
    const control = live('control')
    const chat = live('chat')
    if (!control || !chat) return
    const current = chat.getBounds()
    const controlRect = { ...control.getBounds(), ...sizes.control }
    const anchored = chatAnchorFor(controlRect, sizes.chat, deps.displayMatching(controlRect).workArea)
    const target = clampToWorkArea(anchored, deps.displayMatching(anchored))
    if (target.x !== current.x || target.y !== current.y) chat.setBounds(target)
  }

  function placeControl(point: Point): void {
    const control = live('control')
    if (!control) return
    const bounds = control.getBounds()
    // Callers may pass a full rect (the 'moved' event does); only its position counts.
    const wanted = { ...sizes.control, x: point.x, y: point.y }
    const clamped = clampToWorkArea(wanted, deps.displayMatching(wanted))
    if (clamped.x !== bounds.x || clamped.y !== bounds.y) control.setBounds(clamped)
    anchorChat()
  }

  return {
    update(state) {
      const { control, chat } = ensureWindows(state)
      const protect = contentProtectionFor(state)
      control.setContentProtection(protect)
      chat.setContentProtection(protect)
      syncFocus(control, state)
      syncFocus(chat, state)

      sizes.chat = { width: CHAT_WIDTH, height: chatHeightFor(state) }
      sizes.control = { width: state.controlWidth, height: CONTROL_SIZE.height }
      // Compare both sides so a window that has drifted from its size is brought back.
      for (const [window, size] of [[chat, sizes.chat], [control, sizes.control]] as const) {
        const { width, height } = window.getBounds()
        if (width === size.width && height === size.height) continue
        window.setSize(size.width, size.height)
        anchorChat()
      }

      const controlVisible = state.windowsLoaded
      const chatVisible = state.windowsLoaded && state.showChat
      syncVisibility(control, controlVisible)
      syncVisibility(chat, chatVisible)
    },

    getWindow: (kind) => live(kind),

    forEachWindow(fn) {
      for (const kind of ['control', 'chat'] as const) {
        const w = live(kind)
        if (w) fn(w, kind)
      }
    },

    moveControlBy({ deltaX = 0, deltaY = 0 }) {
      const control = live('control')
      if (!control) return
      const { x, y } = control.getBounds()
      placeControl({ x: x + deltaX, y: y + deltaY })
    },

    setControlPosition: placeControl,

    resetControlPosition() {
      const control = live('control')
      if (!control) return
      placeControl(initialControlPosition(deps.displayMatching(control.getBounds()), CHAT_WIDTH))
    },

    dispose() {
      for (const kind of ['control', 'chat'] as const) {
        live(kind)?.destroy()
        windows[kind] = null
      }
    },
  }
}
