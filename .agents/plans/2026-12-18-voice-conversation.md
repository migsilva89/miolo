# Talk to a bot by voice

Status: in progress · 2026-12-19

## TLDR

A **Talk** button in a bot's chat turns the chat into a spoken conversation: Miolo listens, sends what you
said when you stop talking, reads the bot's reply aloud as it is written, and listens again. Space or the
Stop reading button stops the reading. It is the same bot, with its memory and tools; nothing new to set up beyond the
voice choices Settings → Voice already holds. It runs on this computer at no extra cost when the local
models are chosen.

## Decisions

Changed with the owner on 2026-12-19, after the first real use of 0.1.63: **Talk no longer listens while
Miolo reads.** On speakers, the reply leaked back into the microphone, cut the reading and came back as a
turn the owner never said; the word-match echo guard missed it because dictation was set to English and wrote
the Portuguese reply as other English words ("How do you do?"), so the bot answered itself in a loop. Now the
service ignores the microphone while Miolo reads and for half a second after (`echoTailMs`), in any language.
To cut in, the owner presses Space or the Stop reading button on the Talk bar; that stops the reading, never
the bot. Speaking over the reading no longer stops it.

Made with the owner on 2026-12-18:

- **Who answers:** the bot of the open chat, like Paseo's code does today (its "hidden voice agent" only
  exists in its docs). A fast bot that hands work to others is an ordinary bot with a fast model that uses
  `bot_ask` / `bot_message`; Miolo ships no dedicated voice bot.
- **Turns:** automatic, like Paseo. About one second of silence ends a turn; speaking while the bot reads
  stops it. A button mutes the microphone.
- **Echo:** echo cancellation, noise suppression and auto gain are turned on **only while a conversation is
  open**, on a microphone of its own. Dictation keeps them off (brain-box
  `miolo-voice-choices`: on macOS they switch the input into voice processing, which cut Discord's
  microphone). The owner accepts that a call app may lose its microphone during a Miolo conversation.
- **Where:** the computer first (macOS and Windows window). The phone page is a spec of its own, later.

Changed on 2026-12-19 after a review by GPT-6.3 Astra (checked against the code):

- **Cutting in stops the reading, not the bot.** `bots.stop` aborts the whole conversation and withdraws
  queued messages, so speaking over the bot only stops the audio; the new words then go in like a typed
  message, and the bot's own "when busy" setting decides (wait, steer or interrupt). A false cut-in from
  echo costs a sentence, never work.
- **The voice instruction stays out of memory.** `hint` is kept in the model's history, and the memory
  recap reads that history as the owner's words; the recap now reads the owner's own text instead.
- **The window hides, it does not close.** Talk ends when the window is hidden or minimised, not only on
  unmount.
- **The phone phase moves out** into a spec of its own.

## Problem

Miolo has every piece but not the loop. Today the owner can turn on **Always speaks** for a bot, press the
microphone, talk, see the words land in the composer, press Send, and hear the reply once it is finished.
Each turn takes two clicks, the reply is read only after the bot has finished writing, and the bot does
not know its words will be heard, so it answers with tables, lists and code that sound wrong aloud. A
conversation while walking around the room, or with the hands busy, is not possible.

## Design

### Where it lives

Core only: no module is involved. Voice already lives in `packages/agents/src/services/voice/` (dictation,
speech, local sherpa-onnx models) and the chat in `apps/web/src/components/chat/`.

### How a conversation runs

1. **Start.** The owner presses **Talk** in the composer (next to Dictate). It needs a dictation choice and a
   speech choice in Settings → Voice; when one is missing the button says which and links there, like
   Dictate and Read aloud do now. The page opens the microphone with echo cancellation, noise suppression
   and auto gain on, and asks the service to open a voice session for this bot and chat.
2. **Listen.** The page sends 16 kHz mono PCM16 frames of about 100 ms to the service. The service runs
   **Silero VAD** through `sherpa-onnx-node` (its `Vad` class is already in the package Miolo ships). While
   Miolo is listening, a turn starts at the first 0.25 s of speech, so a short "yes" counts. While Miolo
   is speaking, speech must last 0.8 s before it counts as a cut-in, which filters coughs and short
   echoes. A turn ends after 1 s of silence; speech coming back inside that second continues the turn.
   The 0.8 s and 1 s come from Paseo's `silero-vad-session.ts`.
