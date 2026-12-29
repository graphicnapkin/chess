# Chess architecture

A browser chessboard for local computer games and authenticated invitation multiplayer.

The chess engine runs in each player’s browser. The frontend and engine assets must first load (from Vercel or a local build); computer play needs no hosted game backend or AI API. Hosted Supabase is needed for online games and sign-in.

![Chess component and data-flow diagram](overview.svg)

[PNG image](overview.png) · [Editable Mermaid source](overview.mmd)

Arrows show requests or data movement; replies return along the same route. Boxes grouped as local or hosted show where work runs. Authentication boundaries are labeled where present.

## Component roles

| Component | Role | Learn more |
| --- | --- | --- |
| Browser interface and chess.js | Display the board, enforce local rules and preserve local game history. | [Reference](../../src/) |
| Stockfish | Runs in a browser worker; computer games use no hosted AI API. | [Reference](https://stockfishchess.org/) |
| Vercel | Serves the built frontend and engine assets. | [Reference](https://vercel.com/docs) |
| Supabase Auth | Supports full-page PKCE sign-in through Google or GitHub when configured. | [Reference](https://supabase.com/docs/guides/auth) |
| Edge Function and Postgres | Verify identity and moves, then commit using transaction and version checks. | [Reference](../../supabase/) |
| Realtime | Delivers game changes; database policies restrict reads to participants. | [Reference](https://supabase.com/docs/guides/realtime) |

## Boundaries and limitations

Signing in alone does not grant access to every game. The function checks each bearer token and assigns seats; restricted database operations and participant policies protect game state. Free service quotas can interrupt online play. The maintained game backend is contained in this repository. See the [technical architecture](../ARCHITECTURE.md) for storage limits and the [setup guide](../SETUP.md) for configuration.

## Source evidence

The diagrams were prepared on 2026-10-04. Reviewed again on 2026-12-22 against local candidate `334b107f` (the same component boundaries). This is a source/configuration review, not a fresh deployment or hosted provider health test. Provider references explain component roles; they are not owner administration links.

- [src/hooks/useAuth.ts](../../src/hooks/useAuth.ts)
- [src/hooks/useChessGame.tsx](../../src/hooks/useChessGame.tsx)
- [src/hooks/useStockfishWorker.tsx](../../src/hooks/useStockfishWorker.tsx)
- [src/hooks/useOnlineGame.ts](../../src/hooks/useOnlineGame.ts)
- [supabase/functions/game/index.ts](../../supabase/functions/game/index.ts)
- [supabase/migrations](../../supabase/migrations)
- [vercel.json](../../vercel.json)

## Regenerate the diagram

The [Mermaid source](overview.mmd) is authoritative; the SVG and PNG render the same view. To regenerate with Mermaid CLI 12, use [the saved renderer configuration](mermaid.config.json): `mmdc -i overview.mmd -o overview.svg -c mermaid.config.json -b white` and repeat with `-o overview.png -s 2`. The configuration uses a light theme, Arial at 20 px, classic shapes and portable SVG text. Images should be inspected after changes for complete labels and legible type. Machine addresses, account identifiers, credentials and deployment-specific recovery details are intentionally omitted.
