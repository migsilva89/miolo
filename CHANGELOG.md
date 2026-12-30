# Changelog

Changes people who use Miolo will notice, newest first.

## Unreleased

- **Long approval rules fit.** In a bot's Permissions, a long rule pushed its edit and delete buttons off the page. It now
  shows in full, with both buttons beside it.
- **See where a saved password is used.** Settings → Browser says which spaces signed in with each one; Home is the
  browser on the home screen.

## 0.1.72

- **A real browser.** Miolo's browser now runs on the full Chromium engine, inside the page like in other apps. Menus,
  chats, settings and pictures always open in front of it, "Continue with Google" windows work, and PDFs open.
- **Saved passwords.** After you sign in to a site, Miolo asks to save the password, and next time fills it in when
  you press it and pick the account. They are locked with your computer's own key store, never leave it, and are never
  given to a bot. The list is in Settings → Browser. With more than one account for a site, each space offers the one
  it used last first.
- **Bots sign in with your saved password.** When a bot needs you to sign in and you have the password saved, its card
  has a "Sign in…" button: press it, pick the account, and the bot goes on.
- **Sites ask first.** Camera, microphone, location and notices are asked for site by site, in each space.
- **You sign in to your sites once more.** This browser cannot read the old one's logins. Bookmarks stay.
- **On Windows, Miolo moves to a new folder.** The first update takes about a minute and says so. If another app
  talks to your bots through Settings → Outside agents, copy its command again from there.
- **A bot's small browser stays closed when you close it.** It used to come back as soon as the bot changed page. The
  browser still opens beside the chat when the bot needs you on a page.
- **Bots no longer see a password you typed.** Reading a page used to show a bot what was in a password field; now it
  only says the field is filled in.
- **Put your spaces in your own order.** Hold a space in the sidebar and drag it up or down. ⌘1 to ⌘9 (Ctrl on
  Windows) and the phone follow the same order.
- **A bot asks you where it works.** When a bot working for another one needs an answer or a permission, the card is now
  in their own conversation, not in the bot's main chat. The tab gets a "?", and the other conversations, including the
  one of the bot that asked, show "Planner asks you in …" with Open.
- **Pictures stay in their place.** A picture or file a bot sends shows where it was sent in the answer. It used to
  move to the end, under text written after it.
- **Your own pictures show at once.** They used to show only their name, "image.png", until the bot was free. A message
  with nothing but pictures no longer repeats their names.

## 0.1.71

- **One click from the dot to the bot.** In the sidebar, clicking a space with a dot opens the bot that needs you, in
  the conversation where it asks or answered. It used to open the Board, and then the bot's main chat.
- **Dots only for what is yours.** Amber: a bot asks you. White: a new answer you have not read, which the sidebar
  did not show before. A bot at work gets a small dim dot instead of a green one. An arrow shows when a bot that
  needs you is scrolled out of sight.
- **An answer in another conversation stays unread** until you open that conversation.
- **Bots ask for far fewer approvals.** On a Mac, a command that only reads inside Miolo's folder no longer asks,
  even with several steps in it. Words like "token", "secret" or "open" count only when the command really
  touches a key or opens something, not when they are in text it searches for or writes.
- **Always covers commands in the background too.** Choosing Always for a bot's commands no longer leaves it asking
  again for the ones it runs in the background.
- **Your Ask first rules win over Always.** For a bot on Auto, a tool you set to Always still asks when one of your
  Ask first rules applies. Before, Always skipped the rules.
- **Bypass asks less.** A bot in Bypass works in Miolo's folder without asking, except where it would change
  bots or touch keys and sign-ins. It still asks before it makes, changes or deletes a bot.

## 0.1.70

- **Signing in to an AI no longer looks stuck.** In Settings → AI, the next step of a sign-in opens right under
  the provider you clicked, and scrolls into view. Before, it was drawn below the whole list, out of sight.
- **A failed sign-in says why.** Its error shows under that provider, in Settings too.

## 0.1.69

- **Space icons in their own colours.** A module's SVG icon shows its colours and gradients everywhere, the
  sidebar and the card alike; one drawn only in `currentColor` still takes the colour of the text. A new icon
  shows within seconds of reloading the module.
- **Names under the sidebar's icons.** Settings → General → Sidebar names puts each space's and bot's name under
  its icon while the sidebar is collapsed. A space can have a short name just for it, in its settings.
- **Bots change only what you asked.** A bot that changed one setting of another bot, such as its face, also put
  its shared skills, MCP servers and spaces back to their defaults. And renaming a space or turning it on or off
  through a bot works again.

## 0.1.68

- **Claude Opus 5.6 and Sonnet 5.6.** Both are in the model pickers for bots signed in to Claude, and the
  Space Builder now uses Opus 5.6.

## 0.1.67

- **The sidebar opens what you click.** A space in the sidebar always shows its Board, even the space already
  open; a bot opens its chat beside its space's Board. The Home row is gone: the window's close button
  takes you home. ⌘1…9 and ⌃Tab still bring each space back as you left it.

## 0.1.66

- **A sidebar of every space and bot.** Inside a space, a column on the right edge lists your bots without a
  space, then every space with its bots, with a dot on any bot that is working or waiting for you. The
  button at its foot shows their names; the open space and its bots sit together in one block, and the
  arrow beside another space shows its bots. Home, New space and Settings are there too. It replaces the
  row of space icons in the title bar; ⌘1…9 and ⌃Tab work as before.
- **Choose its side.** Settings → General → Sidebar puts it on the right or the left.

## 0.1.65

- **Jump between spaces without going home.** Every space's title bar shows the other spaces' icons: click
  one, or press ⌘1…9 (Ctrl+1…9 on Windows), and it opens where you left it. A "…" at the end holds the
  ones that don't fit.
