# Roadmap and handoff

## Implemented
- Node 24 runtime pins, CI build/test workflow template, Vercel configuration.
- Remove Firebase; local AI works without configuration.
- Preserve Stockfish and cross-origin isolation; retire old isolation service worker.
- Supabase schema, restricted RPCs, Edge Function and frontend adapter.
- PKCE login integration; Google and GitHub providers configured and reported working by the owner.
- Responsive UI, promotion picker, keyboard entry, history and PGN export.
- Local PostgreSQL and actual browser-engine regression coverage.

## Pending external access and verification
- DONE: Supabase CLI authenticated.
- DONE: migration and function deployed to mtcibrvwekegkvcjqlwf.
- DONE: local, Vercel Preview, and Production public variables configured.
- DONE: Google and GitHub OAuth clients configured. Google IAM/billing still requires owner verification.
- DONE: two-user hosted gameplay, refresh, Realtime, outsider RLS, direct write/RPC denial, illegal moves, concurrent duplicate rejection and offline reconnect verified. Owner reports social login working on the preview.
- DONE: preview accepted by owner. Production domain configured as https://chess.graphicnapkin.com.

## Later polish
- Worker reuse with explicit cancellation/search IDs if profiling shows startup overhead.
- Replace legacy chessboard component for complete keyboard-board navigation.
- Clocks with server timestamps, resign/draw/rematch, saved game browser.
- Improve bundle size/dependency maintenance and clarify application license.
- No ratings, matchmaking, spectators or paid services in the first release.

## GitHub Actions activation
The release candidate includes `.github/workflows/checks.yml` with pinned actions and synthetic Supabase configuration, running both Chromium and WebKit. It requires no secrets or hosted game mutations. GitHub execution is verified only once the release branch is pushed; local results are recorded below. The historical template `docs/checks.workflow.yml` predates the active candidate.

## Production release evidence — 2026-09-13 (America/New_York)

Release commit `dd66ff3511d393d68509751d54e169c6c67fe6e1` was pushed to main and PR #4 was merged. Vercel deployment `dpl_3VgqXrTVNdxufuorYXszVDY7BLyd` reached READY and served https://chess.graphicnapkin.com with Node 24.

Verified on the custom domain: three real-Stockfish browser tests; two-user hosted multiplayer/Realtime; refresh and reconnect; third-seat and outsider read rejection; direct-write/RPC restrictions; illegal moves; concurrent duplicate rejection. Temporary hosted-test accounts and games were cleaned up. WASM returned HTTP 200 with the required isolation headers.

Google and GitHub authorization endpoints accepted the production return URL and used the expected Supabase callback. The owner reported complete social login working on the preview; a complete social login on the custom domain was left for the owner to confirm. Google IAM/billing was not independently audited. Vercel's error-log query returned no logs, which is not proof of comprehensive monitoring.

This is historical evidence. Recheck live deployment and repository state before future releases.

## UI revision — 2026-09-14

Modernized the portfolio-aligned interface and provider buttons, removed promotional copy, and added links back to graphicnapkin.com. Board themes and piece styles persist locally. Captured pieces use complete, correctly scaled artwork. Piece and font assets are served locally with their license/attribution files.

Game-over dialogs use chess.js history and the player's assigned color to distinguish wins, losses, and draw reasons. Native modal behavior, explicit keyboard focus, board review, result reopening, and local restart are supported. Online games offer board review or a computer game; no online rematch protocol was added.

Verification: production build, seven rule/database/result tests, and eight browser tests passed locally. Browser coverage includes real Stockfish, mobile layouts, preferences, captured artwork, modal keyboard behavior, and simulated signed-in winner/loser seat handling. The simulated online result test intercepts backend requests; it does not claim fresh live multiplayer or social-login verification.

## December 2026 release candidate

The accumulated frontend-only changes include move review, dependency reduction (unused React Router removed), cancellable keyboard-accessible promotion, preservation of computer games on leaving online play, history-aware terminal draw handling, ordered snapshot recovery, engine retry, full validated UCI history replay, and persisted supported difficulty. No backend migration, Auth adapter, isolation-header, worker binary, domain, or environment configuration changes are included.

Release acceptance runs with a synthetic backend and real local Stockfish. A full cross-browser gate found WebKit modal Tab traversal issues and a test harness limitation on mocked HTTP 302. Explicit modal button traversal now preserves keyboard focus; the OAuth fixture navigates through a synthetic HTML redirect instead of a mocked transport redirect. Actual OAuth providers, real hosted multiplayer, and physical Duo remain unverified. Do not use live user data for acceptance.

## Worker reply recovery — December 30 candidate

A worker may return an invalid or malformed `bestmove` instead of crashing or timing out. The local game previously silently ignored an illegal move and the worker stopped, leaving no retry action. Engine replies now require an exact UCI move and a legal match in the searched position; promotion must be explicit and valid. Invalid or absent best moves trigger the existing retry UI without changing the saved PGN. Tests inject malformed replies and retry into real Stockfish, and exercise custom-position underpromotion with a valid UCI ponder suffix. No hosting or backend changes.
