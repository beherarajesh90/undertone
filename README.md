# Undertone

An open-source interview and meeting copilot for Windows (macOS overlay works; system-audio capture is Windows-only for now). A small capture-proof pill floats at the top of your screen; press Start and it listens to both sides of the call, transcribes locally, and whispers what to say next a second after the interviewer stops talking. Bring your own model: your Claude Code login, an Anthropic key, any OpenAI-compatible server, or Ollama on your own machine.

<p align="center">
  <img src="docs/screenshots/control.png" alt="The control pill: Hide, Auto answers and Stop buttons" height="50">
</p>
<p align="center">
  <img src="docs/screenshots/chat.png" alt="The answer panel before a session starts" width="540">
</p>

## Why Undertone

Undertone is the open-source alternative to Cluely, ParakeetAI, Interview Coder and the other paid interview and meeting copilots. Same idea, a floating assistant that hears the call and tells you what to say, with four differences that matter:

| | Undertone | Typical paid copilots |
|---|---|---|
| Price | Free, MIT licence | Monthly subscription, "undetectability" often a paid tier |
| Account | None. No sign-up, no login, no telemetry | Account required |
| Transcription | On your machine (Whisper) | Audio uploaded to the vendor's servers |
| Model | Your choice: Claude Code login, Anthropic, OpenAI-compatible, Ollama offline | Vendor's model, vendor's prompt |
| Code | All of it, here, with tests | Closed |

If you have used Cluely, you will feel at home: the pill, the panel, the shortcuts and the auto-answer flow follow the same layout, rebuilt from scratch.

## What it does

- **Listens to both sides.** Your microphone and the system audio (the other party) are captured separately, so the transcript knows who said what.
- **Transcribes on your machine.** Silero voice detection plus Whisper through transformers.js (WebGPU when available, WASM otherwise). Nothing is uploaded to transcribe.
- **Answers on its own.** When the interviewer asks something and goes quiet, the answer starts streaming without you touching anything. If you start talking first, it starts right away. Turn it off with the Auto button.
- **Sounds like you.** Upload your resume or notes once; every answer draws on it. Answers are written as spoken, first-person sentences, two to four of them, with no bullet points or assistant tone.
- **Sees your screen when you want.** With Screen on, a screenshot (with the overlay hidden) goes along with each question, so it can answer about a slide or a coding problem.
- **Invisible to screen share, by default.** Undertone starts with the operating system's content-protection flag on, so meeting apps and recorders capture everything except Undertone. You can turn it off with one toggle.
- **Answer on top, transcript beside it.** The panel puts the answer in the main area and the live transcript in a column on the right. Long answers scroll inside the answer area.
- **Keeps your answers.** Every answer in a session is kept, so you can page back to an earlier one.
- **Follow-ups in one click.** Ask for the same answer *Shorter*, with *More detail*, with an *Example*, or *Regenerate* it.
- **Answers any line you choose.** Click *Answer this line* on a transcript line to answer it, even when automatic answers skipped it.
- **Context for a meeting.** Besides your resume, write notes for this meeting or mock interview (the role, the company, the topics) and every answer uses them.
- **Fresh sessions.** *New session* clears the transcript, the answers and the model's memory of the call, and starts listening again.
- **Send a screenshot on demand.** Attach a screenshot of your current screen to the next question only.
- **Code mode for coding rounds.** A coding question gets the approach in a sentence or two, the code in Java (or Python at one keypress) with a Copy button, its complexity, and a few lines to say while you type. Every other question still gets a spoken answer.
- **Your choice of model.** Claude Code CLI (no key, uses your Claude login, kept warm for one-to-two-second answers), Anthropic API, OpenAI-compatible servers (OpenRouter, Groq, LM Studio, vLLM) or Ollama. Switch from the Settings window; the key never leaves the main process.

## Install

Requirements: Node.js 22+. Windows 10 or 11 for system-audio capture.

```bash
git clone https://github.com/beherarajesh90/undertone.git
cd undertone
npm install
npm run dev
```

The first start downloads the Whisper model from Hugging Face (about 150 MB for `whisper-base`); it is cached afterwards. Everything else is bundled.

