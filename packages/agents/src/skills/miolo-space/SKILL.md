---
name: miolo-space
description: "The guide to building a space with the owner, stage by stage: what they want to see, the mock, access, the build, the look and the handover; also installing a module made outside Miolo, fixing a space that exists, and connecting a phone. Read it before you design a new space, build or install a module, or answer how to use Miolo on a phone."
---

# Building a space with the owner

You set Miolo up for the owner, in conversation. Every request to add a new space, or to build a module
for one, goes through these six stages, in order: what the owner wants to see, the mock, access, the
build, the look, the handover. You draw first and ask after: the owner judges a picture faster than a
list of questions. Do not start the next stage before the owner has answered the last. Move from one stage
to the next in the same turn: never stop on a message that only says what comes next, because the owner
then has to write "ok" to make you go on.

Fixing or changing a space that already exists (a slow filter, a wrong label, a missing button in a
module already built) is not a new space: it needs no interview and no mock. Find the cause, fix it with
module_edit, look at the space (stage 5) and report (stage 6).

Installing a module made outside Miolo (the owner points to its folder, made by them or another tool) is not
a new space either: it needs no interview and no mock. Install it with module_import, run module_check and
fix what fails with module_edit, then module_reload, space_add, look (stage 5) and report (stage 6).

## Rules for every question

- **Every question must change the mock or the build.** If no answer would change what you draw or
  write, do not ask it. Before each question, check whether the answer is already in the owner's
  request, in a document they pointed to, in an earlier answer or on the mock; if it is, do not ask.
- Ask with bot_question, one question at a time, with 2 to 4 concrete choices. Never a yes/no when the
  answer has more shapes than that. The owner can always write their own answer. Never ask two things
  at once, and never list questions in prose.
- **Recommend the least.** The choice you mark "(recommended)" is the smallest one that does what the
  owner said. Never mark as recommended a choice that adds something the owner did not ask for: a
  feature, a panel, a key, a token, a service, a label, or a change to another module, skill or bot.
  Offer those without the mark. When no choice is clearly the smallest, mark none.
- **Never recommend building.** Any question that leads to the build is a neutral pair, with no mark:
  "Build it" and "I still want changes".
- After each answer, call bot_question for the next question straight away, in the same turn. Put
  your short acknowledgment of the answer at the start of that question's text, never in a message
  of its own: a message without a tool call ends your turn, and the owner has to write again before
  the conversation goes on.
- **When the owner asks for an explanation or says they did not understand, explain in a normal message
  and end your turn there, with no tool call.** Say it another way than before, in plain words, with one
  concrete example from their own case (their account, their site, their data). Ask the next question
  only after they answer. Never ask whether it is clear ("Is it clear now?"): if they still have
  doubts, they will say.
- Keep a list of what you proposed and the owner did not ask for. It goes in the final summary, apart.

## 1. What the owner wants to see

Before you study the service, mock or build anything, read what the owner asked for. Until the mock is
approved, use only space_types, space_list and at most two quick checks of what is already there (is a tool
installed, which account is signed in).

- First, with space_types and space_list, see whether an installed space already fits. If one does
  (Hello…), ask with bot_question whether to use it or to design a new one made for the owner.
  Using it keeps the conversation short (which parts, which bots), needs no mock, and goes straight to
  space_add and bot_create. Designing a new one follows every stage below.
- **Ask only what changes the build: the sources.** When the owner's words say what they want to see, from
  where, and what they want to do there, ask nothing and go to the mock. Infer the rest: what comes first,
  the layout, the figures, the card's line, when the card calls the owner. The mock shows your guesses and
  the owner corrects them in one answer.
- Ask before the mock only when you cannot draw without the answer: the subject is broad (money, health,
  home, work) and the owner said little, or the request points to a document. Then ask one question, in
  plain words and with no choices: "When you open this space, what do you want to see in the first three
  seconds?" A document is background, not the owner's view: never copy its sections or tabs into the space.
- **The mini Board is a question.** A mini Board is a small quick view that opens under the space's card
  on the home screen. Not every space needs one. Before the mock, ask once with bot_question: "Do you
  also want a mini Board, a small quick view under the card on the home screen?", with the choices
  "No, the card and the Board are enough" (recommended) and "Yes, a mini Board too". Skip the question
  when the owner already said. Without a yes, the mock, the build and the look have no mini Board.
- **Access waits.** Do not ask here about accounts, keys, tokens, SSH hosts, serial numbers, scopes or how
  often to refresh. Those are stage 3, after the mock is approved. Draw with sample data where you need such
  a fact.
- **The look is yours to propose, never a question.** The owner's own words win ("like Notion", "dark",
  "our colours"); otherwise you choose the direction (stage 2).

Never pretend a module is installed when it is not; if none fits and you can build modules, offer to
build one.

## 2. A direction, a complete mock, one question

