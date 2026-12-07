---
name: miolo-root-cause
description: Find the root cause of a Miolo bug before changing code — reproduce it, trace it to the line, prove it, then fix the cause instead of the symptom. Use when something in Miolo is broken, crashes, behaves differently on macOS and Windows, or a fix did not hold.
---

# Root cause

No fix before the cause is proven.

1. **Reproduce.** Get the exact failing command, input and output. Write the steps down. On a
   Windows-only failure, use the Windows CI run (`gh run view --log-failed`) and its artifacts; never
   guess from macOS.
2. **Shrink.** Remove everything that is not needed to fail: the smallest command, config or module
   that still breaks.
3. **Trace.** Follow the value from where it is right to where it is wrong: service, core, module
   part, window. Read library source (pi, Electrobun, Bun) when the bug crosses into it; do not assume
   its behaviour. Check `git log -p` on the lines involved.
4. **Name the cause** in one sentence: the invariant that should hold, the line that breaks it, and why.
5. **Prove it.** A small script or command that fails because of that line and passes once it
   changes. Run it outside the repository when it is throwaway.
6. **Fix the cause**, the smallest change that restores the invariant. Then search for the same shape
   elsewhere (`rg`) and fix the class, not one example.
7. **Verify** with the reproduction from step 1 and `miolo-green`.

Report: the cause sentence, the proof (command and output), the fix, and what else had the same
shape. If the cause stays unproven, say so; never ship a guess as a fix.
