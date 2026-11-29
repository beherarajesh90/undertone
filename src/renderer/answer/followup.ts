import { MAX_QUESTION_CHARS } from '@shared/ipc'

export type FollowUpKind = 'shorter' | 'detail' | 'example'

export const FOLLOW_UP_LABELS: Record<FollowUpKind, string> = { shorter: 'Shorter', detail: 'More detail', example: 'Example' }

const INSTRUCTIONS: Record<FollowUpKind, string> = {
  shorter: 'Say it again in one or two short sentences, as spoken words in the first person.',
  detail: 'Say it again with more detail, as spoken words in the first person, in four to six sentences.',
  example: 'Say it again with one concrete example from my experience, as spoken words in the first person.',
}

/** Long enough to recognise the question, short enough to leave the room for the answer. */
const MAX_ABOUT_CHARS = 300

/**
 * The question that asks for a variation of an answer. It carries the answer and what it was for:
 * the Claude API and OpenAI-compatible providers keep no memory of their earlier answers, so
 * "make it shorter" alone would mean nothing to them.
 */
export function followUpQuestion(kind: FollowUpKind, { askedAbout, answer }: { askedAbout: string; answer: string }): string {
  const about = askedAbout.trim().slice(0, MAX_ABOUT_CHARS)
  const head = `Here is the answer you gave${about ? ` to "${about}"` : ''}:\n"`
  const tail = `"\n\n${INSTRUCTIONS[kind]}`
  const room = Math.max(0, MAX_QUESTION_CHARS - head.length - tail.length)
  const text = answer.trim()
  const kept = text.length > room ? `${text.slice(0, Math.max(0, room - 1))}…` : text
  return `${head}${kept}${tail}`
}
