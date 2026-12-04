# Undertone user guide

This guide walks through Undertone from first launch to a full interview, including coding rounds. For install steps and the short feature list, see the [README](../README.md).

Contents:

1. [First launch](#1-first-launch)
2. [The pill and the panel](#2-the-pill-and-the-panel)
3. [Before the call](#3-before-the-call)
4. [During the call](#4-during-the-call)
5. [Coding rounds](#5-coding-rounds)
6. [Screen share and focus](#6-screen-share-and-focus)
7. [Settings reference](#7-settings-reference)
8. [Shortcuts](#8-shortcuts)
9. [Platform support](#9-platform-support)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. First launch

1. Run `npm run dev` (or start the packaged app from `dist/win-unpacked`).
2. A small pill appears at the top of the screen. It is already hidden from screen share.
3. Click the pill body to open **Settings**, go to **Model**, pick a provider and press **Save**:
   - **Claude Code**: no key. Uses the Claude Code CLI you are signed in to. `haiku` is fastest, `sonnet` answers best.
   - **Anthropic**: paste an API key.
   - **OpenAI-compatible**: base URL, key and model name (OpenRouter, Groq, LM Studio, vLLM).
   - **Ollama**: a model you have pulled on this machine. No key.
4. Optional: under **Quick decisions**, tick *Use a separate, faster model for quick decisions*. This model only decides whether the interviewer just asked you something. A small model makes automatic answers start sooner.
5. The first time you press Start, Undertone downloads the Whisper speech model (about 150 MB). The panel shows "Loading speech model…" until it is ready. Later launches use the cached copy.

## 2. The pill and the panel

**The pill** is the small bar at the top of the screen.

| Part | What it does |
|---|---|
| Round button | Start or stop listening |
| Lightning button | Automatic answers on (accent colour) or off |
| **Ask** / **Hide** | Show or hide the panel |
| Pill body | Click to open Settings. Drag to move. Double-click to put it back in the default place. |

**The panel** opens under the pill.

- The **answer** fills the main area. Long answers scroll inside it.
- The **transcript** is the column on the right. Interviewer lines and your own (**Me**) lines are kept apart. Each line has **Answer this line** and **Delete line**.
- **Arrows** above the answer page through earlier answers in this session. Paging does not call the model again.
- **Chips** under the answer ask for a variation (see [Follow-ups](#follow-ups)).
- The **question box** at the bottom takes typed or pasted questions. Press Enter to send.
- The **camera button** beside it attaches a screenshot to the next question.
- The **⋯ menu** holds the rest: Automatic answers, Screenshot with every question, Hidden from screen share, Code mode, Code language, Upload / Replace / Remove resume, Add meeting context, New session, Clear answer, Quit.

The tray icon has a smaller menu: Start/Stop listening, Show/Hide panel, Enable/Disable invisibility, Settings, Quit.

## 3. Before the call

Do these once per interview. Each takes under a minute.

1. **Upload your resume.** Settings, Profile, *Upload resume* (.txt, .md or .pdf), or **Upload resume…** in the ⋯ menu. Every answer draws on it. It is kept on this machine and sent only to your model.
2. **Add meeting context.** Settings, Context, or **Add meeting context** in the ⋯ menu. Write the role, the company, the interviewer's name, the topics, and anything the model should assume. Up to 8,000 characters. Press Save. Saving an empty box removes it.
3. **Pick your microphone.** Settings, Audio.
4. **Check invisibility.** Start a test call in your meeting app, share your screen, and confirm the pill and panel do not appear. See [Screen share and focus](#6-screen-share-and-focus).
5. **Check code mode** if a coding round is likely. It starts in **Auto** with **Java**. See [Coding rounds](#5-coding-rounds).

## 4. During the call

### Start listening

Press the round button on the pill, **Start listening** in the panel, or `Ctrl+Shift+\`. Undertone captures your microphone and the system audio (the other side of the call) separately and transcribes both on your machine.

### Automatic answers

With the lightning button on, you do nothing. When the interviewer asks a question and goes quiet for about 1.2 seconds, the answer starts streaming. If you start talking first, it starts right away.

Undertone skips small talk ("okay", "thanks"), repeats and short fragments. A fast model call checks whether the line is really a question for you.

When it skips something you wanted answered:

- Click **Answer this line** on that transcript line, or
- Press `Ctrl+Enter` for "What should I say next?" about the interviewer's latest words.

### Ask something yourself

Type or paste in the question box and press Enter. This works with listening on or off.

### Follow-ups

The chips under a spoken answer:

| Chip | Result |
|---|---|
| **Shorter** | One or two sentences |
| **More detail** | Four to six sentences |
| **Example** | Adds one concrete example from your experience |
| **Regenerate** | Asks the same question again |

Code answers get different chips. See [Coding rounds](#5-coding-rounds).

### Screenshots

- **Screenshot with every question** (⋯ menu or Settings, General, on by default) sends a picture of your screen with each question, so the model can read a slide or a problem statement. Undertone hides itself from that picture.
- **On demand:** press the camera button or `Ctrl+Shift+S`. Only the next question carries a screenshot. Press again to remove it. The button lights up while one is queued.

Screenshots need a vision-capable model. A text-only model still answers from the transcript.

### Clean up

- **Delete line** on a transcript line, or `Ctrl+Shift+R` for the latest line. Use it for a misheard line before it confuses the next answer.
- **Clear answer**: `Ctrl+R` or the ⋯ menu.
- **New session**: `Ctrl+Alt+N` or the ⋯ menu. Cancels any answer in progress, clears the transcript and the answers, resets the model's memory of the call, and starts listening again. Your resume and meeting context stay.

Undertone does not save transcripts or answers to disk. When you quit or start a new session, they are gone.

## 5. Coding rounds

Code mode is on in **Auto** from the start, so a coding round needs no setup.

### How a problem reaches Undertone

| The interviewer… | What you do |
|---|---|
| Says it: "implement a linked list", "reverse a string" | Nothing. Automatic answers pick it up. |
| Describes a problem at length | Nothing, or `Ctrl+Enter` when they finish. |
| Pastes it in the meeting chat or a shared doc and says "take a look" or "I've pasted a question" | Nothing. That phrase counts as a question, and the problem is read from the screenshot. Keep the problem visible on screen. |
| Pastes it with nothing said | Press `Ctrl+Enter` with the problem visible on screen. |
| Sends it some other way | Paste it into the question box (up to 8,000 characters) and press Enter. |

Reading a problem from the screen needs **Screenshot with every question** on (the default) and a vision-capable model. Code mode does not turn screenshots on for you.

### What a code answer looks like

1. One or two sentences on the approach.
2. The code, in one block, with the language in its header and a **Copy** button.
3. The time and space complexity.
4. Two or three lines to say out loud while you type.

**Copy** puts the code on your clipboard without taking focus from your editor, so you can paste it straight in.

### Modes

| Mode | Behaviour |
|---|---|
| **Auto** (default) | Code for coding questions only. Every other question gets the usual spoken answer. |
| **Always** | Every question is treated as a coding task. Use it for a pure coding round. |
| **Off** | Spoken answers only, never code. |

Change it with `Ctrl+Alt+C` (cycles Auto, Always, Off), **Code mode** in the ⋯ menu, or Settings, General.

### Language

Java is the default. Switch to Python and back with `Ctrl+Alt+L`, **Code language** in the ⋯ menu, or Settings, General.

If the newest answer has code in it, switching the language rewrites that answer in the new language straight away. It shows as "In Python: …" or "In Java: …". If you have paged back to an older answer, only the setting changes.

### Code follow-ups

| Chip | Result |
|---|---|
| **Optimize** | A faster or leaner version in the same shape. If the code is already optimal, it says so. |
| **Explain line by line** | A plain walk through the code, with no new code |
| **Edge cases & tests** | The edge cases to handle and a few test inputs with expected outputs. If a case breaks the code, the fixed code follows. |
| **Regenerate** | Asks the same question again |

## 6. Screen share and focus

### Hidden from screen share

Undertone starts hidden from screen capture on every launch. Meeting apps and recorders see everything except the pill and the panel. Toggle it with `Ctrl+\`, the ⋯ menu, the tray menu, or Settings, General. The setting is not saved: every launch starts hidden.

Always test it before an interview. Share your screen in a test call and look at what the other side sees.

### Keep keyboard focus in my current app

Settings, General. When on, clicking the overlay while it is hidden never takes keyboard focus from your editor or meeting app. Your cursor stays where you were typing. The question box cannot take typed input in this mode, so turn it off if you want to type questions.

## 7. Settings reference

Open Settings by clicking the pill body or from the tray menu.

| Section | What it holds |
|---|---|
| **General** | Automatic answers. Send a screenshot with each question. Hidden from screen share. Keep keyboard focus in my current app. Open when I log in. Code mode. Code language. Accent colour. |
| **Model** | Provider, model, base URL and API key. *Quick decisions*: an optional separate, faster model for deciding whether to answer. |
| **Profile** | Upload, replace or remove your resume, with a preview of the text. |
| **Context** | Meeting context: free text sent with every question. |
| **Audio** | Microphone. |
| **Shortcuts** | Click a shortcut to record a new one. Double-click to reset it. |
| **About** | Version and a link to the GitHub repository. |

An API key saved here is encrypted with the operating system's key store and never shown back in the window. Settings override `.env`.

## 8. Shortcuts

| Shortcut | Action | Works when |
|---|---|---|
| `Ctrl+\` | Hide from screen share, or show | Always |
| `Ctrl+Shift+\` | Start or stop listening | Always |
| `Ctrl+Alt+N` | New session | Always |
| `Ctrl+Alt+C` | Cycle code mode: Auto, Always, Off | Always |
| `Ctrl+Alt+L` | Switch code language: Java, Python | Always |
| `Ctrl+Alt+Q` | Quit the app | Always |
| `Ctrl+Enter` | Ask "What should I say next?" | Listening, panel open |
| `Ctrl+R` | Clear the answer | Listening, panel open |
| `Ctrl+Shift+R` | Delete the latest transcript line | Listening, panel open |
| `Ctrl+Shift+S` | Queue a screenshot for the next question | Listening, panel open |
| `Ctrl+Alt+Left` / `Right` | Previous or next answer | Listening, panel open |
| `Ctrl+Shift+Up` / `Down` | Scroll the answer | Listening, panel open |
| `Ctrl+Arrow keys` | Move the pill | Listening |

All shortcuts can be changed in Settings, Shortcuts. On macOS, `Ctrl` is `Cmd`. If another app already owns a shortcut, that action stays available from the pill and the menus.

### Desktop shortcuts: launch and exit without a terminal

After packaging the app (`npm run dist`), run this once from the project root:

```bash
powershell -ExecutionPolicy Bypass -File scripts\create-shortcuts.ps1
```

It adds two files to your Desktop:

| Shortcut | What it does |
|---|---|
| `Undertone.lnk` | Starts `Undertone.exe`. Carries its own Windows hotkey, `Ctrl+Alt+U`, set on the shortcut file itself. Because Windows (not Undertone) owns that hotkey, it works even before the app is running — unlike `Ctrl+Alt+Q`, which only works once Undertone is already up. |
| `Exit Undertone.lnk` | Force-closes `Undertone.exe`, with no window flashing on screen. Keep `exit-undertone.vbs`, created next to it, in place — the shortcut points at it. |

Double-click either one, or use the hotkey on `Undertone.lnk`. You don't need to re-run the script after every rebuild; only after moving or renaming `dist\win-unpacked`.



## 9. Platform support

| | Windows 10/11 | macOS | Linux |
|---|---|---|---|
| Overlay, transcript, answers | Yes | Yes | Yes |
| Microphone | Yes | Yes | Yes |
| System audio (the other side) | Yes | No | No |
| Hidden from screen share | Yes | Yes | **No** |

On Linux, Electron's content-protection flag does nothing, so the overlay shows up in screen shares and recordings on every desktop, including Wayland compositors such as Hyprland (Omarchy). There is no setting that fixes this. If you need invisibility, use Windows or macOS.

## 10. Troubleshooting

| Problem | What to try |
|---|---|
| No answer appears | Check Settings, Model, and press Save. For Claude Code, run `claude` in a terminal once to confirm you are signed in. |
| Answers are slow to start | Use `haiku` with Claude Code, or set a separate fast model under *Quick decisions*. |
| Automatic answers skipped a question | Click **Answer this line**, or press `Ctrl+Enter`. |
| A misheard line spoils answers | **Delete line** on it, or `Ctrl+Shift+R`. |
| The model ignores a problem on screen | Turn on **Screenshot with every question**, use a vision-capable model, and keep the problem visible when you ask. |
| A code answer is in the wrong language | Press `Ctrl+Alt+L`. The newest code answer is rewritten. |
| Code appears for a non-coding question | Set code mode to **Auto** or **Off** with `Ctrl+Alt+C`. |
| A shortcut does nothing | Another app owns it. Record a new one in Settings, Shortcuts. |
| The pill is off screen | Double-click the pill, or drag it back. With listening on, `Ctrl+Arrow keys` move it. |
| I can't type in the question box | Turn off **Keep keyboard focus in my current app**. |
| I don't want to run it from a terminal | Run `npm run dist` once, then `scripts\create-shortcuts.ps1`. See [Desktop shortcuts](#desktop-shortcuts-launch-and-exit-without-a-terminal). |
| The overlay shows in screen share | You are on Linux, or invisibility is off. Press `Ctrl+\` and re-test. |
| Claude Code is not found | Set `CLAUDE_CODE_COMMAND` in your real environment to the full path of `claude.exe`. |
