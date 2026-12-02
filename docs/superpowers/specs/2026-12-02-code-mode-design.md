# Code mode

Date: 2026-12-02. Status: design, awaiting approval.

## Intent

In a coding round, Undertone should hand the user working code with a short, simple explanation, instead of the two-to-four spoken sentences it gives today. It must be smooth and quick, with no manual effort in the common case.

Coding problems reach the user in several ways, often mixed in one round:

- spoken short tasks ("implement a linked list");
- a problem the interviewer describes aloud;
- a problem statement pasted in the meeting chat or a shared doc, often announced with "I've put a question in the chat, take a look";
- a problem the user pastes or types into Undertone's question box.

## Goals

- A coding question gets: one or two plain sentences on the approach, the code, one line of time and space complexity, and two or three short lines the user can say while typing.
- Java by default. One shortcut switches between Java and Python.
- Works without a toggle: a coding question gets code, any other question gets the normal spoken answer.
- Problems shown on screen are read automatically.
- Code is easy to read and copy in the panel.
- Fast: no extra model call and no process restart per answer.

## Non-goals

- Watching the screen for changes so a silently pasted problem triggers an answer. Too costly in compute and tokens. The user presses `Ctrl+Enter` for that case.
- Languages other than Java and Python.
- Running, testing or linting the generated code.
- A separate model for code (approach 2 below). Can be added later on top of this design.
- Syntax highlighting with a new dependency.

## Anti-goals

- Code appearing for small talk or behavioural questions ("tell me about yourself"). Code mode in Auto must leave non-coding answers exactly as they are today.
- Slower first words. The approach line streams first so the user can start talking.
- Restarting the Claude Code process when the mode or language changes.

## Approaches considered

1. **Prompt-only mode (chosen).** Each question carries a short per-question instruction when code mode applies; the model decides whether the question is a coding task. The panel renders fenced code blocks. Fastest and smallest, and works with the long-lived Claude Code process because the instruction travels in the user turn, not the system prompt. Trade-off: the model's judgement decides what counts as a coding task.
2. **Separate model for code.** Route code answers to a second, stronger model. Better code without slowing talk, but adds a model setting, Settings UI and a mid-session switch. Deferred.
3. **Spoken first, then code.** Two calls per question: a quick sentence, then the code. Roughly doubles cost and complicates answer history and follow-ups. Approach 1's approach-first answer shape gives most of the benefit.

The user asked for the smoothest, quickest, lowest-effort option and accepted approach 1 with the automatic behaviours below.

## Design

### State

Two new fields in `AppState` (`src/shared/state.ts`), both patchable by the renderer (`RendererPatchSchema`), neither persisted across launches (same as the other overlay toggles):

- `codeMode: 'auto' | 'always' | 'off'`, default `'auto'`.
  - `auto`: code for coding questions, spoken answers otherwise.
  - `always`: every answer is treated as a coding task (for a pure coding round where the model misjudges).
  - `off`: today's behaviour, byte for byte.
- `codeLanguage: 'java' | 'python'`, default `'java'`.

### Shortcuts

Added to `ShortcutsSchema`, the syncer's `KEYS` list and `shortcutsToRegister`:

- `cycleCodeMode`, default `CommandOrControl+Alt+C`: Auto, Always, Off, Auto. Registered when `loaded` (works before listening starts).
- `toggleCodeLanguage`, default `CommandOrControl+Alt+L`: Java and Python. Registered when `loaded`.

Both editable in Settings, Shortcuts. `Ctrl+Shift+C` is avoided because Chrome uses it for DevTools.

### Prompt

- A new function in `src/main/llm/prompt.ts` builds the code instruction from `codeMode` and `codeLanguage`. In `auto`: "If the question or the problem on screen is a coding task (write, implement, fix or optimise code, or solve an algorithm or data-structure problem), reply in this shape: ... Otherwise ignore this and answer as usual." In `always`: the same shape without the "otherwise". The shape:
  1. one or two plain sentences on the approach;
  2. one fenced code block tagged `java` or `python`, complete and compilable, with a class/method signature that fits the problem as stated on screen when one is shown;
  3. one line: time and space complexity;
  4. two or three short first-person lines to say while typing.
