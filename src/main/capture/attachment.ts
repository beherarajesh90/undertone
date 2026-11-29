import type { Screenshot } from '@shared/providers'

export interface ScreenshotAttachmentDeps {
  capture(): Promise<Screenshot>
  /** Called whenever a screenshot becomes queued or stops being queued. */
  onChange(queued: boolean): void
  log: { warn(message: string): void }
}

export interface ScreenshotAttachment {
  /** Queues a fresh screenshot, or drops the queued one. Ignored while a capture is running. */
  toggle(): Promise<void>
  /** Hands over the queued screenshot, once. */
  take(): Screenshot | null
  /** Drops the queued screenshot, if any. */
  clear(): void
}

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** A screenshot the user chose to send with their next question, taken when they asked for it. */
export function createScreenshotAttachment(deps: ScreenshotAttachmentDeps): ScreenshotAttachment {
  let queued: Screenshot | null = null
  let capturing = false

  return {
    async toggle() {
      if (capturing) return
      if (queued) {
        queued = null
        deps.onChange(false)
        return
      }
      capturing = true
      try {
        queued = await deps.capture()
        deps.onChange(true)
      } catch (error) {
        deps.log.warn(`Screenshot failed, nothing queued: ${describe(error)}`)
      } finally {
        capturing = false
      }
    },

    take() {
      const taken = queued
      if (!taken) return null
      queued = null
      deps.onChange(false)
      return taken
    },

    clear() {
      if (!queued) return
      queued = null
      deps.onChange(false)
    },
  }
}