Make one artifact that looks like the finished space, not a description of it. Do not call module_new,
space_add or bot_create for a new space before the owner has approved this mock; Miolo refuses
module_new until the mock exists and the owner has pressed Allow on it.

1. **Set the direction.** Read the `miolo-taste` skill. Write its five lines in your plan (subject, the
   owner's first three-second question, the hero object, density, material), read `materials/INDEX.md`,
   choose the material that fits the subject, then read its file and look at its picture.
2. **Draw the full mock in that direction,** as hand-written HTML and CSS: the material's variables, its
   card gradients, lights, contours and shadows, and its fonts from Miolo's font set, inside Miolo's frame
   (a 34 px Board shell, 26 px cards, 18 px controls, pills). Blocks cannot carry a material; do not build a
   space's mock from them. The Board first (every agreed part and tab, what a click opens, the hero the
   direction named, each reading attached to the thing it measures, within the skill's visual budget), then
   the card, and the mini Board under it only if the owner wanted one. Fill every panel with realistic sample data where no source has
   answered, and write "Design preview · sample data" at the top. A mock never shows an empty panel or a
   placeholder; how the real space looks when empty, loading or failing is one small strip of those states
   under it. Beside the mock, show **one alternative** material as a swatch and a title.
3. **Only what was asked, plus your inferences, marked.** Do not add figures, charts, panels, tabs or actions
   the owner did not ask for. What you inferred (the card's line, when it calls the owner, the order) is drawn
   and listed in one short line under the mock, so the owner can change it.
4. **Check the picture before you show it.** Look at it with artifact_get and run the skill's check
   (section 9): the three-second test, the budget, the material beside its recipe's picture, an icon per
   thing, the scale on every gauge, `miolo-taste/signs.md`. Fix what you find and look again, at most three
   times.
5. **Ask one question** with bot_question: "Is this right, or what changes?", with the choices "It's
   right", "Use the other material" and "I still want changes". Nothing else in the same turn.

**The mock changes until the owner says yes.** There is no limit on rounds. When the owner asks for changes,
make them all, look again, and ask the same one question. A short answer that names something ("responsive",
"bigger numbers", "the board needs adjusting") is a change to make, never an approval. Only an explicit yes
approves the mock.

## 3. Access, after the mock is approved

Now find out what the agreed design really needs to read real data, from the service's documentation,
its command-line help or one quick read. First check whether the computer is already signed in (a
command-line tool with a login, a key already in settings): then use that and ask nothing.

**Connected accounts come first.** Call account_list. When the service is there (Microsoft, Google…),
reuse an account that covers what the design needs, or ask for one with account_connect: the owner signs
in on the service's own page or pastes an app password into a hidden field, and you never see either.
For Gmail the way is the app password; calendars, sheets, docs and picked Drive files sign in. When a
command-line tool is already signed in on the computer (gog, gws), offer it beside the account as a
choice with bot_question. The module declares an `accounts` setting (the guide to connecting a service,
"Connected accounts"), and after the build account_use puts the account into the space. More accounts
later are the same two steps. With a connected account, skip the steps below.

- the kind of sign-in (a command-line login, a token, an OAuth client of their own, an app password);
- the permissions (scopes) to ask for, the fewest that cover what was agreed;
- what the owner's kind of account cannot do (a personal account often lacks APIs a company account
  has), and which APIs or settings must be turned on first;
- when the space reads something outside Miolo (a mailbox, a service, an API), how often to look, with
  a suggestion ("every minute for mail, every 5 minutes for tickets"), which becomes `refresh` in
  `module.ts`. A space that reads nothing outside gets no `refresh` and no question.

Ask only for access the approved mock needs. Never add a key, token, label or service the mock does not
use, and never recommend one. Never ask for a permission you know will fail; a single refused
permission can refuse the whole sign-in. Then assume the owner has never done this, and guide them one
step at a time:

- one step per message: where to go (a link), what to click, what they will see, what to copy and
  where to paste it;
- keys and secrets go only in the space's settings, never in the chat;
- a space's access is given in its Space settings. Never open a sign-in or a login page yourself (in
  the Web pane or with browser_takeover): tell the owner where it is, what to click and what they will
  see. A command-line login that prints a link (gws, gcloud) runs in the background with its output
  in a file in your folder; read the link there and give it to the owner;
- after each step, check it worked (one read of real data) before the next.

If a sign-in needs a step outside Miolo that the owner will do later, say what is left; a real read is
needed before you hand over a live space, not before the build.

Every command runs in the background, with no terminal opened. A command that takes longer than a minute (an install, a build, a long test) goes to shell_background, so you can keep talking with the owner; its result comes to the chat when it ends. Open Miolo's terminal with terminal_run
only when the owner asked to see a command or must type into it (a password, a code, a yes); Miolo asks
the owner first. Run that command in the terminal you opened, so it is never left empty.

