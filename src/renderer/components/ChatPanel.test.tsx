// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { TranscriptEntry } from '@shared/state'
import { ChatPanel, type ChatPanelHandle, type ChatPanelProps } from './ChatPanel'

const entry = (patch: Partial<TranscriptEntry>): TranscriptEntry => ({
  id: 'e',
  role: 'them',
  createdAt: '2026-10-19T10:00:00.000Z',
  relativeMs: 0,
  status: 'done',
  text: '',
  ...patch,
})

function setup(overrides: Partial<ChatPanelProps> = {}) {
  const props: ChatPanelProps = {
    transcript: [],
    answer: '',
    status: 'idle',
    error: null,
    isListening: false,
    onAsk: vi.fn(),
    onClear: vi.fn(),
    ...overrides,
  }
  const view = render(<ChatPanel {...props} />)
  return { props, ...view }
}

const openMenu = () => {
  fireEvent.click(screen.getByRole('button', { name: /more/i }))
  return screen.getByRole('menu')
}

describe('ChatPanel two-column layout', () => {
  const lines = [
    entry({ id: '1', role: 'them', relativeMs: 12_000, text: 'Why this role?' }),
    entry({ id: '2', role: 'me', relativeMs: 25_000, text: 'Because growth.' }),
  ]

  it('keeps the answer in its own region and the transcript lines in another', () => {
    setup({ transcript: lines, status: 'done', answer: 'I am drawn to the team.' })
    const answer = screen.getByRole('region', { name: 'Answer' })
    const transcript = screen.getByRole('region', { name: 'Transcript' })
    expect(within(answer).getByText('I am drawn to the team.')).toBeTruthy()
    expect(within(answer).queryByText('Why this role?')).toBeNull()
    expect(within(transcript).getByText('Why this role?')).toBeTruthy()
    expect(within(transcript).getByText('Because growth.').closest('.me')).toBeTruthy()
    expect(within(transcript).queryByText('I am drawn to the team.')).toBeNull()
  })

  it('puts the answer region before the transcript region, so it reads first and sits left of it', () => {
    setup({ transcript: lines, status: 'done', answer: 'x' })
    const answer = screen.getByRole('region', { name: 'Answer' })
    const transcript = screen.getByRole('region', { name: 'Transcript' })
    expect(answer.compareDocumentPosition(transcript) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('keeps the question box under the answer, not under the transcript', () => {
    setup({ transcript: lines })
    const box = screen.getByRole('textbox')
    expect(screen.getByRole('region', { name: 'Transcript' }).contains(box)).toBe(false)
  })

  it('names the question an answer belongs to', () => {
    setup({ transcript: lines, status: 'streaming', answer: 'Because…', askedAbout: 'Why this role?' })
    expect(within(screen.getByRole('region', { name: 'Answer' })).getByText('Why this role?')).toBeTruthy()
  })

  it('shows no question caption before anything was asked', () => {
    setup({ transcript: lines, askedAbout: 'Why this role?' })
    expect(within(screen.getByRole('region', { name: 'Answer' })).queryByText('Why this role?')).toBeNull()
  })

  it('shows placeholders in both regions when nothing has happened', () => {
    setup({ onToggleListening: vi.fn() })
    expect(within(screen.getByRole('region', { name: 'Answer' })).getByRole('button', { name: /start listening/i })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Transcript' })).getByText(/conversation appears here/i)).toBeTruthy()
  })

  it('keeps a delete button on every transcript line inside the transcript region', () => {
    setup({ transcript: lines, onDiscardLine: vi.fn() })
    expect(within(screen.getByRole('region', { name: 'Transcript' })).getAllByRole('button', { name: /delete line/i })).toHaveLength(2)
  })
})

describe('ChatPanel follow-ups on an answer', () => {
  const answerRegion = () => screen.getByRole('region', { name: 'Answer' })
  const older = [{ id: 'h1', askedAbout: 'Why this role?', text: 'Because growth.' }]

  it('has no follow-up buttons without a handler', () => {
    setup({ status: 'done', answer: 'An answer.', askedAbout: 'Q?' })
    expect(screen.queryByRole('button', { name: /shorter/i })).toBeNull()
  })

  it('offers shorter, more detail and an example, handing over the answer and its question', () => {
    const onFollowUp = vi.fn()
    setup({ status: 'done', answer: 'An answer.', askedAbout: 'Q?', onFollowUp })
    fireEvent.click(within(answerRegion()).getByRole('button', { name: 'Shorter' }))
    fireEvent.click(within(answerRegion()).getByRole('button', { name: 'More detail' }))
    fireEvent.click(within(answerRegion()).getByRole('button', { name: 'Example' }))
    expect(onFollowUp.mock.calls).toEqual([
      ['shorter', { askedAbout: 'Q?', answer: 'An answer.' }],
      ['detail', { askedAbout: 'Q?', answer: 'An answer.' }],
      ['example', { askedAbout: 'Q?', answer: 'An answer.' }],
    ])
  })

  it('hides the buttons while the answer is still streaming or empty', () => {
    setup({ status: 'streaming', answer: 'Half an', askedAbout: 'Q?', onFollowUp: vi.fn(), onRegenerate: vi.fn() })
    expect(screen.queryByRole('button', { name: 'Shorter' })).toBeNull()
    expect(screen.queryByRole('button', { name: /regenerate/i })).toBeNull()
  })

  it('regenerates the current answer', () => {
    const onRegenerate = vi.fn()
    setup({ status: 'done', answer: 'An answer.', askedAbout: 'Q?', onFollowUp: vi.fn(), onRegenerate })
    fireEvent.click(within(answerRegion()).getByRole('button', { name: /regenerate/i }))
    expect(onRegenerate).toHaveBeenCalledTimes(1)
  })

  it('works on an older answer too, but never offers to regenerate it', () => {
    const onFollowUp = vi.fn()
    setup({ status: 'done', answer: 'Newest.', askedAbout: 'Q2?', history: older, onFollowUp, onRegenerate: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: /previous answer/i }))
    expect(screen.queryByRole('button', { name: /regenerate/i })).toBeNull()
    fireEvent.click(within(answerRegion()).getByRole('button', { name: 'Shorter' }))
    expect(onFollowUp).toHaveBeenCalledWith('shorter', { askedAbout: 'Why this role?', answer: 'Because growth.' })
  })
})

describe('ChatPanel answer this line', () => {
  const lines = [
    entry({ id: '1', role: 'them', relativeMs: 12_000, text: 'Why this role?' }),
    entry({ id: '2', role: 'me', relativeMs: 20_000, text: 'Because growth.' }),
    entry({ id: '3', role: 'them', relativeMs: 30_000, status: 'transcribing' }),
  ]
  const transcriptRegion = () => screen.getByRole('region', { name: 'Transcript' })

  it('has no button without a handler', () => {
    setup({ transcript: lines })
    expect(screen.queryByRole('button', { name: /answer this line/i })).toBeNull()
  })

  it('answers an interviewer line with its text', () => {
    const onAnswerLine = vi.fn()
    setup({ transcript: lines, onAnswerLine })
    fireEvent.click(within(transcriptRegion()).getByRole('button', { name: /answer this line/i }))
    expect(onAnswerLine).toHaveBeenCalledWith('Why this role?')
  })

  it('offers it only on finished interviewer lines, not on mine or on one still being transcribed', () => {
    setup({ transcript: lines, onAnswerLine: vi.fn() })
    expect(within(transcriptRegion()).getAllByRole('button', { name: /answer this line/i })).toHaveLength(1)
  })
})

describe('ChatPanel stepping from the keyboard', () => {
  const history = [
    { id: 'h1', askedAbout: 'First?', text: 'Answer one.' },
    { id: 'h2', askedAbout: 'Second?', text: 'Answer two.' },
  ]

  it('steps back and forward through the answers, and stops at each end', () => {
    const ref = createRef<ChatPanelHandle>()
    render(<ChatPanel ref={ref} transcript={[]} answer="Answer three." status="done" error={null} isListening={false} onAsk={vi.fn()} onClear={vi.fn()} askedAbout="Third?" history={history} />)
    const region = () => screen.getByRole('region', { name: 'Answer' })
    expect(within(region()).getByText('3 of 3')).toBeTruthy()
    act(() => ref.current?.stepAnswer(-1))
    expect(within(region()).getByText('Answer two.')).toBeTruthy()
    act(() => ref.current?.stepAnswer(-1))
    act(() => ref.current?.stepAnswer(-1))
    expect(within(region()).getByText('Answer one.')).toBeTruthy()
    expect(within(region()).getByText('1 of 3')).toBeTruthy()
    act(() => ref.current?.stepAnswer(1))
    act(() => ref.current?.stepAnswer(1))
    act(() => ref.current?.stepAnswer(1))
    expect(within(region()).getByText('Answer three.')).toBeTruthy()
  })

  it('does nothing when there is only one answer', () => {
    const ref = createRef<ChatPanelHandle>()
    render(<ChatPanel ref={ref} transcript={[]} answer="Only." status="done" error={null} isListening={false} onAsk={vi.fn()} onClear={vi.fn()} />)
    expect(() => act(() => ref.current?.stepAnswer(-1))).not.toThrow()
    expect(screen.getByText('Only.')).toBeTruthy()
  })
})

describe('ChatPanel answer history', () => {
  const history = [
    { id: 'h1', askedAbout: 'Why this role?', text: 'Because growth.' },
    { id: 'h2', askedAbout: 'Tell me about an outage.', text: 'Last spring our queue stalled.' },
  ]
  const answerRegion = () => screen.getByRole('region', { name: 'Answer' })

  it('shows no arrows when there is only one answer', () => {
    setup({ status: 'done', answer: 'Only one.', askedAbout: 'Q?' })
    expect(screen.queryByRole('button', { name: /previous answer/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /next answer/i })).toBeNull()
  })

  it('shows the newest answer first, with its position among all of them', () => {
    setup({ status: 'done', answer: 'Newest answer.', askedAbout: 'What is your biggest weakness?', history })
    expect(within(answerRegion()).getByText('Newest answer.')).toBeTruthy()
    expect(within(answerRegion()).getByText('3 of 3')).toBeTruthy()
    expect(screen.getByRole('button', { name: /next answer/i }).hasAttribute('disabled')).toBe(true)
  })

  it('steps back to older answers with their questions, then forward again', () => {
    setup({ status: 'done', answer: 'Newest answer.', askedAbout: 'What is your biggest weakness?', history })
    fireEvent.click(screen.getByRole('button', { name: /previous answer/i }))
    expect(within(answerRegion()).getByText('Last spring our queue stalled.')).toBeTruthy()
    expect(within(answerRegion()).getByText('Tell me about an outage.')).toBeTruthy()
    expect(within(answerRegion()).getByText('2 of 3')).toBeTruthy()
    expect(within(answerRegion()).queryByText('Newest answer.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /previous answer/i }))
    expect(within(answerRegion()).getByText('Because growth.')).toBeTruthy()
    expect(screen.getByRole('button', { name: /previous answer/i }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /next answer/i }))
    fireEvent.click(screen.getByRole('button', { name: /next answer/i }))
    expect(within(answerRegion()).getByText('Newest answer.')).toBeTruthy()
  })

  it('shows the screenshot caption only on the current answer', () => {
    setup({ status: 'done', answer: 'Newest answer.', screenshotAttached: true, askedAbout: 'Q?', history })
    expect(screen.getByText(/screenshot attached/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /previous answer/i }))
    expect(screen.queryByText(/screenshot attached/i)).toBeNull()
  })

  it('jumps to the newest answer when a new one starts', () => {
    const base: ChatPanelProps = { transcript: [], answer: 'Newest answer.', status: 'done', error: null, isListening: false, onAsk: vi.fn(), onClear: vi.fn(), askedAbout: 'Q3', history }
    const { rerender } = render(<ChatPanel {...base} />)
    fireEvent.click(screen.getByRole('button', { name: /previous answer/i }))
    expect(within(answerRegion()).getByText('Last spring our queue stalled.')).toBeTruthy()
    const next = [...history, { id: 'h3', askedAbout: 'Q3', text: 'Newest answer.' }]
    rerender(<ChatPanel {...base} status="streaming" answer="" askedAbout="Q4" history={next} />)
    expect(within(answerRegion()).getByText('4 of 4')).toBeTruthy()
    expect(within(answerRegion()).getByText('Q4')).toBeTruthy()
  })

  it('shows older answers even after the current one was cleared', () => {
    setup({ status: 'idle', answer: '', history })
    expect(within(answerRegion()).getByText('Last spring our queue stalled.')).toBeTruthy()
    expect(within(answerRegion()).getByText('2 of 2')).toBeTruthy()
  })
})

describe('ChatPanel meeting context', () => {
  it('offers to add context when none is set, and opens settings on click', () => {
    const onEditContext = vi.fn()
    setup({ onEditContext, contextSet: false })
    const menu = openMenu()
    fireEvent.click(within(menu).getByRole('menuitem', { name: /add meeting context/i }))
    expect(onEditContext).toHaveBeenCalledTimes(1)
  })

  it('offers to edit it once set', () => {
    setup({ onEditContext: vi.fn(), contextSet: true })
    const menu = openMenu()
    expect(within(menu).getByRole('menuitem', { name: /edit meeting context/i })).toBeTruthy()
  })

  it('has no context item without a handler', () => {
    setup()
    const menu = openMenu()
    expect(within(menu).queryByRole('menuitem', { name: /meeting context/i })).toBeNull()
  })
})

describe('ChatPanel new session', () => {
  it('offers New session in the menu and calls the handler', () => {
    const onNewSession = vi.fn()
    setup({ onNewSession })
    const menu = openMenu()
    fireEvent.click(within(menu).getByRole('menuitem', { name: /new session/i }))
    expect(onNewSession).toHaveBeenCalledTimes(1)
  })

  it('has no New session item without a handler', () => {
    setup()
    const menu = openMenu()
    expect(within(menu).queryByRole('menuitem', { name: /new session/i })).toBeNull()
  })
})

describe('ChatPanel screenshot button', () => {
  it('is absent unless a handler is given', () => {
    setup()
    expect(screen.queryByRole('button', { name: /screenshot/i })).toBeNull()
  })

  it('offers to attach a screenshot and calls the handler on click', () => {
    const onToggleScreenshot = vi.fn()
    setup({ onToggleScreenshot })
    const button = screen.getByRole('button', { name: 'Attach screenshot' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(onToggleScreenshot).toHaveBeenCalledTimes(1)
  })

  it('shows a queued screenshot as pressed and offers to remove it', () => {
    setup({ onToggleScreenshot: vi.fn(), screenshotQueued: true })
    const button = screen.getByRole('button', { name: 'Remove screenshot' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('ChatPanel', () => {
  it('renders interviewer lines as plain text and my lines as bubbles, with times and a transcribing placeholder', () => {
    setup({
      transcript: [
        entry({ id: '1', role: 'them', relativeMs: 12_000, text: 'Why this role?' }),
        entry({ id: '2', role: 'me', relativeMs: 20_000, status: 'transcribing' }),
        entry({ id: '3', role: 'me', relativeMs: 25_000, text: 'Because growth.' }),
      ],
    })
    expect(screen.getByText('Why this role?')).toBeTruthy()
    expect(screen.getByText(/interviewer/i)).toBeTruthy()
    expect(screen.getByText('00:12')).toBeTruthy()
    expect(screen.getByText(/transcribing/i)).toBeTruthy()
    expect(screen.getByText('Because growth.').closest('.me')).toBeTruthy()
  })

  it('shows the empty state with a start button when nothing has been said and we are not listening', () => {
    const { props } = setup({ onToggleListening: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: /start listening/i }))
    expect(props.onToggleListening).toHaveBeenCalledTimes(1)
  })

  it('shows a listening hint instead of the start button while listening with nothing said yet', () => {
    setup({ isListening: true, onToggleListening: vi.fn() })
    expect(screen.queryByRole('button', { name: /start listening/i })).toBeNull()
    expect(screen.getByText(/listening/i)).toBeTruthy()
  })

  it('submits the question on Enter and clears the composer', () => {
    const { props } = setup()
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    fireEvent.change(box, { target: { value: 'What should I say?' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(props.onAsk).toHaveBeenCalledWith('What should I say?')
    expect(box.value).toBe('')
  })

  it('does not submit on Shift+Enter', () => {
    const { props } = setup()
    const box = screen.getByRole('textbox')
    fireEvent.change(box, { target: { value: 'x' } })
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(props.onAsk).not.toHaveBeenCalled()
  })

  it('sends the draft, or the default question when empty, from the send button', () => {
    const { props } = setup()
    fireEvent.click(screen.getByRole('button', { name: /send/i }))
    expect(props.onAsk).toHaveBeenCalledWith('')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } })
    fireEvent.click(screen.getByRole('button', { name: /send/i }))
    expect(props.onAsk).toHaveBeenLastCalledWith('hi')
  })

  it('shows a thinking indicator while streaming with no text yet', () => {
    setup({ status: 'streaming', answer: '' })
    expect(screen.getByText(/thinking/i)).toBeTruthy()
  })

  it('renders the streamed answer with a screenshot caption when one was sent', () => {
    setup({ status: 'streaming', answer: 'Say hello.', screenshotAttached: true })
    expect(screen.getByText('Say hello.')).toBeTruthy()
    expect(screen.getByText(/screenshot attached/i)).toBeTruthy()
  })

  it('shows errors in a strip with retry and dismiss', () => {
    const { props } = setup({ status: 'error', error: 'Claude request failed: 401', lastQuestion: 'why', onRetry: vi.fn() })
    const strip = screen.getByRole('alert')
    expect(strip.textContent).toContain('401')
    fireEvent.click(within(strip).getByRole('button', { name: /retry/i }))
    expect(props.onRetry).toHaveBeenCalledTimes(1)
    fireEvent.click(within(strip).getByRole('button', { name: /dismiss/i }))
    expect(props.onClear).toHaveBeenCalledTimes(1)
  })

  it('shows that the speech model is loading', () => {
    setup({ modelStatus: 'loading' })
    expect(screen.getByText(/loading speech model/i)).toBeTruthy()
  })

  it('shows how much of the speech model has downloaded while it loads', () => {
    setup({ modelStatus: 'loading', modelProgress: { loaded: 75_000_000, total: 200_000_000, percent: 38 } })
    expect(screen.getByText(/downloading speech model.*38%.*75 of 200 MB/i)).toBeTruthy()
    expect(screen.queryByText(/^loading speech model/i)).toBeNull()
  })

  it('goes back to the plain loading line once the download is complete but the model is still being prepared', () => {
    setup({ modelStatus: 'loading', modelProgress: { loaded: 200, total: 200, percent: 100 } })
    expect(screen.getByText(/loading speech model/i)).toBeTruthy()
  })

  it('hides the panel from the chevron button', () => {
    const { props } = setup({ onHide: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: /hide panel/i }))
    expect(props.onHide).toHaveBeenCalledTimes(1)
  })

  it('keeps the toggles and clear in the more menu', () => {
    const { props } = setup({
      status: 'done',
      answer: 'x',
      autoAnswer: true,
      isInvisible: false,
      screenUse: 'required',
      onToggleAutoAnswer: vi.fn(),
      onToggleInvisible: vi.fn(),
      onToggleScreenUse: vi.fn(),
      onQuit: vi.fn(),
    })
    const menu = openMenu()
    const auto = within(menu).getByRole('menuitemcheckbox', { name: /automatic answers/i })
    expect(auto.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(auto)
    expect(props.onToggleAutoAnswer).toHaveBeenCalledTimes(1)
    fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /hidden from screen share/i }))
    expect(props.onToggleInvisible).toHaveBeenCalledTimes(1)
    fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /screenshot/i }))
    expect(props.onToggleScreenUse).toHaveBeenCalledTimes(1)
    fireEvent.click(within(menu).getByRole('menuitem', { name: /clear/i }))
    expect(props.onClear).toHaveBeenCalledTimes(1)
    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: /quit/i }))
    expect(props.onQuit).toHaveBeenCalledTimes(1)
  })

  it('offers a resume upload in the menu, then shows the uploaded name with replace and remove', () => {
    const onPickProfile = vi.fn()
    const onClearProfile = vi.fn()
    const base: ChatPanelProps = {
      transcript: [],
      answer: '',
      status: 'idle',
      error: null,
      isListening: false,
      onAsk: vi.fn(),
      onClear: vi.fn(),
      onPickProfile,
      onClearProfile,
    }
    const { rerender } = render(<ChatPanel {...base} />)
    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: /upload resume/i }))
    expect(onPickProfile).toHaveBeenCalledTimes(1)
    rerender(<ChatPanel {...base} profileName="cv.pdf" profileError="Use a .txt, .md or .pdf file" />)
    const menu = openMenu()
    expect(within(menu).getByRole('menuitem', { name: /replace resume/i }).getAttribute('title')).toContain('cv.pdf')
    fireEvent.click(within(menu).getByRole('menuitem', { name: /remove resume/i }))
    expect(onClearProfile).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert').textContent).toContain('.pdf file')
  })

  it('offers a delete button on every transcript line that discards that line', () => {
    const onDiscardLine = vi.fn()
    setup({
      onDiscardLine,
      transcript: [
        entry({ id: '1', role: 'them', text: 'Why this role?' }),
        entry({ id: '2', role: 'me', text: 'Because growth.' }),
      ],
    })
    const buttons = screen.getAllByRole('button', { name: /delete line/i })
    expect(buttons).toHaveLength(2)
    fireEvent.click(buttons[1]!)
    expect(onDiscardLine).toHaveBeenCalledWith('2')
    fireEvent.click(buttons[0]!)
    expect(onDiscardLine).toHaveBeenCalledWith('1')
  })

  it('shows no delete buttons when discarding is not wired', () => {
    setup({ transcript: [entry({ id: '1', text: 'Hi there' })] })
    expect(screen.queryByRole('button', { name: /delete line/i })).toBeNull()
  })
})

