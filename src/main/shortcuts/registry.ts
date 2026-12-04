import type { AppState, ShortcutKey } from '@shared/state'

export type ShortcutEnablement = Record<ShortcutKey, boolean>

/** Which global shortcuts should be active for the given state. */
export function shortcutsToRegister(state: AppState): ShortcutEnablement {
  if (state.isRecordingShortcut) {
    return {
      toggleVisibility: false,
      ask: false,
      clear: false,
      discardLine: false,
      attachScreenshot: false,
      newSession: false,
      answerPrevious: false,
      answerNext: false,
      toggleSession: false,
      moveUp: false,
      moveDown: false,
      moveLeft: false,
      moveRight: false,
      scrollUp: false,
      scrollDown: false,
      cycleCodeMode: false,
      toggleCodeLanguage: false,
      quit: false,
    }
  }
  const loaded = state.windowsLoaded
  const active = loaded && state.isListening
  const chatOpen = active && state.showChat
  return {
    // Invisibility is worth switching on before a call starts, so it cannot wait for listening.
    toggleVisibility: loaded,
    ask: chatOpen,
    clear: chatOpen,
    discardLine: chatOpen,
    attachScreenshot: chatOpen,
    // Like start/stop: a new session also starts listening, so it must work from idle.
    newSession: loaded,
    answerPrevious: chatOpen,
    answerNext: chatOpen,
    toggleSession: loaded,
    moveUp: active,
    moveDown: active,
    moveLeft: active,
    moveRight: active,
    scrollUp: chatOpen,
    scrollDown: chatOpen,
    // Code mode is set before a coding round as often as during one.
    cycleCodeMode: loaded,
    toggleCodeLanguage: loaded,
    // A way out that works without touching the mouse or finding the menu.
    quit: loaded,
  }
}

export type Registrations = Record<string, string | null | undefined>

export interface RegistrationDiff {
  register: Array<[key: string, accelerator: string]>
  unregister: string[]
}

/** Computes which accelerators to (un)register to move from `prev` to `next`. */
export function diffRegistrations(prev: Registrations, next: Registrations): RegistrationDiff {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)])
  const diff: RegistrationDiff = { register: [], unregister: [] }
  for (const key of keys) {
    const before = prev[key] ?? null
    const after = next[key] ?? null
    if (before === after) continue
    if (before) diff.unregister.push(before)
    if (after) diff.register.push([key, after])
  }
  return diff
}
