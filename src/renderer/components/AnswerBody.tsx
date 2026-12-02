import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { splitAnswer } from '../answer/code-blocks'

const COPIED_MS = 1500

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), COPIED_MS)
      })
      .catch(() => undefined)
  }
  return (
    <figure className="code-block">
      <figcaption>
        <span className="language">{language || 'code'}</span>
        <button type="button" aria-label="Copy code" title="Copy code" tabIndex={-1} onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </figcaption>
      <pre>
        <code>{code}</code>
      </pre>
    </figure>
  )
}

/** The answer's text, with fenced code shown as copyable blocks. A spoken answer renders as plain text, as before. */
export function AnswerBody({ text }: { text: string }) {
  const parts = splitAnswer(text)
  if (!parts.some((part) => part.kind === 'code')) return <>{text}</>
  return (
    <>
      {parts.map((part, index) =>
        part.kind === 'code' ? <CodeBlock key={index} language={part.language} code={part.code} /> : <p key={index} className="prose">{part.text}</p>,
      )}
    </>
  )
}