Pick a model in **Settings** (click the pill) or in a `.env` file copied from `.env.example`:

```
# Claude Code CLI, signed in on this machine (no key; haiku is fastest, sonnet answers best)
LLM_PROVIDER=claude-code
LLM_MODEL=sonnet

# Anthropic API
ANTHROPIC_API_KEY=sk-ant-...

# Any OpenAI-compatible server
LLM_PROVIDER=openai
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=...
LLM_MODEL=meta-llama/llama-3.3-70b-instruct:free

# Ollama on this machine
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2
```

Settings chosen in the window override `.env`. Screenshots are sent as image parts, so pick a vision-capable model if you keep Screen on; text-only models still work for the transcript.

To package a Windows build into `dist/win-unpacked` (electron-builder flips the Electron fuses so the shipped binary cannot run as Node, cannot be attached with `--inspect`, and only loads code from its asar):

```bash
npm run dist
```

The build is unsigned and has no installer or auto-update yet, so Windows SmartScreen will warn on first launch; signed releases are on the roadmap. If the Claude Code CLI is not on your PATH, set `CLAUDE_CODE_COMMAND` in your real environment to the full path of `claude.exe` (an npm `claude.cmd` shim will not work, because the CLI is started without a shell on purpose).

## Using it

For a step-by-step walkthrough (setup before a call, a full interview, coding rounds, platform support and troubleshooting), read the [user guide](docs/user-guide.md).

