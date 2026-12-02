import { IPC, type AskRequest, type EventMap } from '@shared/ipc'
import type { AnswerProvider, Screenshot } from '@shared/providers'
import type { AppState } from '@shared/state'
import { codeInstruction } from '../llm/prompt'

export type EventSender = <C extends keyof EventMap>(channel: C, payload: EventMap[C]) => void

export interface AnswerServiceDeps {
  provider?: AnswerProvider | null
  /** Preferred over `provider` when the model can be switched at runtime. */
  getProvider?(): AnswerProvider | null
  getState(): AppState
  capture(): Promise<Screenshot>
  /** A screenshot the user queued for their next question; handed over once. Wins over `capture`. */
  takeQueuedScreenshot?(): Screenshot | null
  /** The user's resume or notes, when uploaded. */
  getProfile?(): string | null
  /** What the user wrote about this meeting, or null. */
  getContext?(): string | null
  log: { warn(message: string): void }
}

export interface AnswerService {
  /** Streams an answer to `send`. A new ask aborts the one in flight. */
  ask(request: AskRequest, send: EventSender): Promise<void>
  cancel(requestId: string): void
  inFlightId(): string | null
}

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error))

export function createAnswerService(deps: AnswerServiceDeps): AnswerService {
  let inFlight: { requestId: string; controller: AbortController } | null = null

  return {
    async ask({ requestId, question }, send) {
      const provider = deps.getProvider ? deps.getProvider() : (deps.provider ?? null)
      if (!provider) {
        send(IPC.answerError, {
          requestId,
          message: 'No model is configured. Pick one in Settings (click the pill), or set ANTHROPIC_API_KEY or LLM_PROVIDER and LLM_MODEL in .env and restart.',
        })
        return
      }
      // One answer at a time: a new question aborts the previous stream and its token spend.
      inFlight?.controller.abort()
      const controller = new AbortController()
      inFlight = { requestId, controller }
      const isCurrent = () => inFlight?.requestId === requestId && !controller.signal.aborted

      let screenshot: Screenshot | undefined = deps.takeQueuedScreenshot?.() ?? undefined
      if (!screenshot && deps.getState().screenUse === 'required') {
        try {
          screenshot = await deps.capture()
        } catch (error) {
          deps.log.warn(`Screenshot failed, answering without it: ${describe(error)}`)
        }
      }
      try {
        if (!isCurrent()) return
        send(IPC.answerStarted, { requestId, screenshotAttached: screenshot !== undefined })
        // Read the transcript after the capture so the prompt reflects what was said while it ran.
        const state = deps.getState()
        const modeInstruction = codeInstruction(state.codeMode, state.codeLanguage)
        const request = {
          question,
          transcript: state.transcript,
          screenshot,
          profile: deps.getProfile?.() ?? null,
          context: deps.getContext?.() ?? null,
          ...(modeInstruction ? { modeInstruction } : {}),
        }
        for await (const chunk of provider.stream(request, controller.signal)) {
          if (!isCurrent()) break
          send(IPC.answerChunk, { requestId, text: chunk })
        }
        if (isCurrent()) send(IPC.answerDone, { requestId })
      } catch (error) {
        if (isCurrent()) send(IPC.answerError, { requestId, message: describe(error) })
      } finally {
        if (inFlight?.requestId === requestId) inFlight = null
      }
    },

    cancel(requestId) {
      if (inFlight?.requestId === requestId) inFlight.controller.abort()
    },

    inFlightId: () => inFlight?.requestId ?? null,
  }
}
