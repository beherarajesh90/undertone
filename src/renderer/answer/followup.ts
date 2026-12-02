import { MAX_QUESTION_CHARS } from '@shared/ipc'
import type { CodeLanguage } from '@shared/state'

export type SpokenFollowUp = 'shorter' | 'detail' | 'example'
export type CodeFollowUp = 'optimize' | 'explain' | 'tests'
export type FollowUpKind = SpokenFollowUp | CodeFollowUp | 'rewrite'

export const FOLLOW_UP_LABELS: Record<FollowUpKind, string> = {
  shorter: 'Shorter',
  detail: 'More detail',
  example: 'Example',
  optimize: 'Optimize',
  explain: 'Explain line by line',
  tests: 'Edge cases & tests',
  rewrite: 'Rewrite',
}

/** The chips offered under an answer, by what the answer is. */
export const SPOKEN_FOLLOW_UPS: readonly SpokenFollowUp[] = ['shorter', 'detail', 'example']
export const CODE_FOLLOW_UPS: readonly CodeFollowUp[] = ['optimize', 'explain', 'tests']

const LANGUAGE_NAMES: Record<CodeLanguage, string> = { java: 'Java', python: 'Python' }
const CODE_SHAPE = 'Keep the same shape: one or two sentences on the approach, the code in one fenced block, the complexity, and two or three lines I can say while typing.'

const instruction = (kind: FollowUpKind, language: CodeLanguage): string => {
  switch (kind) {
    case 'shorter':
      return 'Say it again in one or two short sentences, as spoken words in the first person.'
    case 'detail':
      return 'Say it again with more detail, as spoken words in the first person, in four to six sentences.'
    case 'example':
      return 'Say it again with one concrete example from my experience, as spoken words in the first person.'
    case 'optimize':
      return `Make this solution faster or use less memory if you can. ${CODE_SHAPE} If it is already optimal, say so in one sentence and keep the code.`
    case 'explain':
      return 'Explain this code line by line, in short plain sentences I can say out loud. No new code.'
    case 'tests':
      return 'List the edge cases this solution must handle and a few test inputs with their expected outputs, briefly. If any case breaks the code, give the fixed code in one fenced block.'
    case 'rewrite':
      return `Rewrite this solution in ${LANGUAGE_NAMES[language]}. ${CODE_SHAPE}`
  }
}

/** Long enough to recognise the question, short enough to leave the room for the answer. */
const MAX_ABOUT_CHARS = 300

/**
 * The question that asks for a variation of an answer. It carries the answer and what it was for:
 * the Claude API and OpenAI-compatible providers keep no memory of their earlier answers, so
 * "make it shorter" alone would mean nothing to them.
 */
export function followUpQuestion(kind: FollowUpKind, { askedAbout, answer }: { askedAbout: string; answer: string }, language: CodeLanguage = 'java'): string {
  const about = askedAbout.trim().slice(0, MAX_ABOUT_CHARS)
  const head = `Here is the answer you gave${about ? ` to "${about}"` : ''}:\n"`
  const tail = `"\n\n${instruction(kind, language)}`
  const room = Math.max(0, MAX_QUESTION_CHARS - head.length - tail.length)
  const text = answer.trim()
  const kept = text.length > room ? `${text.slice(0, Math.max(0, room - 1))}…` : text
  return `${head}${kept}${tail}`
}
