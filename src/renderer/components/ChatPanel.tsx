import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { ArrowUp, Camera, ChevronDown, ChevronLeft, ChevronRight, Reply, CircleAlert, Ellipsis, MessageCircleMore, RotateCw, X } from 'lucide-react'
import type { TranscriptEntry } from '@shared/state'
import { formatRelative } from '@shared/time'
import type { ModelProgress, ModelStatus } from '../stt/whisper-provider'
import type { HistoryEntry } from '../answer/useAnswer'
import { CODE_FOLLOW_UPS, FOLLOW_UP_LABELS, SPOKEN_FOLLOW_UPS, type FollowUpKind } from '../answer/followup'
import { hasCode } from '../answer/code-blocks'
import type { CodeLanguage, CodeMode } from '@shared/state'
import { MAX_QUESTION_CHARS } from '@shared/ipc'
import { AnswerBody } from './AnswerBody'

const MB = 1_000_000
/** A pasted problem can run long; the count shows only near the limit. */
const COUNT_FROM_CHARS = 6000

/** "Downloading speech model… 38% (75 of 200 MB)" while bytes are still arriving; the plain line otherwise (cached, or being compiled). */
export function modelLoadingLine(progress: ModelProgress | null): string {
  if (!progress || progress.loaded >= progress.total) return 'Loading speech model…'
  return `Downloading speech model… ${progress.percent}% (${Math.round(progress.loaded / MB)} of ${Math.round(progress.total / MB)} MB)`
}
import { Menu, type MenuItem } from './Menu'

export type AnswerStatus = 'idle' | 'streaming' | 'done' | 'error'

/** What the app can do to the panel from outside, such as a keyboard shortcut. */
export interface ChatPanelHandle {
  /** Shows the previous (-1) or next (1) answer; stops at either end. */
  stepAnswer(delta: number): void
}

export interface ChatPanelProps {
  ref?: Ref<ChatPanelHandle>
  transcript: TranscriptEntry[]
  answer: string
  status: AnswerStatus
  error: string | null
  isListening: boolean
  screenshotAttached?: boolean
  modelStatus?: ModelStatus
  /** Download progress while the speech model loads. */
  modelProgress?: ModelProgress | null
  /** Advisory line from the audio pipeline, such as transcription falling behind. */
  notice?: string | null
  lastQuestion?: string
  /** What the current answer is for: the question typed, or the interviewer's latest line. */
  askedAbout?: string
  /** Earlier answers of this session, oldest first, to page back through. */
  history?: HistoryEntry[]
  profileName?: string | null
  profileError?: string | null
  autoAnswer?: boolean
  isInvisible?: boolean
  screenUse?: 'off' | 'required'
  /** A screenshot is queued to go with the next question. */
  screenshotQueued?: boolean
  /** The user has written meeting context. */
  contextSet?: boolean
  codeMode?: CodeMode
  codeLanguage?: CodeLanguage
  /** Auto, then Always, then Off. */
  onCycleCodeMode?(): void
  /** Java or Python. */
  onToggleCodeLanguage?(): void
  /** Puts one code block on the clipboard. */
  onCopyCode?(code: string): void
  onAsk(question: string): void
  onClear(): void
  /** Throws one transcript line away, such as a mishearing. */
  onDiscardLine?(id: string): void
  onRetry?(): void
  /** Asks for a variation of the answer on show: shorter, more detail, or with an example. */
  onFollowUp?(kind: FollowUpKind, context: { askedAbout: string; answer: string }): void
  /** Asks the same question again. Offered on the current answer only. */
  onRegenerate?(): void
  /** Answers one interviewer line, such as a question that automatic answers skipped. */
  onAnswerLine?(text: string): void
  onHide?(): void
  onToggleListening?(): void
  onToggleAutoAnswer?(): void
  onToggleInvisible?(): void
  onToggleScreenUse?(): void
  /** Queues a fresh screenshot for the next question, or removes the queued one. */
  onToggleScreenshot?(): void
  /** Ends this session and starts a fresh one: transcript, answer and what the model remembers are gone. */
  onNewSession?(): void
  /** Opens Settings, where the meeting context is written. */
  onEditContext?(): void
  onPickProfile?(): void
  onClearProfile?(): void
  onDismissProfileError?(): void
  onQuit?(): void
}