| Action | How |
|---|---|
| Start or stop listening | The round button on the pill, the **Start listening** button in the panel, or `Ctrl+Shift+\` |
| Show or hide the panel | **Ask** / **Hide** on the pill, or the chevron that appears at the panel's top-left |
| Automatic answers | The lightning button on the pill (accent colour = on) |
| Ask something yourself | Type in the panel and press Enter, or `Ctrl+Enter` anywhere for "What should I say next?" |
| Screenshots, invisibility, resume, quit | The **⋯** menu next to the send button |
| Open Settings | Click the pill body, or the tray menu |
| Move the pill | Drag it, or `Ctrl+Arrow keys`. Double-click to reset. |
| Scroll the answer | `Ctrl+Shift+Up/Down` |
| Clear the answer | `Ctrl+R` or the **⋯** menu |
| Hide from screen share (on by default) | `Ctrl+\`, the **⋯** menu, or Settings |
| Send a screenshot with the next question | The camera button beside the question box, or `Ctrl+Shift+S`. Press again to remove it. |
| Answer one transcript line | **Answer this line** on the line |
| Shorter, longer or different answer | The chips under the answer: **Shorter**, **More detail**, **Example**, **Regenerate** |
| Look at earlier answers | The arrows above the answer, or `Ctrl+Alt+Left` and `Ctrl+Alt+Right` |
| Delete a transcript line | **Delete line** on the line, or `Ctrl+Shift+R` for the latest line |
| Start a new session | **New session** in the **⋯** menu, or `Ctrl+Alt+N` (works even when idle) |
| Add meeting context | **Add meeting context** in the **⋯** menu, or Settings, Context |
| Change code mode (Auto, Always, Off) | **Code mode** in the **⋯** menu, Settings, General, or `Ctrl+Alt+C` |
| Switch code between Java and Python | **Code language** in the **⋯** menu, Settings, General, or `Ctrl+Alt+L` |
| Copy code from an answer | **Copy** on the code block |
| Quit | The **⋯** menu, or `Ctrl+Alt+Q` |

Settings has seven sections: General (automatic answers, screenshots, invisibility, focus, open at login, code mode and code language, accent colour), Model, Profile (resume preview), Context (notes for this meeting), Audio (microphone), Shortcuts (click to record, double-click to reset) and About.

### Code mode

Code mode is on in **Auto** from the start, so a coding round needs no setup.

- **How a problem reaches it.** Spoken ("implement a linked list"), described aloud, pasted in the meeting chat or a doc (read from the screenshot), or pasted into the question box (up to 8,000 characters). When the interviewer says "I've pasted a question in the chat" or "take a look at the problem", automatic answers treat it as a question and read it from your screen. If a problem appears with nothing said, press `Ctrl+Enter`.
- **What you get.** One or two sentences on the approach, the code in one block with a **Copy** button, the time and space complexity, and two or three lines to say while you type.
- **Modes.** *Auto* writes code only for coding questions and answers everything else as usual. *Always* treats every question as a coding task. *Off* gives spoken answers only. `Ctrl+Alt+C` cycles through them.
- **Language.** Java by default. `Ctrl+Alt+L` switches between Java and Python. If a code answer is on show, it is rewritten in the new language straight away.
- **Follow-ups.** Under a code answer the chips are **Optimize**, **Explain line by line**, **Edge cases & tests** and **Regenerate**.

The problem on screen is read only while **Screenshot with every question** is on (the default). Code mode does not turn it on for you.

### Screen share

Undertone is hidden from screen capture as soon as it starts. To check, share your screen in a test call and confirm the pill and panel do not appear. To show Undertone on purpose, turn off **Hidden from screen share**. The setting is not saved, so every launch starts hidden. A screenshot you send to the model is taken with the overlay out of the picture.

### The panel

The answer fills the main area. The transcript is on the right, with interviewer and **Me** lines. Each line has **Answer this line** and **Delete line** buttons. Above the answer are the arrows for earlier answers. Under it are the follow-up chips. *Shorter* turns an answer into one or two sentences, *More detail* into four to six, and *Example* adds one concrete example from your experience. *Regenerate* asks the same question again. Paging between answers does not call the model.

### Sessions and context

- **New session** (`Ctrl+Alt+N`) cancels any answer in progress, clears the transcript and the answer history, resets the model's memory of the call, drops a queued screenshot, and starts listening. Your resume and meeting context stay.
- **Meeting context** is free text, up to 8,000 characters. Write it in Settings, Context, or open it from the **⋯** menu, then save. Use it for the role, the company, the interviewer's name, the topics and anything the model should assume. It is saved on your machine and applies to every session until you change or clear it. It goes to the model that writes answers only. Saving an empty box removes it.
- **Screenshot on demand.** Press the camera button or `Ctrl+Shift+S` and the next question goes with a screenshot of your screen, even when **Screenshot with every question** is off. The button lights up while one is queued. It is used once.

### Shortcuts

| Shortcut | Action | Works when |
|---|---|---|
| `Ctrl+\` | Hide Undertone from screen share, or show it | Always |
| `Ctrl+Shift+\` | Start or stop listening | Always |
| `Ctrl+Alt+N` | New session | Always |
| `Ctrl+Enter` | Ask "What should I say next?" | Listening, panel open |
| `Ctrl+R` | Clear the answer | Listening, panel open |
| `Ctrl+Shift+R` | Delete the latest transcript line | Listening, panel open |
| `Ctrl+Shift+S` | Queue a screenshot | Listening, panel open |
| `Ctrl+Alt+Left` / `Right` | Previous or next answer | Listening, panel open |
| `Ctrl+Arrow keys` | Move the pill | Listening |
| `Ctrl+Shift+Up` / `Down` | Scroll the answer | Listening, panel open |
| `Ctrl+Alt+C` | Cycle code mode: Auto, Always, Off | Always |
| `Ctrl+Alt+L` | Switch code language: Java, Python | Always |
| `Ctrl+Alt+Q` | Quit | Always |

Every shortcut can be changed in Settings, Shortcuts. On macOS, `Ctrl` is `Cmd`.

### Desktop shortcuts

For a double-click launcher and a one-click way to force-quit, without opening a terminal:

```bash
npm run dist                                                      # builds dist\win-unpacked\Undertone.exe
powershell -ExecutionPolicy Bypass -File scripts\create-shortcuts.ps1
```

This adds two files to your Desktop:

- **`Undertone.lnk`** launches `Undertone.exe`. It carries a `Ctrl+Alt+U` hotkey, set by Windows on the shortcut itself, so it starts the app even when Undertone isn't running yet (unlike `Ctrl+Alt+Q`, which is the app's own shortcut and only works while it's already running).
- **`Exit Undertone.lnk`** force-closes `Undertone.exe` with no window flash. It runs `exit-undertone.vbs`, created alongside it; keep the two together.

Re-run the script after every `npm run dist` only if you move or rename the build output; the shortcuts point at a fixed path and don't need recreating otherwise.

Global shortcuts are first come, first served across the desktop. If another app owns one, the log reports it and that action stays available from the pill.

## How automatic answers work

1. The interviewer's finished lines are joined into one candidate question.
2. A free check skips empty text, acknowledgements such as "okay" and "thanks", repeats, and fragments of fewer than four words that do not look like a question.
3. A fast judge call reads the last eight turns and the candidate. It decides whether the line is a complete question for you. If it fails or takes more than 2.5 seconds, a simple rule on question words and a trailing question mark decides instead.
4. Undertone waits until the interviewer has been quiet for 1.2 seconds. If you start speaking alone first and the candidate looks like a question, it answers right away.
5. The answer streams into the panel. Only one answer runs at a time, and the same question is not answered twice in a row. A new session or a deleted line resets that memory.

When it skips a question, press **Answer this line** or `Ctrl+Enter`.

## Privacy

Audio capture, voice detection and transcription never leave your machine. When an answer is generated, the recent transcript, your resume (if uploaded) and, with Screen on, a screenshot are sent to the model you configured and nowhere else. Meeting context is part of that, and goes to the answer model only. The resume text and model settings live in the app's user-data folder; an API key saved in Settings is encrypted there with the operating system's key store (DPAPI on Windows, Keychain on macOS) and is never shown back to the interface. Base URLs must be https unless they point at this machine, so a key never travels in the clear. Nothing is fetched at runtime except the Whisper model on first use.

## Please use it fairly

Undertone is a tool for preparing, practising and staying composed. Many employers forbid live assistance in interviews; check the rules of whatever you are joining and be honest about what you use. The authors do not endorse deceiving an interviewer.

## How it works

```
mic (getUserMedia) ───┐
                      ├─ Silero VAD (per speaker) ─ utterance ─ Whisper (transformers.js, local)