- **⌃Tab, like the Mac's ⌘Tab.** Control+Tab shows every space, most recent first, and every bot, those
  waiting for you first. A quick ⌃Tab goes back to the last space; hold Control and press Tab to walk on
  into the bots, and let go to open. The mouse works too.

## 0.1.64

- **Talk no longer answers itself.** On speakers, Miolo could hear its own reply, cut it short and answer it
  as if you had spoken. Now it stops listening while it reads. To cut in, press Space or the Stop reading
  button on the Talk bar.
- **A tidier writing box.** The context meter lines up with the Dictate, Talk and Send buttons.

## 0.1.63

- **Talk with a bot by voice.** A Talk button next to Dictate starts a spoken conversation with the bot of
  the open chat: speak, and it answers aloud, sentence by sentence, with no clicks. Speak over it to cut in;
  Mute and End are on the bar that replaces the writing box.
- **Workflows in each space.** Every space has a Workflows tab with its own workflows: create, edit, pause,
  run, delete and see their past runs without leaving the space. Workflows at the top of the home screen
  still lists them all, each with its space. When a space is removed, its workflows stay, paused and
  without a space.
- **Board actions answer at once.** After you allow an action on a Board, such as archiving an email, the
  Board shows the result straight away instead of after a few seconds. If the action fails, the change is
  put back, with a warning beside the button.

## 0.1.62

- **Delete many files at once.** The Media pane can show all files, only the ones bots sent, or only your
  uploads. Tick files, or Select all, and delete them together after a check that lists each one. Chat
  messages stay and show the file as deleted.
- **Enter makes a new line on the phone.** On a phone or tablet, Enter in a bot's chat adds a line and the
  Send arrow sends. On the computer, Enter still sends.
- **Phone notifications you can tell apart.** Android shows the Miolo badge instead of a solid square, a
  bot's notifications carry its face, and Settings can send a test notification to each paired phone.
- **OpenRouter shows the key's limit.** Its usage popover now reads "Key limit" and shows what the key
  spent this month, instead of a Balance that looked like your account's credits.

## 0.1.61

- **Instructions for every bot.** Settings has a new Bots tab with one text that all your bots read before
  their own instructions: what to call you, the language to write in, how dates look, how your bots split
  the work. Write it once instead of in each bot. A bot's own instructions win when they disagree, and each
  bot can stop reading it from its Instructions page. Bots no longer save what that text already says as
  memories.

## 0.1.60

- **Usage for every model you connect.** The home bar now shows every connected provider, not only Claude
  and ChatGPT sign-ins. Subscriptions keep their 5-hour and weekly rings. Any other provider shows its logo;
  click it to see what your bots spent with it in the last 30 days, and the balance left for OpenRouter,
  DeepSeek, Moonshot and Vercel AI Gateway. "All usage" lists them all.
- **GPT-6.3 Astra.** OpenAI's new model can be picked with a ChatGPT sign-in or an OpenAI API key.

## 0.1.59

- **Bots keep their drafts apart.** What a bot makes on the way (attempts, downloads, temporary files) now
  goes in its drafts, apart from its results. Settings, Storage lists each bot under its space with its
  drafts; clean them there, in the space's settings or on the bot's Files page, after a check that shows
  what goes and what stays. A bot can also clean, once a day, drafts nothing has touched for 30 days
  (off by default).
- **A notice when a bot gets heavy.** Each time a bot's drafts grow by another GB, Miolo tells you once,
  on the computer and on the phone.
- **Tool downloads are shared.** Bots that install Python or Node packages share one download cache
  instead of each keeping its own copy; Storage shows it with a Clear button. Copies of your Miolo leave
  drafts and that cache out.

## 0.1.58

- **A new chat for each workflow run.** A bot box in a workflow can work in "New chat each run": every run
  opens a new tab in that bot, named after the workflow and the time, and does the task there, so each run
  starts clean. The same bot in several boxes of one run shares that tab. Workflows you already have keep
  working in Main.
- **Point a bot at a chat with @.** In a bot's chat, @ now lists that bot's chats and threads next to the
  bots, and @Rui/ lists Rui's. Pick one, then ask "sum up @Holiday trip" or "answer @Rui/Smoke check": the
  bot knows which chat you mean. It can read its own chats but not write in them.

## 0.1.57

- **Choose what a bot keeps when you close a chat.** Closing a conversation tab, or starting Main over,
  now shows what the bot would remember from it (added, edited with the old text, removed), each with
  a tick. Save and close keeps only what is ticked; Close without saving keeps nothing. A chat with
  nothing new says so.
- **A setting for it.** Settings, AI, "When you close a chat": Ask me (the default), Save on its own,
  or Don't save. Bots with Learn on its own off still never save.

## 0.1.56

- **Quit Miolo from its icon.** A Miolo icon in the menu bar (macOS) and the system tray (Windows) opens
  Miolo or quits it, and Quit also stops Miolo's background service. On Windows, opening Miolo again
  brings back the window you already have instead of starting another copy.
- **Messages survive a dropped connection.** When the line to Miolo drops, on the phone or a weak
  network, a message you sent goes again once the line is back, and only once, instead of failing with
  "WebSocket closed". The chat says it is reconnecting and only says Miolo cannot be reached after 15 s.
- **Better on the phone.** Bot-to-bot threads keep their titles readable, videos and audio sent in a
  chat play, and other files download.
- **Larger text on question cards**, on by default; turn it off in Settings, General.
- **Your answer resets the bot-to-bot limit.** Bots handing work to each other stop after three; when
  you answer one of them, the count starts again.
- **Clicking a bot's notice on macOS opens its chat.** The welcome now says which access level your
  first bot starts on, and when a bot updates the same artifact in one reply only the latest card shows.
- **Security updates** to several dependencies.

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
