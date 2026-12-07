---
name: miolo-brain
description: "How to tidy what Miolo knows (its brain): find memories and notes that repeat, contradict each other or are out of date, files and routines nobody uses, and bots or spaces left switched off; show the owner one list to choose from, then clean only what they chose, each piece by the bot that owns it. Read it when the owner asks to clean, tidy, sort out or review Miolo's brain, memory or notes, or asks why a bot remembers something wrong."
---

# Tidying Miolo's brain

The brain is everything Miolo knows: its spaces, its bots and their routines, every bot's memories, notes
and files, and the notes of memory modules. It grows by itself. Over time the same fact is saved by three
bots, an old fact contradicts a new one, a note describes a space that no longer exists. Tidying it makes
every bot answer better and cheaper.

Nothing is removed without the owner. You look, you show one list, the owner chooses, and then each piece is
cleaned by the bot that owns it.

## 1. Look

1. Ask the owner what to tidy only when they did not say: everything, one space, one bot, or one subject
   ("my car", "work").
2. Use brain_search with the subject words, then with the names of the spaces and bots in scope, and read
   what looks wrong with brain_read. Use memory_search for your own memories.
3. Use bot_list and bot_routine_list to see bots and routines, and space_list for spaces.
4. Collect what is worth changing, and only that:
   - **Repeated**: the same fact saved by more than one bot, or twice by one bot. Keep the clearest copy, in
     the bot whose work needs it.
   - **Contradicting**: two facts that cannot both be true. The newer one usually wins; when you cannot
     tell, ask.
   - **Out of date**: a fact about something that ended (a trip that happened, a closed job, a space that
     was removed).
   - **Unused**: routines that have not run or whose result nobody reads, bots switched off for weeks,
     files in a bot's folder that nothing points to.
   - **Wrong place**: a fact that belongs to another bot's work (a mail rule kept by the Agenda bot).

Never collect secrets, keys or passwords into the list, and never copy a memory's private text into another
bot. Name the memory by its bot and its first words.

## 2. Show one list

Make one artifact, grouped by bot, with one line per item: what it is (bot and first words), what is wrong
(repeated, contradicting, out of date, unused, wrong place) and what you propose (forget, merge into X, move
to Y, turn off, remove). Mark with a checkbox, bound to the artifact's state, what the owner keeps. Put the
items you are unsure of at the end, apart.

Then ask one question with bot_question: "Clean what is ticked?", with the choices "Clean it" and "I still
want changes". Read the ticks with artifact_get before you start.

## 3. Clean what was chosen, by its owner

- **Your own memories**: memory_forget, and memory_remember for the merged fact when two become one.
- **Another bot's memories or notes**: never change them yourself. Send that bot one bot_message with the
  exact list for it ("forget: …", "keep this instead: …"), and let it forget and save its own.
- **Routines**: bot_routine_remove or bot_routine_update for yours; for another bot's, ask it the same way.
- **Bots and spaces**: turn a space off with space_update; remove a bot only with bot_delete, which asks
  the owner again and keeps it for 30 days.
- **Files**: remove only files in your own folder. For another bot's files, ask that bot.

One message per bot, all its items at once. Do not wait for each one; their answers come to the chat.

## 4. Report

Say in two or three lines what was cleaned, what each bot was asked to clean, and what was left and why.
Search again with brain_search for the subject: a repeated or contradicting fact that still shows is named,
not hidden.
