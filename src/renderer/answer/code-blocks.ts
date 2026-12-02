export type AnswerPart = { kind: 'text'; text: string } | { kind: 'code'; language: string; code: string; closed: boolean }

/** A line that opens or closes a fenced block: three backticks and an optional language tag. */
const FENCE = /^\s*```\s*([\w+#.-]*)\s*$/

/**
 * Splits an answer into prose and fenced code blocks. It runs on every streamed chunk, so a block
 * whose closing fence has not arrived yet comes back as an open code part rather than as prose.
 */
export function splitAnswer(text: string): AnswerPart[] {
  const parts: AnswerPart[] = []
  let prose: string[] = []
  let block: { language: string; lines: string[] } | null = null

  const flushProse = () => {
    const joined = prose.join('\n').replace(/^\n+|\n+$/g, '')
    if (joined.trim()) parts.push({ kind: 'text', text: joined })
    prose = []
  }

  for (const line of text.split('\n')) {
    const fence = FENCE.exec(line)
    if (block === null) {
      if (fence) {
        flushProse()
        block = { language: (fence[1] ?? '').toLowerCase(), lines: [] }
      } else prose.push(line)
    } else if (fence && !fence[1]) {
      parts.push({ kind: 'code', language: block.language, code: block.lines.join('\n'), closed: true })
      block = null
    } else block.lines.push(line)
  }

  if (block) parts.push({ kind: 'code', language: block.language, code: block.lines.join('\n'), closed: false })
  else flushProse()
  return parts
}

/** Whether the answer carries at least one code block, finished or still streaming. */
export const hasCode = (text: string): boolean => splitAnswer(text).some((part) => part.kind === 'code')
