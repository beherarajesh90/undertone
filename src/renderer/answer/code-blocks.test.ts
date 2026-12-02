import { describe, expect, it } from 'vitest'
import { hasCode, splitAnswer } from './code-blocks'

const fence = '```'

describe('splitAnswer', () => {
  it('keeps a spoken answer as one text part', () => {
    expect(splitAnswer('I led the payments migration.')).toEqual([{ kind: 'text', text: 'I led the payments migration.' }])
  })

  it('splits prose, a tagged code block and more prose', () => {
    const text = `Use a hash map.\n${fence}java\nclass A {\n    int x;\n}\n${fence}\nO(n) time.`
    expect(splitAnswer(text)).toEqual([
      { kind: 'text', text: 'Use a hash map.' },
      { kind: 'code', language: 'java', code: 'class A {\n    int x;\n}', closed: true },
      { kind: 'text', text: 'O(n) time.' },
    ])
  })

  it('shows a block that is still streaming as an open code part', () => {
    expect(splitAnswer(`Plan.\n${fence}python\ndef f():\n    return`)).toEqual([
      { kind: 'text', text: 'Plan.' },
      { kind: 'code', language: 'python', code: 'def f():\n    return', closed: false },
    ])
  })

  it('accepts a block without a language tag', () => {
    expect(splitAnswer(`${fence}\nx = 1\n${fence}`)).toEqual([{ kind: 'code', language: '', code: 'x = 1', closed: true }])
  })

  it('renders two blocks as two code parts', () => {
    const parts = splitAnswer(`${fence}java\na\n${fence}\nthen\n${fence}java\nb\n${fence}`)
    expect(parts.filter((part) => part.kind === 'code')).toHaveLength(2)
  })

  it('keeps blank lines and indentation inside code', () => {
    const [part] = splitAnswer(`${fence}python\nif x:\n\n        y()\n${fence}`)
    expect(part).toEqual({ kind: 'code', language: 'python', code: 'if x:\n\n        y()', closed: true })
  })

  it('returns nothing for an empty answer', () => {
    expect(splitAnswer('')).toEqual([])
  })
})

describe('hasCode', () => {
  it('is true only when the answer has a code block', () => {
    expect(hasCode(`Plan.\n${fence}java\nclass A {}`)).toBe(true)
    expect(hasCode('No code here, just `inline` ticks.')).toBe(false)
  })
})
