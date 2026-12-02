import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { splitAnswer } from '../answer/code-blocks'

const COPIED_MS = 1500

function CodeBlock({ language, code, onCopy }: { language: string; code: string; onCopy?(code: string): void }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    onCopy?.(code)
    setCopied(true)
    setTimeout(() => setCopied(false), COPIED_MS)
  }
  return (
    <figure className="code-block">
      <figcaption>
        <span className="language">{language || 'code'}</span>
        {onCopy && (
          <button type="button" aria-label="Copy code" title="Copy code" tabIndex={-1} onClick={copy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </figcaption>
      <pre>
        <code>{code}</code>
      </pre>
    </figure>
  )
}

/**
 * The answer's text, with fenced code shown as blocks. A spoken answer renders as plain text, as before.
 * Copying goes through `onCopy` (the main process clipboard): the overlay's own clipboard access is refused.
 */
export function AnswerBody({ text, onCopyCode }: { text: string; onCopyCode?(code: string): void }) {
  const parts = splitAnswer(text)
  if (!parts.some((part) => part.kind === 'code')) return <>{text}</>
  return (
    <>
      {parts.map((part, index) =>
        part.kind === 'code' ? (
          <CodeBlock key={index} language={part.language} code={part.code} onCopy={onCopyCode} />
        ) : (
          <p key={index} className="prose">
            {part.text}
          </p>
        ),
      )}
    </>
  )
}
