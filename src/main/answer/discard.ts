import type { TranscriptEntry } from '@shared/state'
import { removeEntry } from '@shared/transcript'

export interface DiscardDeps {
  getTranscript(): readonly TranscriptEntry[]
  setTranscript(next: TranscriptEntry[]): void
  /** Tell the auto-answer scheduler an interviewer line is gone, so nothing keeps waiting on it. */
  forgetInterviewerLine(text: string): void
  /** Empty the answer panel. */
  clearAnswer(): void
}

/**
 * Throws away one transcript line, such as a mishearing, so it never reaches a prompt. Without an id
 * it is the newest line. An interviewer line is also forgotten by the auto-answer scheduler, and when
 * it was the newest interviewer line the answer on screen, which is about it, is cleared. An older
 * interviewer line leaves that answer alone; one of my own lines touches neither.
 */
export function createDiscard(deps: DiscardDeps): (id?: string) => void {
  return (id) => {
    const transcript = deps.getTranscript()
    const target = id === undefined ? transcript[transcript.length - 1] : transcript.find((entry) => entry.id === id)
    if (!target) return
    const newestInterviewer = transcript.filter((entry) => entry.role === 'them').pop()
    deps.setTranscript(removeEntry(transcript, target.id))
    if (target.role !== 'them') return
    deps.forgetInterviewerLine(target.text)
    if (newestInterviewer?.id === target.id) deps.clearAnswer()
  }
}
