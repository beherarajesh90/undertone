// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { IPC, type AskRequest } from '@shared/ipc'
import { installFakeIpc, type FakeIpc } from '../test/fake-ipc'
import { useAnswer } from './useAnswer'

let ipc: FakeIpc
let lastRequest: AskRequest | null

beforeEach(() => {
  ipc = installFakeIpc()
  lastRequest = null
  ipc.respond(IPC.ask, (request) => {
    lastRequest = request
  })
  ipc.respond(IPC.cancelAsk, () => undefined)
})

describe('useAnswer history', () => {
  const answerTo = async (result: { current: ReturnType<typeof useAnswer> }, question: string, about: string, text: string) => {
    await act(() => result.current.ask(question, about))
    const id = lastRequest!.requestId
    act(() => ipc.emit(IPC.answerChunk, { requestId: id, text }))
    act(() => ipc.emit(IPC.answerDone, { requestId: id }))
    return id
  }

  it('starts with no history and remembers what the current answer is about', async () => {
    const { result } = renderHook(() => useAnswer())
    expect(result.current.history).toEqual([])
    await act(() => result.current.ask('', 'Why this role?'))
    expect(result.current.askedAbout).toBe('Why this role?')
  })

  it('moves the previous answer into history when a new question is asked', async () => {
    const { result } = renderHook(() => useAnswer())
    const first = await answerTo(result, '', 'Why this role?', 'Because growth.')
    await act(() => result.current.ask('', 'Tell me about an outage.'))
    expect(result.current.history).toEqual([{ id: first, askedAbout: 'Why this role?', text: 'Because growth.' }])
    expect(result.current.answer).toBe('')
    expect(result.current.askedAbout).toBe('Tell me about an outage.')
  })

  it('keeps answers oldest first across several questions', async () => {
    const { result } = renderHook(() => useAnswer())
    await answerTo(result, '', 'one', 'A1')
    await answerTo(result, '', 'two', 'A2')
    await act(() => result.current.ask('', 'three'))
    expect(result.current.history.map((entry) => entry.text)).toEqual(['A1', 'A2'])
  })

  it('does not keep an answer that never produced text', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('', 'first'))
    await act(() => result.current.ask('', 'second'))
    expect(result.current.history).toEqual([])
  })

  it('keeps the partial text of an answer that a new question cut short', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('', 'first'))
    act(() => ipc.emit(IPC.answerChunk, { requestId: lastRequest!.requestId, text: 'Half an ans' }))
    await act(() => result.current.ask('', 'second'))
    expect(result.current.history.map((entry) => entry.text)).toEqual(['Half an ans'])
  })

  it('clear discards the current answer without keeping it, and leaves older answers', async () => {
    const { result } = renderHook(() => useAnswer())
    await answerTo(result, '', 'one', 'A1')
    await answerTo(result, '', 'two', 'A2')
    act(() => result.current.clear())
    expect(result.current.answer).toBe('')
    expect(result.current.history.map((entry) => entry.text)).toEqual(['A1'])
  })

  it('reset empties the history as well', async () => {
    const { result } = renderHook(() => useAnswer())
    await answerTo(result, '', 'one', 'A1')
    await answerTo(result, '', 'two', 'A2')
    act(() => result.current.reset())
    expect(result.current).toMatchObject({ answer: '', status: 'idle', history: [], askedAbout: '' })
  })

  it('empties everything when the main process says a new session began', async () => {
    const { result } = renderHook(() => useAnswer())
    await answerTo(result, '', 'one', 'A1')
    await answerTo(result, '', 'two', 'A2')
    act(() => ipc.emit(IPC.sessionReset, undefined))
    expect(result.current).toMatchObject({ answer: '', status: 'idle', history: [], askedAbout: '' })
  })

  it('keeps only the newest twenty answers', async () => {
    const { result } = renderHook(() => useAnswer())
    for (let i = 0; i < 24; i++) await answerTo(result, '', `q${i}`, `A${i}`)
    await act(() => result.current.ask('', 'last'))
    expect(result.current.history).toHaveLength(20)
    expect(result.current.history[0]?.text).toBe('A4')
    expect(result.current.history.at(-1)?.text).toBe('A23')
  })
})

describe('useAnswer', () => {
  it('starts idle with an empty answer', () => {
    const { result } = renderHook(() => useAnswer())
    expect(result.current).toMatchObject({ answer: '', status: 'idle', error: null })
  })

  it('sends the question and accumulates chunks for that request', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('What next?'))
    expect(result.current.status).toBe('streaming')
    expect(lastRequest?.question).toBe('What next?')
    const id = lastRequest!.requestId
    act(() => ipc.emit(IPC.answerChunk, { requestId: id, text: 'Say ' }))
    act(() => ipc.emit(IPC.answerChunk, { requestId: id, text: 'hello.' }))
    expect(result.current.answer).toBe('Say hello.')
    act(() => ipc.emit(IPC.answerDone, { requestId: id }))
    expect(result.current.status).toBe('done')
  })

  it('ignores chunks from an older request', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('first'))
    const first = lastRequest!.requestId
    await act(() => result.current.ask('second'))
    const second = lastRequest!.requestId
    expect(first).not.toBe(second)
    act(() => ipc.emit(IPC.answerChunk, { requestId: first, text: 'stale' }))
    act(() => ipc.emit(IPC.answerChunk, { requestId: second, text: 'fresh' }))
    expect(result.current.answer).toBe('fresh')
  })

  it('cancels the previous request when a new question is asked while streaming', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('first'))
    const first = lastRequest!.requestId
    await act(() => result.current.ask('second'))
    expect(ipc.bridge.invoke).toHaveBeenCalledWith(IPC.cancelAsk, { requestId: first })
  })

  it('remembers whether a screenshot was attached to the current answer', async () => {
    const { result } = renderHook(() => useAnswer())
    expect(result.current.screenshotAttached).toBe(false)
    await act(() => result.current.ask('q'))
    act(() => ipc.emit(IPC.answerStarted, { requestId: lastRequest!.requestId, screenshotAttached: true }))
    expect(result.current.screenshotAttached).toBe(true)
    act(() => ipc.emit(IPC.answerStarted, { requestId: 'stale', screenshotAttached: false }))
    expect(result.current.screenshotAttached).toBe(true)
    act(() => result.current.clear())
    expect(result.current.screenshotAttached).toBe(false)
  })

  it('surfaces errors for the current request', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('q'))
    act(() => ipc.emit(IPC.answerError, { requestId: lastRequest!.requestId, message: 'Claude request failed: 401' }))
    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe('Claude request failed: 401')
  })

  it('clears the answer and returns to idle', async () => {
    const { result } = renderHook(() => useAnswer())
    await act(() => result.current.ask('q'))
    act(() => ipc.emit(IPC.answerChunk, { requestId: lastRequest!.requestId, text: 'x' }))
    act(() => result.current.clear())
    expect(result.current).toMatchObject({ answer: '', status: 'idle', error: null })
  })
})
