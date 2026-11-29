import type { TranscriptEntry } from '@shared/state'
import { removeEntry } from '@shared/transcript'

export interface DiscardDeps {
  getTranscript(): readonly TranscriptEntry[]
  setTranscript(next: TranscriptEntry[]): void
  /** Forget the question the auto-answer scheduler was waiting on. */
  cancelAutoAnswer(): void
  /** Empty the answer panel. */
  clearAnswer(): void
}

/**
 * Throws away one transcript line, such as a mishearing, so it never reaches a prompt. Without an id
 * it is the newest line. An interviewer line also ends a pending auto-answer and the answer built
 * on it; one of my own lines touches neither.
 */
export function createDiscard(deps: DiscardDeps): (id?: string) => void {
  return (id) => {
    const transcript = deps.getTranscript()
    const target = id === undefined ? transcript[transcript.length - 1] : transcript.find((entry) => entry.id === id)
    if (!target) return
    deps.setTranscript(removeEntry(transcript, target.id))
    if (target.role !== 'them') return
    deps.cancelAutoAnswer()
    deps.clearAnswer()
  }
}
