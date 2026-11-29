import { describe, expect, it } from 'vitest'
import { MAX_QUESTION_CHARS } from '@shared/ipc'
import { FOLLOW_UP_LABELS, followUpQuestion, type FollowUpKind } from './followup'

const context = { askedAbout: 'Tell me about an outage.', answer: 'Last spring our queue stalled, so I rolled back.' }

describe('followUpQuestion', () => {
  it('carries the answer and what it was for, because a stateless model has not seen either', () => {
    for (const kind of ['shorter', 'detail', 'example'] as FollowUpKind[]) {
      const text = followUpQuestion(kind, context)
      expect(text).toContain('Last spring our queue stalled, so I rolled back.')
      expect(text).toContain('Tell me about an outage.')
    }
  })

  it('asks for something different for each kind', () => {
    expect(followUpQuestion('shorter', context)).toMatch(/shorter|one or two/i)
    expect(followUpQuestion('detail', context)).toMatch(/more detail/i)
    expect(followUpQuestion('example', context)).toMatch(/example/i)
    expect(new Set(['shorter', 'detail', 'example'].map((kind) => followUpQuestion(kind as FollowUpKind, context))).size).toBe(3)
  })

  it('asks for spoken words in the first person, like every other answer', () => {
    expect(followUpQuestion('shorter', context)).toMatch(/spoken|say it/i)
  })

  it('leaves out the "for" part when the answer has no known question', () => {
    const text = followUpQuestion('shorter', { askedAbout: '', answer: 'Because growth.' })
    expect(text).toContain('Because growth.')
    expect(text).not.toContain('""')
    expect(text).not.toMatch(/to ""/)
  })

  it('never exceeds what the main process accepts, however long the answer', () => {
    const text = followUpQuestion('detail', { askedAbout: 'q'.repeat(900), answer: 'a'.repeat(10_000) })
    expect(text.length).toBeLessThanOrEqual(MAX_QUESTION_CHARS)
    expect(text).toMatch(/more detail/i)
  })

  it('has a short button label for each kind', () => {
    expect(FOLLOW_UP_LABELS).toEqual({ shorter: 'Shorter', detail: 'More detail', example: 'Example' })
  })
})
