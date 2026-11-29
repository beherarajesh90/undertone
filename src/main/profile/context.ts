import { readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { MAX_CONTEXT_CHARS } from '@shared/ipc'

export const CONTEXT_FILE = 'context.json'

const ContextFileSchema = z.object({ text: z.string().max(MAX_CONTEXT_CHARS) })

const clean = (text: string): string => text.replace(/\r\n/g, '\n').trim().slice(0, MAX_CONTEXT_CHARS).trim()

/** The meeting context the user wrote, or an empty string when there is none or the file is damaged. */
export async function loadContext(dir: string): Promise<string> {
  try {
    return clean(ContextFileSchema.parse(JSON.parse(await readFile(join(dir, CONTEXT_FILE), 'utf8'))).text)
  } catch {
    return ''
  }
}

/** Saves the context and returns what was kept. Empty text removes the file. */
export async function saveContext(dir: string, text: string): Promise<string> {
  const kept = clean(text)
  const path = join(dir, CONTEXT_FILE)
  if (kept) await writeFile(path, JSON.stringify({ text: kept }), 'utf8')
  else await unlink(path).catch(() => undefined)
  return kept
}