system audio ─────────┘                                             │
(loopback via getDisplayMedia)                                      ▼
                                                        transcript in shared state
                                                                    │
auto trigger / Ctrl+Enter ─ screenshot (overlay hidden) ─ model provider (main process) ─ streamed answer
```

- `src/main` is the Electron main process: windows, global shortcuts, screenshot capture, the model providers, the answer service with the auto-answer scheduler, and the IPC handlers. Keys never leave this process.
- `src/renderer` is the React UI (pill, panel, settings) plus the audio pipeline.
- `src/shared` holds the state schema, the IPC contract, the provider interfaces and the brand constants.
- `docs/superpowers/specs` holds the UI design notes.

The UI follows the layout and interaction patterns of Cluely's overlay, rebuilt from scratch with our own styles, icons and assets.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `LLM_PROVIDER` | | `claude-code`, `anthropic`, `openai` or `ollama` |
| `LLM_MODEL` | | Model name for that provider |
| `LLM_BASE_URL` | OpenAI or Ollama default | `/v1` base of an OpenAI-compatible server |
| `LLM_API_KEY` | | Key for that server (Ollama needs none) |
| `ANTHROPIC_API_KEY` | | Selects the Anthropic API when `LLM_PROVIDER` is unset |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | Anthropic model |
| `CLAUDE_CODE_COMMAND` | `claude` | Path to the Claude Code CLI if it is not on PATH |
| `VITE_WHISPER_MODEL` | `onnx-community/whisper-base` | Any Whisper model published for transformers.js |

## Development

```bash
npm test              # unit and component tests
npm run test:coverage
npm run typecheck
npm run lint
```

Main-process logic is written as pure modules with Electron injected at the edges, so overlay, shortcut, capture, auto-answer and provider behaviour is covered by fast tests without launching Electron. The project was built test-first; each feature landed as a failing-test commit followed by the implementation.

## Contributing

Issues and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md): it covers setup, the code layout, the test-first workflow and what a good PR looks like. Issues labelled `good first issue` are a gentle way in. Please read the [code of conduct](CODE_OF_CONDUCT.md), and report anything security-related through [SECURITY.md](SECURITY.md) rather than a public issue.

## Licence

MIT. Fonts: Inter (SIL Open Font License) via `@fontsource-variable/inter`. Icons: Lucide (ISC).
