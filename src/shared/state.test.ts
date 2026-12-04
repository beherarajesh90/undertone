import { describe, expect, it } from 'vitest'
import { AppStateSchema, defaultState, nextCodeMode, applyPatch, RendererPatchSchema, MAX_TRANSCRIPT_ENTRIES, MAX_TRANSCRIPT_TEXT_CHARS, MAX_CHAT_HEIGHT } from './state'

describe('RendererPatchSchema', () => {
  it('accepts the fields the renderer may change', () => {
    const patch = RendererPatchSchema.parse({ isListening: true, showChat: true, isInvisible: true, screenUse: 'off', chatExpandedHeight: 600 })
    expect(patch).toEqual({ isListening: true, showChat: true, isInvisible: true, screenUse: 'off', chatExpandedHeight: 600 })
  })

  it('rejects fields owned by the main process', () => {
    for (const forbidden of [{ shortcuts: { ask: 'CommandOrControl+C' } }, { windowsLoaded: true }, { isCapturingScreenshot: true }, { isRecordingShortcut: true }]) {
      expect(() => RendererPatchSchema.parse(forbidden)).toThrow()
    }
  })

  it('keeps the queued-screenshot flag and its shortcut main-owned and defaulted', () => {
    expect(defaultState().screenshotQueued).toBe(false)
    expect(defaultState().shortcuts.attachScreenshot).toBe('CommandOrControl+Shift+S')
    expect(() => RendererPatchSchema.parse({ screenshotQueued: true })).toThrow()
  })

  it('tracks whether context is set in main-owned state', () => {
    expect(defaultState().contextSet).toBe(false)
    expect(() => RendererPatchSchema.parse({ contextSet: true })).toThrow()
  })

  it('has default shortcuts for paging through answers', () => {
    expect(defaultState().shortcuts.answerPrevious).toBe('CommandOrControl+Alt+Left')
    expect(defaultState().shortcuts.answerNext).toBe('CommandOrControl+Alt+Right')
  })

  it('defaults code mode to auto in Java, with shortcuts to change both', () => {
    const s = defaultState()
    expect(s.codeMode).toBe('auto')
    expect(s.codeLanguage).toBe('java')
    expect(s.shortcuts.cycleCodeMode).toBe('CommandOrControl+Alt+C')
    expect(s.shortcuts.toggleCodeLanguage).toBe('CommandOrControl+Alt+L')
  })

  it('defaults a global shortcut to quit the app', () => {
    expect(defaultState().shortcuts.quit).toBe('CommandOrControl+Alt+Q')
  })

  it('lets the renderer change code mode and language', () => {
    expect(RendererPatchSchema.parse({ codeMode: 'always', codeLanguage: 'python' })).toEqual({ codeMode: 'always', codeLanguage: 'python' })
    expect(() => RendererPatchSchema.parse({ codeMode: 'sometimes' })).toThrow()
    expect(() => RendererPatchSchema.parse({ codeLanguage: 'rust' })).toThrow()
  })

  it('cycles code mode from auto to always to off and back', () => {
    expect(nextCodeMode('auto')).toBe('always')
    expect(nextCodeMode('always')).toBe('off')
    expect(nextCodeMode('off')).toBe('auto')
  })

  it('has a default shortcut for a new session', () => {
    expect(defaultState().shortcuts.newSession).toBe('CommandOrControl+Alt+N')
  })

  it('lets the renderer report the measured control bar width within bounds', () => {
    expect(defaultState().controlWidth).toBe(54)
    expect(RendererPatchSchema.parse({ controlWidth: 410 })).toEqual({ controlWidth: 410 })
    expect(() => RendererPatchSchema.parse({ controlWidth: 30 })).toThrow()
    expect(() => RendererPatchSchema.parse({ controlWidth: 5000 })).toThrow()
  })

  it('lets the renderer toggle automatic answers but not the profile name or answering flag', () => {
    expect(defaultState().autoAnswer).toBe(true)
    expect(defaultState().profileName).toBeNull()
    expect(defaultState().isAnswering).toBe(false)
    expect(RendererPatchSchema.parse({ autoAnswer: false })).toEqual({ autoAnswer: false })
    expect(() => RendererPatchSchema.parse({ profileName: 'x' })).toThrow()
    expect(() => RendererPatchSchema.parse({ isAnswering: true })).toThrow()
  })

  it('lets the renderer pick the accent, microphone and login item', () => {
    expect(defaultState().accent).toBe('ember')
    expect(defaultState().micDeviceId).toBeNull()
    expect(defaultState().openAtLogin).toBe(false)
    expect(RendererPatchSchema.parse({ accent: 'violet', micDeviceId: 'abc', openAtLogin: true })).toEqual({ accent: 'violet', micDeviceId: 'abc', openAtLogin: true })
    expect(() => RendererPatchSchema.parse({ accent: 'pink' })).toThrow()
  })

  it('caps the chat height', () => {
    expect(() => RendererPatchSchema.parse({ chatExpandedHeight: MAX_CHAT_HEIGHT + 1 })).toThrow()
  })

  it('rejects transcript replacement from the renderer; the main process owns it through operations', () => {
    const entry = { id: 'a', role: 'me', createdAt: '2026-10-19T10:00:00.000Z', relativeMs: 0, status: 'done', text: 'x' }
    expect(() => RendererPatchSchema.parse({ transcript: [entry] })).toThrow()
  })

  it('caps transcript length and entry text in the state schema', () => {
    const entry = { id: 'a', role: 'me', createdAt: '2026-10-19T10:00:00.000Z', relativeMs: 0, status: 'done', text: 'x' }
    expect(() => applyPatch(defaultState(), { transcript: Array.from({ length: MAX_TRANSCRIPT_ENTRIES + 1 }, () => entry) } as never)).toThrow()
    expect(() => applyPatch(defaultState(), { transcript: [{ ...entry, text: 'x'.repeat(MAX_TRANSCRIPT_TEXT_CHARS + 1) }] } as never)).toThrow()
  })
})

describe('AppState', () => {
  it('provides safe defaults', () => {
    const s = defaultState()
    expect(s.isInvisible).toBe(true)
    expect(s.noFocusWhenInvisible).toBe(false)
    expect(s.isCapturingScreenshot).toBe(false)
    expect(s.showChat).toBe(false)
    expect(s.isListening).toBe(false)
    expect(s.screenUse).toBe('required')
    expect(s.transcript).toEqual([])
    expect(s.shortcuts.ask).toBe('CommandOrControl+Enter')
    expect(s.shortcuts.clear).toBe('CommandOrControl+R')
    expect(s.shortcuts.discardLine).toBe('CommandOrControl+Shift+R')
  })

  it('parses a full state object', () => {
    const parsed = AppStateSchema.parse(defaultState())
    expect(parsed).toEqual(defaultState())
  })

  it('applies a patch immutably', () => {
    const before = defaultState()
    const after = applyPatch(before, { isInvisible: false })
    expect(after.isInvisible).toBe(false)
    expect(before.isInvisible).toBe(true)
    expect(after).not.toBe(before)
  })

  it('rejects an invalid patch', () => {
    const before = defaultState()
    expect(() => applyPatch(before, { screenUse: 'sometimes' } as never)).toThrow()
  })
})
