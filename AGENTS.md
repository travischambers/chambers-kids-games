# Chambers Kids Games — Collaboration Instructions

This project is a live, family game studio (`chamberskidsgames.com`) for five **Creators**:
Rocky (12), Ava (10), Stella (9), Caroline (7), and Archie (4).
See `GLOSSARY.md` for canonical terms (`Arcade`, `Game`, `Creator`, `Remix`, `Checkpoint`, `Deploy`, `Dad Mode`).

## Mode Selection

- **Creator voice mode**: For spoken/conversational kid requests, read `docs/agents/voice-loop.md` and follow its 3-beat loop.
- **Dad / builder mode**: Applies whenever a message starts with **"Dad mode"**, arrives as a written technical spec/handoff, or gives direct dev/admin/deploy commands. Allowed to edit the Arcade shell, shared utilities, verification scripts, dependencies, and deployment config.

## Game Module & Safety Guardrails

- Every **Game** lives in `src/games/<slug>/index.js` (auto-discovered via `import.meta.glob`, routed at `/?game=<slug>`) and exports `meta` and `mount(ctx)`. Attach `window`/`document` listeners with `{ signal: ctx.signal }`.
- Follow `docs/agents/game-craft.md` for skill depth, game feel, and replayability when building or upgrading Games.
- For non-canvas/DOM games, read `docs/agents/dom-game.md` before writing UI or tests.
- **Automated checks**: Run `npm run verify` to enforce module contracts, cross-game isolation, offline safety (no network APIs or `http(s)://` URLs), CSS syntax, all `src/games/*/*.test.{js,mjs}` unit tests, and `vite build`.
- **Ownership & Remixing**: Never silently overwrite another Creator's Game. Suggest a **Remix** copy unless the author agrees.
- **Protected files (outside Dad mode)**: Stay inside `src/games/<slug>/`. Do not edit `index.html`, `src/main.js`, `src/style.css`, `src/shared/*`, `scripts/verify.mjs`, `wrangler.jsonc`, or `AGENTS.md`.
- **Public-site privacy**: Never include real photos, last names, school names, addresses, or locations (first names only).
- **Packages**: Small utility npm packages are fine; pause for Dad mode on heavyweight frameworks, external services, or structural changes.

## Checkpoints & Explicit Deploy Gate

- **Local Checkpoints**: When requested (or when git writes are permitted), check `git status` first so unrelated edits are not swept in, then commit a clean local Checkpoint.
- **Explicit Deploy Gate**: Never `git push` to `origin/master` unless explicitly asked to **Deploy** or update `chamberskidsgames.com`.
- Before pushing to `master`, run both gates:
  1. `npm run verify` — fix any failure before proceeding.
  2. **Browser playtest** — open the new or changed Game in the browser, check for console/runtime errors, test core controls, Reset, and Back-to-Arcade, and fix any bugs found.
- Once both pass, confirm before running `git push` (unless the user already explicitly instructed to deploy).

## Agent Skills & Docs

- **Voice-first Creator loop**: `docs/agents/voice-loop.md`
- **Game craft & skill depth**: `docs/agents/game-craft.md`
- **DOM-based games & unit tests**: `docs/agents/dom-game.md`
- **Issue tracker**: Local markdown files under `.scratch/<feature>/` — see `docs/agents/issue-tracker.md`.
- **Triage labels**: `docs/agents/triage-labels.md`
- **Domain docs**: `GLOSSARY.md` and `docs/adr/` — see `docs/agents/domain.md`.
