# RESUME: paste this after any interruption (usage limit, crash, /clear, new day)

You are resuming work on the code-hvs.com portfolio. A previous session may have been cut off mid-task. Your job is to rebuild context **from files and git only** (don't trust memory of earlier conversation) and continue safely.

## Step 1: Rebuild context (read-only; change nothing yet)
1. Read `CLAUDE.md` fully. Its rules are binding.
2. Read `docs/PROGRESS.md` fully. Note the current phase, the task board, the last session-log lines and "Next step".
3. Open the current phase's prompt file: `prompts/<current-phase>.md`. That phase's tasks and acceptance criteria are the plan you are executing.
4. Read only the `docs/PROJECT_BRIEF.md` sections that phase prompt references.
5. Run:
   ```
   git status
   git log --oneline -15
   git stash list
   git tag --list "phase-*"
   ```

## Step 2: Detect and classify the interruption
Decide which case applies:
- **A. Clean:** no `IN PROGRESS` task, clean tree. Continue with the next TODO task.
- **B. Interrupted mid-task:** a task is `IN PROGRESS` and the tree is dirty. Run `git diff --stat` and `git diff`. Judge whether the partial work is coherent:
  - If it is coherent and close to done, finish it, run `npm run verify` and commit.
  - If it is broken or unclear, run `git stash push -m "interrupted <task>"`, redo the task from scratch and note the stash in PROGRESS.
- **C. Committed but not logged:** a task is `IN PROGRESS`, the tree is clean, and the latest commit matches that task. Mark it DONE with that hash and continue.
- **D. Inconsistent:** PROGRESS and git disagree in another way. Trust git, repair PROGRESS and explain what you changed.

## Step 3: Health check
Run `npm run verify` (skip this if phase 01 hasn't created it yet). If it fails, fixing it is your first task.

## Step 4: Report, then continue
Print a **Resume Report**:
```
Phase: NN-name        Case: A/B/C/D
Last DONE task: T#  (hash)
Recovered/stashed: …
Verify: pass/fail
Next task: T# — title
Remaining in phase: T#, T#, …
```
Then add a session-log line `RESUMED` to PROGRESS.md and **continue executing the phase prompt's tasks in order**, following CLAUDE.md §1.2 for every task (mark IN PROGRESS → work → verify → commit → mark DONE).

If the current phase is complete (`PHASE NN COMPLETE` is written and the tag exists), don't start the next phase. Tell me it's done and which prompt file to paste next.
