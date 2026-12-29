import { Chess, DEFAULT_POSITION } from 'chess.js'

// History comes from chess.js's validated game, not raw PGN or user input.
export function enginePosition(game: Chess): string {
    const history = game.history({ verbose: true })
    const start = history[0]?.before ?? game.fen()
    const base = start === DEFAULT_POSITION ? 'position startpos' : `position fen ${start}`
    const moves = history.map(move => `${move.from}${move.to}${move.promotion ?? ''}`)
    return moves.length ? `${base} moves ${moves.join(' ')}` : base
}
