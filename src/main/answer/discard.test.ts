import { describe, expect, it, vi } from 'vitest'
import type { TranscriptEntry } from '@shared/state'
import { createDiscard } from './discard'

const entry = (id: string, role: 'me' | 'them', status: 'done' | 'transcribing' = 'done'): TranscriptEntry => ({
  id,
  role,
  createdAt: '2026-10-19T10:00:00.000Z',
  relativeMs: 0,
  status,
  text: id,
})

function setup(initial: TranscriptEntry[]) {
  let transcript = initial
  const deps = {
    getTranscript: () => transcript,
    setTranscript: vi.fn((next: TranscriptEntry[]) => {
      transcript = next
    }),
    cancelAutoAnswer: vi.fn(),
    clearAnswer: vi.fn(),
  }
  return { discard: createDiscard(deps), deps, ids: () => transcript.map((e) => e.id) }
}

describe('createDiscard', () => {
  it('drops the newest line when no id is given, whoever said it', () => {
    const { discard, ids } = setup([entry('a', 'them'), entry('b', 'me')])
    discard()
    expect(ids()).toEqual(['a'])
  })

  it('drops a line that is still being transcribed', () => {
    const { discard, ids } = setup([entry('a', 'them'), entry('b', 'them', 'transcribing')])
    discard()
    expect(ids()).toEqual(['a'])
  })

  it('drops the line with the given id and keeps the rest in order', () => {
    const { discard, ids } = setup([entry('a', 'them'), entry('b', 'me'), entry('c', 'them')])
    discard('b')
    expect(ids()).toEqual(['a', 'c'])
  })

  it('cancels a pending auto-answer and clears the answer when an interviewer line goes', () => {
    const { discard, deps } = setup([entry('a', 'them')])
    discard()
    expect(deps.cancelAutoAnswer).toHaveBeenCalledOnce()
    expect(deps.clearAnswer).toHaveBeenCalledOnce()
  })

  it('leaves the answer and the auto-answer alone when one of my own lines goes', () => {
    const { discard, deps } = setup([entry('a', 'them'), entry('b', 'me')])
    discard()
    expect(deps.cancelAutoAnswer).not.toHaveBeenCalled()
    expect(deps.clearAnswer).not.toHaveBeenCalled()
  })

  it('does nothing for an unknown id or an empty transcript', () => {
    const empty = setup([])
    empty.discard()
    const unknown = setup([entry('a', 'them')])
    unknown.discard('zzz')
    expect(empty.deps.setTranscript).not.toHaveBeenCalled()
    expect(unknown.deps.setTranscript).not.toHaveBeenCalled()
    expect(unknown.deps.cancelAutoAnswer).not.toHaveBeenCalled()
  })
})
