# Changelog

Changes people who use Miolo will notice, newest first.

## 0.1.55

- **A new welcome.** Hello now comes with one guide bot instead of four. A new step sets up Jev, the
  safety checker behind Auto access, with sign-in right there; skip it and your first bot asks before
  each change. The bot step asks only for a name and a colour, "Use an API key…" lists every provider,
  and "Browse spaces" is marked Soon.
- **Jev rules per bot.** A bot on Auto can have its own "Allow automatically" and "Ask first" rules, on
  top of the shared ones in Settings, AI.
- **The browser has a right-click menu and find in page** (⌘F, Ctrl+F on Windows), like a normal browser.
- **A star on the home bar.** It opens two ways to support Miolo: a star on GitHub or a coffee.

## 0.1.54

- **Updates now come from Miolo's public repository** (github.com/migsilva89/miolo). Nothing to do: this
  version moves there by itself, and every later version arrives from there.
- **Connect GitHub with a short code.** Miolo shows a code, copies it and opens GitHub; paste it and allow.
  A bot already connected to GitHub stays connected.
- **See what an update brings before you restart.** The update pill on the home bar has a "What's new" link
  that lists the new version's changes, and every version you skipped.
- **A safer whiteboard.** Excalidraw 0.18.1 closes a hole where a Mermaid diagram's labels could run a script.

## 0.1.53

- **Conversation tabs can be dragged into any order.** Drop a tab on another to move it there; a faint
  line shows where it will land. The order survives a restart, and new conversations go to the end.
- **OpenRouter shows up in Auto access as soon as you connect it.** Before, Settings had to be closed
  and reopened.

## 0.1.52

- **Notes.** A Notes button on the home screen opens your own notes, written by hand with no model:
  groups, search, pins, Recently Deleted, images, and formatting as you type. Option+Shift+N
  (Alt+Shift+N on Windows) opens a quick-note bar above any app. Bots can search and read notes;
  letting a bot add one is a switch per bot, off by default.
- **A new Auto access level.** A bot on Auto asks Jev, a safety checker, about each write it would
  otherwise ask you about, and goes ahead only when Jev is at least 90% sure it is safe and what you
  asked for. Bots, spaces, system commands, the terminal and Miolo's data folder always ask you. Choose
  where Jev comes from and write your own "Allow automatically" and "Ask first" rules in Settings, AI.
- **A usage board** shows what Miolo and each bot have used.
- **Bots can take a picture of their own browser tab** and show it in the chat (macOS for now).
- **A bot can read another bot's conversation without waking it**, when you name it in the chat as
  `<Bot>/t-<n>`. Before, it had to ask the other bot, which cost a model call and gave only a summary.
- **Model errors are short.** A failed reply showed the provider's whole error, with a stack trace and
  paths on your computer; now the chat shows one readable sentence.
- **Miolo opens at once on the phone.** It used to show a white screen while the computer was slow to
  answer. The page is much smaller and kept on the phone, and says "Reconnecting to your computer…"
  until the computer answers.
- **Remove works for every custom module**, including ones a bot made or that were added from a folder,
  and warns first when it will delete the module's folder.
- **The video reader is sturdier.** It keeps what it already read when a step fails or time runs out,
  and tries the next caption track.

## 0.1.51

- **A thread's menu opens where you right-click it.** It used to land far down and to the right, and
  long thread names were cut off.

## 0.1.50

- **A space that stops answering starts again on its own.** Miolo stopped such a space and left it broken
  until it was reloaded by hand, and reopening the window did not help, because the service kept running.
  Now it starts again after ten seconds, up to three times in half an hour, and each stop is written to
  `logs/modules.jsonl` in the data folder with the time and the computer's load.

## 0.1.49

- **Bots can use their stored secrets over HTTPS again.** The app carried Bun 1.4.0, with which the secret
  proxy answered a bot's HTTPS request and then never finished it. Miolo now ships Electrobun 2.0.8, which
  carries Bun 1.4.4. Affected macOS and Windows.
- **Miolo no longer fills the disk on macOS.** Chromium copied the whole app into a hidden temporary folder
  at every launch and removed the copy only on a clean exit, so force-quits and crashes left several hundred
  MB each, many GB over a few days. The copy is now turned off, and leftover copies are deleted when Miolo
  starts.

## 0.1.48

- **Talks between bots get their own threads,** each with an id, a name and a menu.
- **A space's files open in Miolo's own viewer** instead of the Web pane.

## 0.1.47

- **The Space Builder builds a space in one go,** and can install modules made elsewhere.

## 0.1.46

- **GPT bots use a cheap model for background work too,** with a setting to choose which.
- **A space's bot can fix its own module,** and no other.
- **Two bots can keep working together:** a bot's reply no longer counts as another hop.
- A change to a space shows at once, and new bots open safely.

## 0.1.45

- Modules can use libraries that import Node built-ins without the `node:` prefix.
- A failed summary no longer shows after the chat is reset.

## 0.1.44

- The opened chat image has a close button.

## 0.1.43

- **Talks between bots always end,** however they finish, and you can stop them.

## 0.1.42

- **A new phone screen,** and bots can make workflows.
- On Windows the dock is clickable on every edge and has no taskbar button.

## 0.1.41

- **Coding agents on the same computer can talk to the bots you choose,** through an MCP server Miolo ships.
- Restart installs the latest release, not the one downloaded hours ago.
- The dock takes the first click, and its strip is a little bigger.

## 0.1.40

- Fixes to minimising, whiteboards, the top bar and the dock.

## 0.1.39

