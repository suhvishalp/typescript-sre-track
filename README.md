# TypeScript for Site Reliability Engineers · participant repo

Two days, eight 90-minute modules. You'll learn TypeScript the way an SRE uses it: to automate operational tasks, build command-line tools and health checks, call APIs and cloud services, process logs and metrics, write infrastructure as code, and build automation that stays reliable when its dependencies don't.

**Case study.** Every module adds a piece to an on-call toolkit for a small fleet of three services: `checkout-api`, `inventory-api` and `payments-api`. Their SLO is 99.9% availability with p95 latency under 300 ms. Everything runs on your machine; you don't need a cloud account.

**Before the first day,** follow the [setup guide](SETUP.md). You should be comfortable in a terminal and with at least one scripting language. You don't need any JavaScript experience. Bring one piece of operational toil you'd like to automate.

## How each module works

```
sessions/04-async/
├── README.md        lab brief: goal, steps, commands, "you're done when", hints
├── NOTES.md         study notes, with the code of every code-along step
├── walkthrough/     code-along starters you type into with the trainer
├── src/             the lab you complete in pairs
└── lab.test.ts      acceptance checks for the lab
```

1. **Code along.** The trainer explains a concept and types the code; you type it into the matching `walkthrough/` file. `STEP` comments tell you what to write. `TRY` lines are experiments: uncomment one, observe what happens, then comment it out again.
2. **Lab.** In pairs, complete the tasks in the module's `README.md` by editing `src/`. One person drives, one navigates; swap halfway.
3. **Check.** Run the module's tests and the type check. Green means done.

If you fall behind during a code-along, copy that step's code from the module's `NOTES.md` and carry on.

## Commands

Run every command from this repo's root folder. Change `01` to any module number.

```sh
npm run lab -- 01 walk        # list the code-along steps for module 01
npm run lab -- 01 walk 2      # run code-along step 2
npm run lab -- 01 demo        # run the lab demo (src/demo.ts)
npm run lab -- 01 test        # run the lab's acceptance checks
npm run typecheck             # type-check the whole repo (silent means green)
npm run lint                  # lint every module
npm run build                 # emit JavaScript and source maps to dist/
npm run mock                  # Module 05: local mock status API on port 4020
```

The bare `npm test` runs every module's checks at once. It turns green as you finish the labs.

## Schedule

| Day | Time | Module | Lab brief | Study notes |
| --- | --- | --- | --- | --- |
| 1 | 09:00–10:30 | 01 · JavaScript fundamentals | [README](sessions/01-js-fundamentals/README.md) | [NOTES](sessions/01-js-fundamentals/NOTES.md) |
| 1 | 10:45–12:15 | 02 · TypeScript fundamentals | [README](sessions/02-ts-fundamentals/README.md) | [NOTES](sessions/02-ts-fundamentals/NOTES.md) |
| 1 | 13:00–14:30 | 03 · Node.js runtime | [README](sessions/03-node-runtime/README.md) | [NOTES](sessions/03-node-runtime/NOTES.md) |
| 1 | 14:45–16:15 | 04 · Asynchronous programming | [README](sessions/04-async/README.md) | [NOTES](sessions/04-async/NOTES.md) |
| 2 | 09:00–10:30 | 05 · API and system integration | [README](sessions/05-api-integration/README.md) | [NOTES](sessions/05-api-integration/NOTES.md) |
| 2 | 10:45–12:15 | 06 · Reliability engineering | [README](sessions/06-reliability/README.md) | [NOTES](sessions/06-reliability/NOTES.md) |
| 2 | 13:00–14:30 | 07 · Testing and observability | [README](sessions/07-testing-observability/README.md) | [NOTES](sessions/07-testing-observability/NOTES.md) |
| 2 | 14:45–16:15 | 08 · Infrastructure and DevOps | [README](sessions/08-infra-devops/README.md) | [NOTES](sessions/08-infra-devops/NOTES.md) |

Breaks run 10:30–10:45 and 14:30–14:45, with lunch 12:15–13:00.

## Keeping your work

Work on your own branch so you can always compare with the starters:

```sh
git switch -c my-work
git add -A && git commit -m "Module 01 lab"
```

To see what you changed in a module: `git diff main -- sessions/01-js-fundamentals`. To reset one file to its starter: `git restore --source main -- <path>`.