const CODE_MODE_LABELS: Record<CodeMode, string> = { auto: 'Auto', always: 'Always', off: 'Off' }
const CODE_LANGUAGE_LABELS: Record<CodeLanguage, string> = { java: 'Java', python: 'Python' }

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform)

export function ChatPanel(props: ChatPanelProps) {
  const { transcript, answer, status, error, isListening, screenshotAttached = false, modelStatus = 'idle', profileName = null, profileError = null } = props
  const [draft, setDraft] = useState('')

  const submit = (text: string) => {
    props.onAsk(text.trim())
    setDraft('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    event.preventDefault()
    if (draft.trim()) submit(draft)
  }

  const expanded = transcript.length > 0 || answer.length > 0 || status !== 'idle' || isListening || props.onToggleListening !== undefined

  // Earlier answers of this session, then the current one. The panel follows the newest unless the
  // user steps back; the choice is dropped as soon as the list changes, so a new answer is always shown.
  const past = props.history ?? []
  const items: Array<{ askedAbout: string; text: string; current: boolean }> = [
    ...past.map((entry) => ({ askedAbout: entry.askedAbout, text: entry.text, current: false })),
    ...(status !== 'idle' ? [{ askedAbout: props.askedAbout ?? '', text: answer, current: true }] : []),
  ]
  const [pick, setPick] = useState<{ count: number; index: number } | null>(null)
  const index = pick && pick.count === items.length ? Math.min(pick.index, items.length - 1) : items.length - 1
  const shown = items[index]
  const isCurrent = shown?.current ?? false

  useImperativeHandle(
    props.ref,
    () => ({
      stepAnswer(delta) {
        if (items.length < 2) return
        setPick({ count: items.length, index: Math.min(Math.max(index + delta, 0), items.length - 1) })
      },
    }),
    [items.length, index],
  )

  // The newest line is the one that matters, so keep the transcript scrolled to it as lines arrive.
  const transcriptBox = useRef<HTMLDivElement>(null)
  const lastEntry = transcript.at(-1)
  useEffect(() => {
    const box = transcriptBox.current
    if (box) box.scrollTop = box.scrollHeight
  }, [transcript.length, lastEntry?.text, lastEntry?.status])
  const stripMessage = status === 'error' && error ? error : profileError
  const dismissStrip = status === 'error' && error ? props.onClear : (props.onDismissProfileError ?? props.onClear)

  const menu: MenuItem[] = [
    ...(props.onToggleAutoAnswer ? [{ kind: 'check', label: 'Automatic answers', checked: props.autoAnswer ?? false, onSelect: props.onToggleAutoAnswer } as const] : []),
    ...(props.onToggleScreenUse
      ? [{ kind: 'check', label: 'Screenshot with every question', checked: props.screenUse === 'required', onSelect: props.onToggleScreenUse } as const]
      : []),
    ...(props.onToggleInvisible ? [{ kind: 'check', label: 'Hidden from screen share', checked: props.isInvisible ?? false, onSelect: props.onToggleInvisible } as const] : []),
    ...(props.onCycleCodeMode
      ? [{ kind: 'action', label: `Code mode: ${CODE_MODE_LABELS[props.codeMode ?? 'auto']}`, title: 'Auto: code for coding questions only. Click to change.', onSelect: props.onCycleCodeMode } as const]
      : []),
    ...(props.onToggleCodeLanguage
      ? [{ kind: 'action', label: `Code language: ${CODE_LANGUAGE_LABELS[props.codeLanguage ?? 'java']}`, title: 'Click to switch between Java and Python.', onSelect: props.onToggleCodeLanguage } as const]
      : []),
    ...(props.onPickProfile
      ? profileName
        ? [
            { kind: 'separator' } as const,
            // The file name rides in the tooltip: a row of its own made the menu taller than the chat window.
            { kind: 'action', label: 'Replace resume', title: `Current resume: ${profileName}`, onSelect: props.onPickProfile } as const,
            ...(props.onClearProfile ? [{ kind: 'action', label: 'Remove resume', onSelect: props.onClearProfile } as const] : []),
          ]
        : [{ kind: 'separator' } as const, { kind: 'action', label: 'Upload resume…', onSelect: props.onPickProfile } as const]
      : []),
    ...(props.onEditContext ? [{ kind: 'action', label: props.contextSet ? 'Edit meeting context' : 'Add meeting context', onSelect: props.onEditContext } as const] : []),
    { kind: 'separator' },
    ...(props.onNewSession ? [{ kind: 'action', label: 'New session', onSelect: props.onNewSession } as const] : []),
    { kind: 'action', label: 'Clear answer', onSelect: props.onClear },
    ...(props.onQuit ? [{ kind: 'action', label: 'Quit', onSelect: props.onQuit } as const] : []),
  ]

  return (
    <div className={`panel ${expanded ? 'expanded' : ''}`}>
      <div className="panel-inner">
        {props.onHide && (
          <div className="hide-zone">
            <button type="button" className="btn grey" aria-label="Hide panel" tabIndex={-1} onClick={props.onHide}>
              <ChevronDown aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="main">
        {modelStatus === 'loading' && <p className="model-status">{modelLoadingLine(props.modelProgress ?? null)}</p>}
        {props.notice && <p className="model-status">{props.notice}</p>}
        <section className="answer-zone" aria-label="Answer">
          {shown ? (
            <div className="answer" aria-live={isCurrent ? 'polite' : 'off'}>
              <div className="answer-head">
                {shown.askedAbout && <span className="asked">{shown.askedAbout}</span>}
                {items.length > 1 && (
                  <nav className="answer-nav" aria-label="Answer history">
                    <button type="button" aria-label="Previous answer" title="Previous answer" tabIndex={-1} disabled={index === 0} onClick={() => setPick({ count: items.length, index: index - 1 })}>
                      <ChevronLeft aria-hidden="true" />
                    </button>
                    <span className="position">
                      {index + 1} of {items.length}
                    </span>
                    <button type="button" aria-label="Next answer" title="Next answer" tabIndex={-1} disabled={index === items.length - 1} onClick={() => setPick({ count: items.length, index: index + 1 })}>
                      <ChevronRight aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </div>
              {isCurrent && screenshotAttached && <span className="caption">Screenshot attached</span>}
              {isCurrent && status === 'streaming' && !answer ? (
                <p className="thinking">
                  <span className="dot" aria-hidden="true" />
                  <span className="sr-only">Thinking…</span>
                </p>
              ) : (
                <AnswerBody text={shown.text} onCopyCode={props.onCopyCode} />
              )}
              {shown.text.trim() !== '' && !(isCurrent && status === 'streaming') && (props.onFollowUp || (isCurrent && status === 'done' && props.onRegenerate)) && (
                <div className="followups">
                  {props.onFollowUp &&
                    (hasCode(shown.text) ? CODE_FOLLOW_UPS : SPOKEN_FOLLOW_UPS).map((kind) => (
                      <button key={kind} type="button" className="chip" tabIndex={-1} onClick={() => props.onFollowUp?.(kind, { askedAbout: shown.askedAbout, answer: shown.text })}>
                        {FOLLOW_UP_LABELS[kind]}
                      </button>
                    ))}
                  {isCurrent && status === 'done' && props.onRegenerate && (
                    <button type="button" className="chip" aria-label="Regenerate" tabIndex={-1} onClick={props.onRegenerate}>
                      <RotateCw aria-hidden="true" /> Regenerate
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="empty">
              <MessageCircleMore className="glyph" aria-hidden="true" />
              {isListening ? (
                <span>Listening… answers appear here as the interviewer asks.</span>
              ) : (
                <>
                  {props.onToggleListening && (
                    <button type="button" className="btn accent" tabIndex={-1} onClick={props.onToggleListening}>
                      Start listening
                    </button>
                  )}
                  <span>Answers appear here.</span>
                </>
              )}
            </div>
          )}
        </section>
        <div className="composer">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={`Ask about your screen or conversation, or ${isMac ? '⌘' : 'Ctrl'}+Enter for the next thing to say`}
            aria-label="Question"
            rows={3}
            maxLength={MAX_QUESTION_CHARS}
          />
          {draft.length > COUNT_FROM_CHARS && (
            <span className="count" aria-live="polite">
              {draft.length.toLocaleString('en-US')} / {MAX_QUESTION_CHARS.toLocaleString('en-US')}
            </span>
          )}
          {props.onToggleScreenshot && (
            <button
              type="button"
              className={`attach ${props.screenshotQueued ? 'queued' : ''}`}
              aria-label={props.screenshotQueued ? 'Remove screenshot' : 'Attach screenshot'}
              aria-pressed={props.screenshotQueued ?? false}
              title={props.screenshotQueued ? 'Screenshot will go with your next question. Click to remove.' : 'Send a screenshot of your screen with your next question'}
              tabIndex={-1}
              onClick={props.onToggleScreenshot}
            >
              <Camera aria-hidden="true" style={{ width: 14, height: 14 }} />
            </button>
          )}
          <Menu
            items={menu}
            trigger={(triggerProps) => (
              <button type="button" className="more" aria-label="More" tabIndex={-1} {...triggerProps}>
                <Ellipsis aria-hidden="true" style={{ width: 16, height: 16 }} />
              </button>
            )}
          />
          <button type="button" className="btn accent send" aria-label="Send message" tabIndex={-1} onClick={() => submit(draft)}>
            <ArrowUp aria-hidden="true" />
          </button>
        </div>
        </div>
        <section className="side" aria-label="Transcript">
          <div className="transcript" ref={transcriptBox}>
            {transcript.length === 0 && <p className="transcript-empty">The conversation appears here.</p>}
            {transcript.map((entry) => {
              const discard = props.onDiscardLine && (
                <button type="button" className="discard" aria-label="Delete line" title="Delete this line" tabIndex={-1} onClick={() => props.onDiscardLine?.(entry.id)}>
                  <X aria-hidden="true" />
                </button>
              )
              const answerLine = props.onAnswerLine && entry.role === 'them' && entry.status === 'done' && entry.text.trim() !== '' && (
                <button type="button" className="answer-line" aria-label="Answer this line" title="Answer this line" tabIndex={-1} onClick={() => props.onAnswerLine?.(entry.text.trim())}>
                  <Reply aria-hidden="true" />
                </button>
              )
              return entry.role === 'them' ? (
                <div key={entry.id} className="line them">
                  <span className="time">
                    Interviewer · <span>{formatRelative(entry.relativeMs)}</span>
                  </span>
                  {entry.status === 'transcribing' ? <em>transcribing…</em> : entry.text}
                  {answerLine}
                  {discard}
                </div>
              ) : (
                <div key={entry.id} className="me">
                  <span className="time">{formatRelative(entry.relativeMs)}</span>
                  {entry.status === 'transcribing' ? <em>transcribing…</em> : entry.text}
                  {discard}
                </div>
              )
            })}
          </div>
        </section>
        {stripMessage && (
          <div className="error-strip" role="alert">
            <CircleAlert aria-hidden="true" style={{ width: 16, height: 16, flexShrink: 0 }} />
            <span className="message">{stripMessage}</span>
            {status === 'error' && props.onRetry && (
              <button type="button" className="chip" tabIndex={-1} onClick={props.onRetry}>
                <RotateCw aria-hidden="true" /> Retry
              </button>
            )}
            <button type="button" className="chip" tabIndex={-1} onClick={dismissStrip}>
              <X aria-hidden="true" /> Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