3. **Send.** When a turn ends, the service transcribes the turn's audio with the owner's dictation choice
   (local Parakeet/Whisper or the cloud provider; the same path as `voice.transcribe`). An empty or
   filler-only result ("uh", "hmm") is dropped. Otherwise the page sends it with the existing `bots.send`,
   the words as `text` and a voice instruction as `hint` (the bot reads both; the chat shows only the
   words). The memory recap (`memory-recap.utils.ts`) is changed to read an owner message's own text
   (the entry's `text`) instead of the model content, so neither this instruction nor any other `hint`
   is ever learned as something the owner said:

   > This message was spoken, and your reply will be read aloud. Answer in short spoken sentences, with no
   > tables, lists, code or links unless asked. Before long work, say in one line what you are about to
   > do. If the words look cut off or garbled, ask.

4. **Speak.** The page follows the chat it already watches (`bots.watch`, whose `writing` snapshot grows
   while the bot writes; `use-bot-chat.ts`). It keeps, per reply, how much text it has already spoken;
   each time a new finished sentence appears it is spoken with the bot's own voice (`voice.speak`, the
   bot's voice id, the speed from Settings). When the reply is committed, the committed text is matched
   against what was spoken (tool calls split a reply into parts; a reconnect restarts the snapshot), and
   the unfinished last sentence is spoken. Sentences play through **one ordered queue** with the next one
   made while the current one plays; today's `use-voice-speak` cancels the previous sound on every call,
   so the queue is added to it rather than called sentence by sentence. Markdown is stripped as
   `voiceSpokenText` already does. A short line the bot writes before a tool call is spoken too, so long
   work is not silent. While Talk is open, **Always speaks** does not read the reply a second time.
5. **Cut in.** When the service reports speech while Miolo is speaking, the page stops the audio, drops
   the sentences not yet played or made, and ignores late audio from them. The bot is **not** stopped.
   A turn whose words are mostly the ones Miolo was reading in the last seconds is dropped as echo. The
   new words become the next turn and are sent with `bots.send` like a typed message, so the bot's
   "when busy" setting applies (a question the bot asked is answered by them, as when typed).
6. **End.** The **End** button, Esc (Talk takes Esc before the chat's Stop), switching chat, closing the
   chat, the window being hidden or minimised, or the service connection dropping ends the conversation:
   the microphone tracks stop, the audio context closes, audio stops, the service drops the session, and
   events that arrive after are ignored. A bot that is still working keeps working; only the reading
   stops. Only **one** conversation is open on the computer: starting Talk in another chat ends the first.

**Before listening** the page checks, with one call, that a dictation choice and a speech choice exist,
that their keys are saved and their local models are downloaded (the VAD model too). While a model
downloads, the bar shows **Preparing** with its progress; a failed download, a refused or lost
microphone, a failed transcription or a failed voice ends nothing silently: the bar shows the reason
in words, with **Try again** where it can help. A transcription that fails drops that turn only; a
voice that fails falls back to showing the reply as text, never to another voice (brain-box
`miolo-voice-choices`).

While open, the composer shows one bar instead of the text field: the state (**Preparing**,
**Listening**, **Hearing you**, **Thinking**, **Speaking**), a level meter, **Mute** and **End**. Muted,
no frames are sent and the session stays open however long it lasts; the idle close below counts only
while unmuted. Messages stay in the chat as usual,
so the conversation can be read later.

### Service

- `voice.talk` (new RPC group, all owner-authenticated):
  - `open()` → `{ kind: 'ready', sessionId }`, `{ kind: 'preparing' }` while the VAD model downloads
    (started by this call; the page follows its progress in `voice.status`), or `{ kind: 'failed',
    reason }` when dictation is not chosen or its local model is missing. The session knows nothing of
    bots: the page sends the turns.
  - `hear({ sessionId, seq, audio, playing })` — one base64 PCM16 frame of at most 200 ms, numbered;
    frames out of order or too large are refused. `playing` says Miolo is speaking, which raises the
    speech needed to start a turn to 0.8 s. About 43 KB/s over the existing socket, the same one-call-per-write
    pattern the terminal uses. The page stops sending new frames while about 2 s of frames are still unanswered, and it never replays old audio.
  - `watch({ sessionId })` → event stream (`asyncIteratorObject`, as `bots.watch` and `terminal.watch`
    use): `speech-start`, `speech-end`, `turn { text }`, `failed { reason }`.
  - `mute({ sessionId, muted })` — muted, the idle close is paused and any turn in progress is dropped.
  - `close({ sessionId })`.
- The page opens `watch` before it starts the microphone.
- Sessions live in memory in the voice service, one at a time, and close on their own when no frame
  arrives for 30 s while unmuted, or when the page's connection closes.
- The VAD reads 512-sample Float32 windows at 16 kHz (frames are converted from PCM16), keeps a pre-roll
  of 1 s so the first word of a turn or a cut-in is not lost, caps a turn at 60 s, and hands the turn to
  transcription as a WAV, as dictation does (`voice-local.utils.ts`).
- The VAD model (`silero_vad.onnx`, 0.6 MB, from sherpa-onnx's releases; the same file Paseo bundles) is a new entry in `VOICE_LOCAL_MODELS` with use `turns`,
  with a pinned URL, size and checksum like the others, downloaded the first time Talk starts with the
  existing download code. The model id schemas, the `sherpa-onnx-node` type declarations (which lack
  `Vad` today) and the dictation model picker (which today treats every non-speech model as dictation)
  are updated so the VAD model is never offered for dictation.
- Nothing is stored: no recordings, no transcripts beyond the chat message itself.

### Copied

The VAD turn state machine (confirm 0.8 s of speech for a cut-in, end after 1 s of silence, resume inside it) and the
filler-word filter are adapted from Paseo (Apache-2.0):
`references/paseo/packages/server/src/server/speech/providers/local/sherpa/silero-vad-session.ts` and
`.../session/voice/voice-turn-controller.ts`. Paseo is already in `THIRD_PARTY_NOTICES.md`; the copied
files are added to its entry. Paseo's `speak` tool and its system-prompt swap are **not** copied: in Miolo
the bot's normal reply is read, and the instruction travels with each spoken message as `hint`.

### macOS and Windows

The page code is the same on both (the window's web view). Echo cancellation is the web view's own
(`getUserMedia` constraints); on macOS it uses voice processing, on Windows the system's communications
path. Whether it really keeps Miolo's own voice out is unproven until tried with the speakers on in each
window: Silero hears any voice, including Miolo's. Because a cut-in only stops the reading, an echo that
gets through costs a sentence, not work. If the speaker test shows the reading cutting itself off, the
fallback is to ignore speech while Miolo speaks and cut in with a click or Esc only; that choice is made
in Phase 3 with the owner. Silero VAD and Parakeet run through `sherpa-onnx-node`, already shipped for
both.

## Out of scope

- The phone page (a spec of its own).
- A dedicated voice bot, a separate voice model, or any provider's realtime voice (OpenAI Realtime, Gemini
  Live, Codex live voice).
- Push-to-talk, wake words, a global shortcut to start talking.
- Talking with the window closed or minimised to the tray.
- Saving recordings.

## Phases

### Phase 1 — Hear turns in the service

- [x] Add `silero-vad` to the local models (schemas, types, pinned download, kept out of the dictation
      picker).
- [x] Voice session in the voice service: numbered frames in, Silero VAD with pre-roll, the turn state
      machine, transcription at turn end, filler filter, turn cap, idle close, one session at a time.
- [x] Contracts and RPC: `voice.talk.open / hear / watch / close`.
- [x] Paseo notice updated.

Done when: a script outside the repository opens a session, feeds a recorded WAV with two sentences and a
pause, and receives `speech-start`, `speech-end` and two `turn` events with the right words; a short
"yes" gives a turn; silence and a cough give none; the full gate passes.

### Phase 2 — Talk in the chat

- [x] Talk button and the conversation bar in the composer, with the missing-setting hint.
- [x] Microphone with echo cancellation on, frames to the service; dictation's microphone untouched.
- [x] Readiness check and the Preparing / failure states.
- [x] Send each turn with `bots.send` and the voice `hint`; the memory recap reads the owner's own text.
- [x] One ordered speech queue in `use-voice-speak`; speak the reply sentence by sentence while it
      streams, reconciled with the committed reply; Always speaks quiet during Talk.
- [x] Cut in on `speech-start`: stop audio, drop the queue, ignore late audio; the bot keeps working.
- [x] End on End, Esc, chat switch, chat close, window hidden or minimised, and connection loss; one
      conversation at a time.

Done when: in a dev service on a test data folder, driven in a Paseo tab, a spoken question gets a spoken
answer, a second question follows without a click, speaking mid-reply stops the reading while the bot
finishes, a reply with a tool call in the middle is read whole and once, a missing speech choice and a
refused microphone show their reason, End and hiding the window close the microphone (checked with the
system's microphone indicator), and the full gate passes.

### Phase 3 — Owner check and Windows

- [x] The owner holds a real conversation on the Mac with the speakers on: a whole reply read without
      cutting itself off, then a real cut-in. If the reading cuts itself off, the owner picks the
      fallback in "macOS and Windows" and it is built here.
- [x] Hiding or minimising the window during Talk closes the microphone (the system's microphone indicator goes off); Paseo's tab could not show this in Phase 2.
- [ ] Windows window job run; the same speaker test on Windows when a PC is at hand, before any release
      that ships Talk.

Done when: the owner approves on the Mac and the Windows job passes.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Hear turns in the service | Done | 2026-12-19 | Proof script (`.local/mocks/voice-talk/run.ts`, macOS `say` recordings): two sentences and a short "Sim." gave three turns with the right words; a cough, silence and "Sim." while playing gave none; an old frame was refused. Full gate passed. |
| Phase 2 — Talk in the chat | Done | 2026-12-19 | Driven in a Paseo tab on a dev service over a test data folder, with a fake OpenAI-compatible model (`.local/mocks/voice-talk/model.ts`) and recorded speech fed as the microphone: two spoken questions answered aloud with no click, the line before a tool call and the sentences after it read once and in order, a short "Sim" while reading ignored, a longer sentence cut the reading while the bot finished writing, a missing voice, a refused microphone and a stopped service each showed their reason, End, Esc, switching conversation and opening another bot's chat closed the microphone, Always speaks did not read the reply again. Window hidden or minimised could not be faked in Paseo (it pins the tab visible): checked in Phase 3. Full gate passed. |
| Phase 3 — Owner check and Windows | In progress | 2026-12-19 | Owner talked on the Mac with the speakers on, in a dev window over a test copy with the fake model: whole replies read, cut-in and minimising worked. Windows job still to run. |