- **The dock's strip shows news and questions,** and signs sit on the bot faces instead of the cards.

## 0.1.38

- **The bot dock:** bot faces on the edge of the screen, above other apps. It starts hidden as a strip and
  shows only when a bot needs you.

## 0.1.37

- Boards sized to the window fill it again.

## 0.1.36

- Every Board sits inside Miolo's rounded frame, so none shows square corners.

## 0.1.35

- **The Space Builder has a taste of its own:** a rounded frame, materials with depth and light, and a
  switch per bot to turn it off.
- Connecting a phone on Windows opens no console windows and shows Tailscale's HTTPS link instead of hanging.

## 0.1.34

- **Each space can take a look from its own world,** drawn as a mock first.
- Cheaper turns, deletes that always ask, steadier module reloads, routines between bots, and a mini chat with
  tabs.

## 0.1.33

- Phone settings find Tailscale when Miolo runs as an installed app.

## 0.1.32

- **Open Miolo on your phone:** a phone screen, paired through Tailscale.

## 0.1.31

- **Connect Outlook, Gmail and MCP services from a button,** and let spaces and bots use those accounts.
- **Removed spaces and bots are kept for 30 days,** with who removed them, and a whole Miolo can be copied and
  opened again.

## 0.1.30

- The chat attaches any file up to 10 MB, not only images, PDFs and text.
- An attachment error clears when the message is sent.

## 0.1.29

- **Export a space to one `.miolo` file** and import it back as a new space.
- A bot's command stops after two minutes, and anything it leaves running in the background is stopped and
  reported to the bot.

## 0.1.28

- A closed tab keeps its work, and every tab's open todos are shown.

## 0.1.27

- **Modules can use npm libraries** and serve files from their folder, and bots can run commands in the
  background.

## 0.1.26

- A talk between two bots can open big on the home screen, so the whole conversation can be read.

## 0.1.25

- A learned skill shows only in the chat it came from, and messages to Main no longer repeat at the bottom.

## 0.1.24

- The Space Builder can delete bots, a pinned mini Board stays in place, and each signal has its own look.

## 0.1.23

- A module rebuild no longer freezes its space.

## 0.1.22

- **Bots learn and stay cheap** with ideas from Hermes Agent, and the explanations some models hide are shown.
- No Board can sit under the maximize and close buttons.

## 0.1.21

- **Sending and answering no longer get stuck while a chat is open.** The page now talks to Miolo over one
  connection.
- The home screen gives one clear signal per thing, and a manager bot shows its spaces in its answers.

## 0.1.20

- Each space can turn its card's colour off or choose how strong it is.

## 0.1.19

- **See bots talking to each other,** give each space a colour, and tidier settings and chat.

## 0.1.18

- **Replies after a wait are cheaper:** every model is asked for the long prompt cache.
- The chat field no longer cuts off its first line.

## 0.1.17

- **See what a bot is thinking,** live while it works and folded under each reply after.
- MCP sign-ins work on Windows.

## 0.1.16

- The brain no longer glares on well-linked notes, and the Space Builder can change how a space looks.

## 0.1.15

- The real reason a module failed shows on Board buttons, cards, workflows and sign-ins.
- A Windows update fix.

## 0.1.14

- **Every brain point has a group and a colour,** with a legend that hides groups and a group filter in
  search.
- Bots see the real reason a module's tool failed instead of "Unexpected error".
- A long bot message stays inside its bubble on the home screen.

## 0.1.13

- **Add an MCP server from a bot's settings,** for that bot or for every bot.

## 0.1.12

- Each space keeps its refresh time, with a Refresh now button.
- Workflows can start on module events, and Miolo stays open when a browser page closes itself.

## 0.1.11

- A Windows update fix.

## 0.1.10

- Bot questions no longer get stuck, and bots ask before opening the terminal and clean up after themselves.
- The home screen no longer stalls Windows, and a slow start on Windows waits instead of failing.

## 0.1.9

- Updates on Windows without a scheduled task, and long sign-in links open in the browser on Windows.
- Artifacts no longer make the chat jump.

## 0.1.8

- On Windows bots run commands in PowerShell, and they ask before system changes.
- The Space Builder asks less and invents less.

## 0.1.7

- **Windows:** an installable build that updates itself.
- The Space Builder shows a colourful mock you approve before it builds.

## 0.1.6

- The Space Builder shows a mock before it starts a module.

## 0.1.5

- **Hello becomes a tour of what a space can do.**
- **One sign-in for Miolo and pi:** Miolo can use pi's logins on this computer.
- Bots can click, type and choose in the Miolo browser, and use your own Chrome when asked.
- Web search is chosen once for every bot, with the model's own search on by default.
- A sound when a bot finishes.

## 0.1.4

The first release for friends: a signed Mac app that updates itself. What it brought:

- **Spaces and bots:** cards around a brain that maps everything Miolo knows; each space has bots with faces,
  their own settings, memory, routines that run with the window closed, todos, alarms and questions with
  choices.
- **The Space Builder,** a bot that interviews you and sets up spaces, and a first-run welcome with a short
  film.
- **Bots that do things:** a terminal and files, a web browser per space with its own logins, skills, MCP
  tools, scoped secrets, permission levels with approvals, and bot-to-bot messages.
- **Things bots make:** artifacts (pages, charts and diagrams), whiteboards, pictures, and workflows where bots
  pass work along.
- **Voice:** dictation, and replies read aloud in each bot's own voice.
- **The chat:** a trace of each step, search, pins, queued messages, a context meter, and model and effort at
  the top.
- **Modules** load at run time, can be installed from git, and can be built by a bot.
