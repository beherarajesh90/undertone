import { describe, expect, it, vi } from 'vitest'
import { createSessionReset } from './reset'

function setup() {
  const calls: string[] = []
  const step = (name: string) => vi.fn(() => void calls.push(name))
  const deps = {
    cancelAnswer: step('cancelAnswer'),
    forgetModelContext: step('forgetModelContext'),
    forgetAskedQuestions: step('forgetAskedQuestions'),
    dropQueuedScreenshot: step('dropQueuedScreenshot'),
    clearAnswer: step('clearAnswer'),
    warm: step('warm'),
  }
  return { reset: createSessionReset(deps), deps, calls }
}

describe('createSessionReset', () => {
  it('forgets everything a session leaves behind', () => {
    const { reset, deps } = setup()
    reset()
    for (const fn of Object.values(deps)) expect(fn).toHaveBeenCalledTimes(1)
  })

  it('stops the answer in flight before the model forgets, and warms the fresh model last', () => {
    const { reset, calls } = setup()
    reset()
    expect(calls.indexOf('cancelAnswer')).toBeLessThan(calls.indexOf('forgetModelContext'))
    expect(calls.at(-1)).toBe('warm')
  })

  it('keeps going when one step throws, so a stuck model cannot keep the old context', () => {
    const { reset, deps } = setup()
    deps.forgetModelContext.mockImplementation(() => {
      throw new Error('process already gone')
    })
    expect(() => reset()).not.toThrow()
    expect(deps.forgetAskedQuestions).toHaveBeenCalled()
    expect(deps.warm).toHaveBeenCalled()
  })
})