- The instruction explicitly overrides the base prompt's "no markdown" rule for the code block only.
- The instruction says that a format given in the question itself wins over it, so follow-up asks ("Explain line by line", "Rewrite in Python") are not forced into the four-part shape. No new field on the ask payload. (Designer's call.)
- It is placed in the **user turn**, after the question, for every provider. `buildMessages` (API and OpenAI-compatible) and the Claude Code protocol's user-message renderer (`claude-code-protocol.ts`) both append it. The existing `AnswerRequest.modeInstruction` field, currently appended to the system prompt and set by nobody, is repurposed for this and moved to the user turn.
- The answer service reads `codeMode` and `codeLanguage` from state and sets `modeInstruction` on the request. `off` sets nothing.

### Screenshots

No change. `screenUse` already defaults to `'required'`, so every ask carries a screenshot unless the user turned screenshots off, and that is how a problem in a doc or chat is read without manual effort. Code mode does not override an explicit Off: the user may have chosen it for privacy, or because their model cannot read images. With screenshots off, problems still arrive through the transcript and the question box. (Designer's call, after review.)

### Answer length

`maxTokens` for the Claude API and OpenAI-compatible providers is 1024 today, too small for a full solution. When `modeInstruction` is set, raise it to 4096 for that request. Claude Code has no cap to change.

### Claude Code conversation memory

The Claude Code process keeps one conversation across asks, so earlier code instructions and code answers stay in its history. To stop them leaking into later spoken answers: in `auto` the instruction says the decision is made per question; and when the mode is `off` but a code instruction was sent earlier in the same process, the next user turn carries one line, "Code mode is off now: answer as spoken words with no code", sent once. A new session (`reset()`) clears it as today. No restart on a mode change. (Designer's call, after review.)

### Auto-answer trigger

Teach the judge (`src/main/answer/judge.ts`, `RULES`) that an announcement of a shared problem is an ask: "I've pasted a question in the chat", "take a look at the problem in the doc", "here's your coding question". Add one rule line and a judge test. The heuristic fallback (`OPENER` and friends) gains "take a look" and "have a look". This applies in every mode; it is harmless when code mode is off.

### Typed questions

`MAX_QUESTION_CHARS` rises from 2000 to 8000 (matching `MAX_CONTEXT_CHARS`) in `src/shared/ipc.ts`, so a full pasted problem fits. The prompt's own cap in `prompt.ts` (also 2000) rises with it. The composer shows a character count once the draft passes 6000. The follow-up builder already sizes itself from `MAX_QUESTION_CHARS`.

### Panel

- The answer text is split on fenced code blocks while streaming. Prose renders as today. A code block renders in a monospace box with its language label and a **Copy** button; indentation and blank lines are kept. An unclosed fence during streaming renders as an open code box that fills as chunks arrive.
- Copy writes the code only (no fences) to the clipboard.
- The answer head shows a small badge with the active language when the answer contains code.
- No markdown renderer and no highlighting library: a small split on triple backticks is enough.

### Follow-up chips

When the shown answer contains a code block, the chips become **Optimize**, **Explain line by line**, **Edge cases & tests** and **Regenerate**. Otherwise they stay **Shorter**, **More detail**, **Example**, **Regenerate**. The new kinds go in `src/renderer/answer/followup.ts` with their instructions.

### Language switch

When `toggleCodeLanguage` fires and the current answer contains code, the renderer sends a follow-up built by `followUpQuestion`: the previous answer plus "Rewrite this solution in Python (or Java), same shape". It does not re-ask the original question, because that question is often empty (auto-answers) and the problem may no longer be on screen. The result lands in answer history like any other follow-up. If no code answer is shown, only the state changes. (Designer's call, after review.)

The code follow-up chips work the same way: they carry the previous answer, which now fits because `MAX_QUESTION_CHARS` is 8000.

### Menu and Settings

- The panel's **⋯** menu gains "Code mode: Auto / Always / Off" (cycles on click) and "Code language: Java / Python" (toggles).
- Settings, General gains the same two controls, and Settings, Shortcuts lists the two new shortcuts.
- The tray menu is unchanged.

### README

Add Code mode to "What it does", the "Using it" table and the Shortcuts table.

## Constraints

- Project conventions apply: test first with RED and GREEN commits, zod on every IPC payload, renderer cannot patch main-owned state, pure main-process modules with injected dependencies, no new runtime dependency.
- The Claude Code provider's system prompt is a command-line argument fixed at spawn: nothing in this design may change it per mode.
- `src/shared/ipc-channels.ts` stays dependency-free.

## Left to the builder

- Exact wording of the code instruction and the new follow-up instructions, within the shape above.
- How the fence splitter handles odd model output (a missing language tag, two code blocks).
- Badge and code-box styling, using existing tokens in `styles.css`.
- Whether the clipboard write goes through `navigator.clipboard` or a small main-process IPC, whichever works in the sandboxed overlay while it does not hold focus.
- Test layout and file names.
