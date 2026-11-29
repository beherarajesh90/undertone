import { useCallback, useEffect, useRef, useState } from 'react'
import { IPC } from '@shared/ipc'

export type AnswerStatus = 'idle' | 'streaming' | 'done' | 'error'

/** An answer from earlier in this session, kept so it can be read again. */
export interface HistoryEntry {
  id: string
  /** What the answer was for: the question typed, or the interviewer's line. */
  askedAbout: string
  text: string
}

/** Enough to go back through a whole interview, without growing without limit. */
export const MAX_HISTORY = 20

export interface AnswerHandle {
  answer: string
  status: AnswerStatus
  error: string | null
  /** Whether the main process attached a screenshot to the current question. */
  screenshotAttached: boolean
  /** What the current answer is for. */
  askedAbout: string
  /** Earlier answers of this session, oldest first. The current answer is not in it. */
  history: HistoryEntry[]
  ask(question: string, askedAbout?: string): Promise<void>
  /** Throws the current answer away. Earlier answers stay. */
  clear(): void
  /** Forgets the current answer and every earlier one. */
  reset(): void
}

const newRequestId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Asks the main process for an answer and accumulates the streamed chunks for the latest request only. */
export function useAnswer(): AnswerHandle {
  const [answer, setAnswer] = useState('')
  const [status, setStatus] = useState<AnswerStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [screenshotAttached, setScreenshotAttached] = useState(false)
  const [askedAbout, setAskedAbout] = useState('')
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const currentRequest = useRef<string | null>(null)
  const streaming = useRef(false)
  // The callbacks below must see the current answer without being recreated on every chunk.
  const answerText = useRef('')
  const askedText = useRef('')

  const showAnswer = useCallback((text: string) => {
    answerText.current = text
    setAnswer(text)
  }, [])

  const reset = useCallback(() => {
    currentRequest.current = null
    streaming.current = false
    showAnswer('')
    askedText.current = ''
    setAskedAbout('')
    setError(null)
    setScreenshotAttached(false)
    setStatus('idle')
    setHistory([])
  }, [showAnswer])

  useEffect(() => {
    const isCurrent = (requestId: string) => requestId === currentRequest.current
    const unsubscribers = [
      window.ipc.on(IPC.answerStarted, ({ requestId, screenshotAttached: attached }) => {
        if (isCurrent(requestId)) setScreenshotAttached(attached)
      }),
      window.ipc.on(IPC.answerChunk, ({ requestId, text }) => {
        if (isCurrent(requestId)) showAnswer(answerText.current + text)
      }),
      window.ipc.on(IPC.answerDone, ({ requestId }) => {
        if (!isCurrent(requestId)) return
        streaming.current = false
        setStatus('done')
      }),
      window.ipc.on(IPC.answerError, ({ requestId, message }) => {
        if (!isCurrent(requestId)) return
        streaming.current = false
        setStatus('error')
        setError(message)
      }),
      window.ipc.on(IPC.sessionReset, () => reset()),
    ]
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
  }, [reset, showAnswer])

  /** Cancels whatever is streaming right now. Fire and forget: main stops the stream on its side. */
  const cancelCurrent = useCallback(() => {
    const previous = currentRequest.current
    if (!previous || !streaming.current) return
    streaming.current = false
    window.ipc.invoke(IPC.cancelAsk, { requestId: previous }).catch(() => undefined)
  }, [])

  const ask = useCallback(
    async (question: string, about = '') => {
      cancelCurrent()
      // The answer being replaced goes into history, even if it was cut short: it is still worth reading.
      const earlier = answerText.current.trim()
      if (earlier && currentRequest.current) {
        const entry: HistoryEntry = { id: currentRequest.current, askedAbout: askedText.current, text: earlier }
        setHistory((previous) => [...previous, entry].slice(-MAX_HISTORY))
      }
      // Claim the request synchronously so overlapping calls cannot both proceed with the same "previous".
      const requestId = newRequestId()
      currentRequest.current = requestId
      streaming.current = true
      askedText.current = about
      setAskedAbout(about)
      showAnswer('')
      setError(null)
      setScreenshotAttached(false)
      setStatus('streaming')
      try {
        await window.ipc.invoke(IPC.ask, { requestId, question })
      } catch (cause) {
        if (currentRequest.current !== requestId) return
        streaming.current = false
        setStatus('error')
        setError(describe(cause))
      }
    },
    [cancelCurrent, showAnswer],
  )

  const clear = useCallback(() => {
    cancelCurrent()
    currentRequest.current = null
    showAnswer('')
    askedText.current = ''
    setAskedAbout('')
    setError(null)
    setScreenshotAttached(false)
    setStatus('idle')
  }, [cancelCurrent, showAnswer])

  return { answer, status, error, screenshotAttached, askedAbout, history, ask, clear, reset }
}
