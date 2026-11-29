import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUp, Camera, ChevronDown, CircleAlert, Ellipsis, MessageCircleMore, RotateCw, X } from 'lucide-react'
import type { TranscriptEntry } from '@shared/state'
import { formatRelative } from '@shared/time'
import type { ModelProgress, ModelStatus } from '../stt/whisper-provider'

const MB = 1_000_000

/** "Downloading speech model… 38% (75 of 200 MB)" while bytes are still arriving; the plain line otherwise (cached, or being compiled). */
export function modelLoadingLine(progress: ModelProgress | null): string {
  if (!progress || progress.loaded >= progress.total) return 'Loading speech model…'
  return `Downloading speech model… ${progress.percent}% (${Math.round(progress.loaded / MB)} of ${Math.round(progress.total / MB)} MB)`
}
import { Menu, type MenuItem } from './Menu'

export type AnswerStatus = 'idle' | 'streaming' | 'done' | 'error'

export interface ChatPanelProps {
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
  profileName?: string | null
  profileError?: string | null
  autoAnswer?: boolean
  isInvisible?: boolean
  screenUse?: 'off' | 'required'
  /** A screenshot is queued to go with the next question. */
  screenshotQueued?: boolean
  /** The user has written meeting context. */
  contextSet?: boolean
  onAsk(question: string): void
  onClear(): void
  /** Throws one transcript line away, such as a mishearing. */
  onDiscardLine?(id: string): void
  onRetry?(): void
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
          {status !== 'idle' ? (
            <div className="answer" aria-live="polite">
              {props.askedAbout && <span className="asked">{props.askedAbout}</span>}
              {screenshotAttached && <span className="caption">Screenshot attached</span>}
              {status === 'streaming' && !answer ? (
                <p className="thinking">
                  <span className="dot" aria-hidden="true" />
                  <span className="sr-only">Thinking…</span>
                </p>
              ) : (
                answer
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
          />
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
              return entry.role === 'them' ? (
                <div key={entry.id} className="line them">
                  <span className="time">
                    Interviewer · <span>{formatRelative(entry.relativeMs)}</span>
                  </span>
                  {entry.status === 'transcribing' ? <em>transcribing…</em> : entry.text}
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
