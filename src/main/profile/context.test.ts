import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAX_CONTEXT_CHARS } from '@shared/ipc'
import { loadContext, saveContext, CONTEXT_FILE } from './context'

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'undertone-context-'))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe('context store', () => {
  it('is empty when nothing was saved', async () => {
    expect(await loadContext(dir)).toBe('')
  })

  it('round-trips the text and returns what was kept', async () => {
    expect(await saveContext(dir, 'Backend role at Acme.\nPanel of three.')).toBe('Backend role at Acme.\nPanel of three.')
    expect(await loadContext(dir)).toBe('Backend role at Acme.\nPanel of three.')
  })

  it('trims, normalises line endings and caps the length', async () => {
    expect(await saveContext(dir, '  one\r\ntwo  \n')).toBe('one\ntwo')
    const kept = await saveContext(dir, 'x'.repeat(MAX_CONTEXT_CHARS + 500))
    expect(kept).toHaveLength(MAX_CONTEXT_CHARS)
    expect(await loadContext(dir)).toHaveLength(MAX_CONTEXT_CHARS)
  })

  it('removes the file when saved empty', async () => {
    await saveContext(dir, 'something')
    expect(await saveContext(dir, '   ')).toBe('')
    expect(await readdir(dir)).not.toContain(CONTEXT_FILE)
    expect(await loadContext(dir)).toBe('')
  })

  it('treats a damaged file as no context', async () => {
    await writeFile(join(dir, CONTEXT_FILE), '{not json', 'utf8')
    expect(await loadContext(dir)).toBe('')
  })
})