describe('ChatPanel code answers', () => {
  const fence = '```'
  const code = 'class Solution {\n    int[] twoSum() { return null; }\n}'
  const codeAnswer = `Use a hash map.\n${fence}java\n${code}\n${fence}\nO(n) time, O(n) space.`

  it('shows code in a block with its language and a copy button that hands over only the code', () => {
    const onCopyCode = vi.fn()
    setup({ answer: codeAnswer, status: 'done', onCopyCode })
    const block = document.querySelector('.code-block') as HTMLElement | null
    expect(block).not.toBeNull()
    expect(block?.querySelector('pre code')?.textContent).toBe(code)
    expect(within(block!).getByText('java')).toBeTruthy()
    fireEvent.click(within(block!).getByRole('button', { name: /copy code/i }))
    expect(onCopyCode).toHaveBeenCalledWith(code)
    expect(within(block!).getByText('Copied')).toBeTruthy()
    expect(screen.getByText(/Use a hash map\./)).toBeTruthy()
  })

  it('offers no copy button when copying is not wired', () => {
    setup({ answer: codeAnswer, status: 'done' })
    expect(screen.queryByRole('button', { name: /copy code/i })).toBeNull()
  })

  it('offers code follow-ups on a code answer and spoken ones otherwise', () => {
    const onFollowUp = vi.fn()
    const { rerender, props } = setup({ answer: codeAnswer, status: 'done', askedAbout: 'Two sum', onFollowUp })
    const region = () => screen.getByRole('region', { name: 'Answer' })
    expect(within(region()).queryByRole('button', { name: 'Shorter' })).toBeNull()
    fireEvent.click(within(region()).getByRole('button', { name: 'Optimize' }))
    fireEvent.click(within(region()).getByRole('button', { name: 'Explain line by line' }))
    fireEvent.click(within(region()).getByRole('button', { name: 'Edge cases & tests' }))
    expect(onFollowUp.mock.calls.map((call) => call[0])).toEqual(['optimize', 'explain', 'tests'])
    rerender(<ChatPanel {...props} answer="A spoken answer." />)
    expect(within(region()).getByRole('button', { name: 'Shorter' })).toBeTruthy()
    expect(within(region()).queryByRole('button', { name: 'Optimize' })).toBeNull()
  })

  it('shows code mode and language in the menu and changes them from there', () => {
    const onCycleCodeMode = vi.fn()
    const onToggleCodeLanguage = vi.fn()
    setup({ codeMode: 'auto', codeLanguage: 'java', onCycleCodeMode, onToggleCodeLanguage })
    const menu = openMenu()
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Code mode: Auto' }))
    expect(onCycleCodeMode).toHaveBeenCalledTimes(1)
    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: 'Code language: Java' }))
    expect(onToggleCodeLanguage).toHaveBeenCalledTimes(1)
  })

  it('keeps a spoken answer as plain text with no code block', () => {
    setup({ answer: 'I led the migration.', status: 'done' })
    expect(document.querySelector('.code-block')).toBeNull()
    expect(screen.getByText('I led the migration.')).toBeTruthy()
  })

  it('counts characters once a pasted question gets long', () => {
    setup()
    const box = screen.getByRole('textbox', { name: /question/i })
    fireEvent.change(box, { target: { value: 'x'.repeat(100) } })
    expect(screen.queryByText(/8,000/)).toBeNull()
    fireEvent.change(box, { target: { value: 'x'.repeat(6001) } })
    expect(screen.getByText('6,001 / 8,000')).toBeTruthy()
  })
})
