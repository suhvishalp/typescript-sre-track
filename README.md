# TypeScript for Site Reliability Engineers · participant repo

Three days, twelve 90-minute sessions. You'll learn **TypeScript**: how the compiler works, how to configure it, and how to use the type system to write tools that fail at your desk instead of at 3 a.m. Every example comes from on-call work: health checks, logs, SLOs, incidents, alert webhooks and status APIs.

**Case study.** You're on call for a small fleet of three services: `checkout-api`, `inventory-api` and `payments-api`. Their SLO is 99.9% availability with p95 latency under 300 ms. Every session adds a typed tool to your on-call toolkit, ending with an `opsctl` CLI that creates, lists and updates incidents. Everything runs on your machine; you don't need a cloud account.

**Before the first day,** follow the [setup guide](SETUP.md). You should be comfortable in a terminal and with at least one scripting or programming language. You don't need any TypeScript experience. Bring one piece of operational toil you'd like to automate.

## How each session works

```
sessions/01-setup/
├── README.md        lab brief: goal, steps, commands, "you're done when", hints
├── NOTES.md         study notes, with the code of every code-along step
├── walkthrough/     code-along starters you work in with the trainer
├── src/ or workspace/   the lab you complete in pairs
└── lab.test.ts      acceptance tests for the lab
```

1. **Code along.** The trainer explains a concept and types the code; you do the same in the matching `walkthrough/` file. `STEP` comments tell you what to do. `TRY` lines are experiments: uncomment one, see what happens, then comment it out again.
2. **Lab.** In pairs, complete the tasks in the session's `README.md`. One person drives, one navigates; swap halfway.
3. **Check.** Run the session's tests and the type check. Green means done.

If you fall behind during a code-along, copy that step's code from the session's `NOTES.md` and carry on.

## Commands

Run every command from this repo's root folder unless a lab says otherwise. Change `01` to any session number.

```sh
npm run lab -- 01 walk        # list the code-along steps for session 01
npm run lab -- 01 walk 2      # run code-along step 2
npm run lab -- 01 test        # run the lab's acceptance tests
npm run typecheck             # type-check the whole repo (no output means no errors)
npm run lint                  # lint every session
npm run build                 # emit JavaScript and source maps to dist/
```

The bare `npm test` runs every session's tests at once. It turns green as you finish the labs.

## Schedule

### Day 1 · TypeScript foundations

| Time | Session | Lab brief | Study notes |
| --- | --- | --- | --- |
| 09:00–10:30 | 01 · TypeScript architecture and setup | [README](sessions/01-setup/README.md) | [NOTES](sessions/01-setup/NOTES.md) |
| 10:30–10:45 | *Break* | | |
| 10:45–12:15 | 02 · Compiler configuration and basic typing | [README](sessions/02-compiler-basics/README.md) | [NOTES](sessions/02-compiler-basics/NOTES.md) |
| 12:15–13:00 | *Lunch* | | |
| 13:00–14:30 | 03 · Functions and data contracts | [README](sessions/03-functions-contracts/README.md) | [NOTES](sessions/03-functions-contracts/NOTES.md) |
| 14:30–14:45 | *Break* | | |
| 14:45–16:15 | 04 · Union types and safe narrowing | [README](sessions/04-unions-narrowing/README.md) | [NOTES](sessions/04-unions-narrowing/NOTES.md) |

### Day 2 · Interop, consolidation and reusable types

| Time | Session | Lab brief | Study notes |
| --- | --- | --- | --- |
| 09:00–10:30 | 05 · Modern JS interoperability | [README](sessions/05-modules-interop/README.md) | [NOTES](sessions/05-modules-interop/NOTES.md) |
| 10:30–10:45 | *Break* | | |
| 10:45–12:15 | 06 · Foundations workshop and review | [README](sessions/06-foundations-workshop/README.md) | [NOTES](sessions/06-foundations-workshop/NOTES.md) |
| 12:15–13:00 | *Lunch* | | |
| 13:00–14:30 | 07 · Generic abstractions | [README](sessions/07-generics/README.md) | [NOTES](sessions/07-generics/NOTES.md) |
| 14:30–14:45 | *Break* | | |
| 14:45–16:15 | 08 · Advanced type transformation | [README](sessions/08-type-transforms/README.md) | [NOTES](sessions/08-type-transforms/NOTES.md) |

### Day 3 · Applied TypeScript

| Time | Session | Lab brief | Study notes |
| --- | --- | --- | --- |
| 09:00–10:30 | 09 · Classes and application architecture | [README](sessions/09-classes-architecture/README.md) | [NOTES](sessions/09-classes-architecture/NOTES.md) |
| 10:30–10:45 | *Break* | | |
| 10:45–12:15 | 10 · Async TypeScript and HTTP | [README](sessions/10-async-http/README.md) | [NOTES](sessions/10-async-http/NOTES.md) |
| 12:15–13:00 | *Lunch* | | |
| 13:00–14:30 | 11 · Runtime validation and defensive design | [README](sessions/11-runtime-validation/README.md) | [NOTES](sessions/11-runtime-validation/NOTES.md) |
| 14:30–14:45 | *Break* | | |
| 14:45–16:15 | 12 · Application integration workshop | [README](sessions/12-integration-workshop/README.md) | [NOTES](sessions/12-integration-workshop/NOTES.md) |

## Keeping your work

Work on your own branch so you can always compare with the starters:

```sh
git switch -c my-work
git add -A && git commit -m "Session 01 lab"
```

To see what you changed in a session: `git diff main -- sessions/01-setup`. To reset one file to its starter: `git restore --source main -- <path>`.
