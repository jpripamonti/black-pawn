# Black Pawn — agent notes

Browser chess trainer (no server, Stockfish WebAssembly, GitHub Pages). Purpose: learn chess from your own
mistakes and from grandmaster positions, gamified (points, levels, spaced-repetition notebook).
README.md covers features and layout; this file only holds what the code does not tell you.

## Commands

- `npm start`: serves the deploy files on http://127.0.0.1:5010.
- `npm test`: smoke checks plus every unit/integration test; takes about 25 s (one process per processor).
- Browser checks: `NODE_PATH=$(npm root -g) node scripts/e2e/<script>.js` (if its browser is missing, set `LUDUS_CHROMIUM` to one in `~/Library/Caches/ms-playwright`; Playwright is installed globally,
  not a dependency). Not part of `npm test`.
- After editing any deployed file (`js/`, `css/`, `assets/`, `vendor/`, `app.js`, `styles.css`, `config.js`,
  `manifest.json`, `sw.js`, `index.html`) run `node scripts/generate-version.js`, or CI fails on the stale hash.
- iPhone app: `node scripts/build-ios.js` after any web change, then build `ios/App/App.xcodeproj` (scheme `App`).
- Android app: `node scripts/build-android.js` after any web change, then `./gradlew assembleDebug` in `android/` with Java 21 or newer (`docs/ANDROID_APP.md`).

## Where things live

- Opening names: `data/openings/*.tsv` (Lichess chess-openings, CC0) -> `node scripts/build-openings.js` -> `js/data/openings.data.js`;
  `scripts/tests/openings.test.js` fails when the generated file is stale.
- Ideas behind the opening lines: `data/openings/ideas/*.json` (es/en, moves as `[Nf3]`) -> `node scripts/dev/check-ideas.js`, then the same build.
- Opening theory short list: `data/openings/theory.json` (lines the dataset lacks go in `data/openings/own.tsv`); after changing it run that build and `node scripts/dev/check-theory-lines.js` (Stockfish; only the new lines, `--all` for every one).

- Daily challenge (mistakes of well-known players): `data/daily/positions.json`, append-only because its order is the calendar -> `node scripts/build-daily.js`; `docs/DAILY_DATA.md`.
- Design and contracts: `docs/ARCHITECTURE.md`; scoring: `docs/SCORING.md`; classic games data:
  `docs/CLASSICS_DATA.md`; Google sign-in setup: `docs/GOOGLE_SIGNIN.md`; iPhone app: `docs/IOS_APP.md`; Android app: `docs/ANDROID_APP.md`; App Store text: `docs/APP_STORE.md`; Google Play text, forms and pictures: `docs/GOOGLE_PLAY.md`; privacy policy: `privacy.html`; help and contact: `support.html` (its address is `supportEmail` in `config.js`).
- Translations: `data/i18n/<lang>/` -> `node scripts/build-lang.js` -> `js/lang/<lang>.js`; terms, rules and steps in `docs/TRANSLATIONS.md`.
- App skills: `.claude/skills/capacitor-*` and `safe-area-handling` (Cap-go/capgo-skills, MIT, commit `1adb2f1`, read in full before installing; text only). They assume an
  npm Capacitor project: skip their `npx cap`/`npm` commands (this one uses Swift Package Manager). Pinch zoom stays on here, against their advice.
- Open work: `PENDING.md`. Known unfixed findings: `docs/KNOWN_ISSUES.md`. Old audit reports: `docs/reports/`.

## Rules

- The app is called Black Pawn (first name: Ludus Scaccorum). Internal ids keep `ludus` (the `Ludus` namespace, storage keys,
  caches, the `app` field of progress files): renaming them would lose people's progress. The repository and the web address are `black-pawn`
  since 2026-12-27; web progress belongs to jpripamonti.github.io, so moving to another domain would lose it.
- Solo project: commit straight to `main`. Pushing `main` deploys to GitHub Pages, so push only verified work.
- `ios/native.js` is the page's side of both apps: what differs on Android goes in `android/host.js`, never in an `if`.
- Texts for people call the authors of the daily mistakes "jugadores conocidos" / "well-known players", never "streamers"; it covers the classic games too, so the app teaches "from your mistakes and from the games of well-known players" (owner's choice).
- UI copy is written in es and en in the code: change both together, then translate what changed into pt, fr, de, it and ru (`docs/TRANSLATIONS.md`); `npm test` fails until all five are complete.
- A text that mentions the browser, a tab, the page or Google needs its iPhone wording in `ios/texts.js`; the Android one is made from it, with exceptions in `android/texts.js` (tests check both).
- In browser checks, wait for the focus or the scroll to arrive (`waitForFunction`); never read it right after the key press.
- Lichess answers 404 to game downloads that come from robots (`curl`, headless Chrome). That says nothing about the account or
  the app: check real downloads in the iPhone app or a normal browser.
- Learning from errors: when you find a bug, note it only in `PENDING.md`; then turn it into a test, a code
  validation, or a one-line rule in this file, and delete the note.