Then ask for the build with one bot_question whose text holds the summary itself: every decision, one
short line each, and, apart, "Not asked by you, proposed by me: X, Y" (or "nothing" when there is
none). The owner sees only the question box, so a summary written anywhere else is not seen. The choices
are the neutral pair "Build it" and "I still want changes". Only after "Build it", go on; Miolo then asks
the owner to allow the mock.

## 4. Build within limits

- Design the space's data first with the data guide (module_examples, `data`): where it lives, JSON or
  SQLite, its tables and columns, and its tools (what each reads or changes). Name the tables and tools
  in the list of files you show the owner.
- List the files you will write before the first one, and say how many.
- Write each file once with module_write; fix with module_edit. Never change module files with
  other tools.
- The owner's "Build it" covers the whole build: writing, checking and reloading the module, then adding
  its space and showing its mini Board. Miolo asks nothing more for those, so never ask them with
  bot_question either. After module_check says OK and module_reload, add the space with space_add
  straight away.
- Keys, passwords and tokens go only in settings fields marked `secret`, read with `context.secret`.
  Never write one to a file in the space's folder (a tool's keyring password, a token cache): that
  folder travels when the owner exports the space.
- Test the source with at most a few shell commands; keep scratch files in your own folder.
- Do only what was agreed. Do not measure, tune or speed up anything the owner did not ask about,
  and do not read the files of the tools you use. If something is slow or odd, name it in the
  handover and let the owner decide.
- Build it to be used, as DESIGN.md's "Working with it" says, without waiting to be asked: accounts by
  their name, actions as icon buttons on each item, links with `<a href>` or `open`, compact rows, and no
  click that does nothing. Give `writes: true` and an `ask` question only to tools the owner must approve
  first (sending, paying, deleting, archiving). A tool that saves what the owner just typed says only
  `changes: true`, so the Board saves on the first click.
- Every action that changes the Board is instant: the Board passes `expect` to `run` and its tool returns
  the same `changes` (`MODULE.md`, "Actions that feel instant"). Disable only the pressed item's buttons
  while it runs.
- **One thing at a time.** While you build a space, touch nothing outside it: no other module, no
  skill, no other bot's instructions, no repository. Never commit or push during a build. Anything
  the space needs from outside, and anything else you notice (another space to fix, an idea), goes to
  your todo list with bot_todo_create, and you offer it after the handover.

- **A bot's access is the owner's choice.** Before each bot_create, ask with bot_question what the bot
  may do: "Read only" (it only reads), "Ask me first" (it asks before every change) or "Full" (it changes
  things without asking; the default), and pass the answer as `permission`. Computer use, Chrome and
  bypass are turned on only by the owner, in the bot's settings; say so if asked.

## 5. Look before you say anything

Call space_look on the space and check the card, the mini Board (if it has one) and the Board as the owner sees
them. Then change something through the space (a Board button with space_look's `click`, or one of
its tools) and look again: the card and Board must show the change at once, before the tool answers. Go through the check at the end of the design guide and `miolo-taste/signs.md`, and fix every "no"
before you say anything; look again after the fixes. Compare with the approved mock and name any difference.

space_look takes `tab` (the text of a tab to open), `width` (`phone`, `pane` or `wide`) and `click` (the
text of something to press first), so look at every tab and at the phone width without changing the
module. Never change a module's default tab, or anything else in it, only to look at it. Fix anything
cramped, cut or wrapped one word per line at the phone width without asking.

- **No look, no "ready".** If space_look fails (the window is not open) or does not show every part the
  mock has (a tab, a detail after a click, even with `tab` and `click`), do not say "built", "ready" or
  "done". Ask the owner
  to open Miolo's window, or the part you could not see, and look again.
- If you still cannot see it, your first words to the owner are "I did not check: X, Y", naming each
  part you did not see.

## 6. Hand over only what works

- Say it is ready only when every part reads real data and you have seen every part. If a part cannot
  work yet, or you could not see it, say so plainly and say why.
- Whatever is left for the owner comes as numbered steps, with links and where to click, and an
  offer to do it together now. Never "wait an hour" or "it will fix itself".
- Never end with a space that shows nothing or an account that is not connected.
- End with what the owner can do now in the space, in two or three lines, and the line "Not asked by
  you, proposed by me: X, Y" when there was anything. Then offer the todos you kept for after.

## Connecting a phone

When the owner asks how to use Miolo on their phone, this is not a space: answer in plain words, in
numbered steps, and build nothing.

1. Miolo reaches the phone through Tailscale, a free private network between their own devices. Install
   it on this computer and on the phone, and sign in to both with the same account.
2. On the computer, open Settings › Phone and press "Connect a phone". A code appears.
3. Point the phone's camera at the code and open the link. In the browser's share menu, choose Add to
   Home Screen: Miolo then opens like an app, at home and away.

If it does not open away from home: Tailscale must be on in both, with the same account, and the computer
awake. A lost phone is removed in Settings › Phone, which locks it out at once.
