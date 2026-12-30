import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
export function useStockfishWorker(fen: string, positionCommand: string, difficulty: number, playerColor: string, enabled: boolean, onMove: (move: { from: string; to: string; promotion?: string }) => void) {
    const callback = useRef(onMove)
    callback.current = onMove
    const [error, setError] = useState('')
    const [thinking, setThinking] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const retry = () => { setError(''); setAttempt(value => value + 1) }
    useEffect(() => {
        setError(''); setThinking(false)
        const position = new Chess(fen)
        if (!enabled || position.turn() === playerColor || position.isGameOver()) return
        if (!window.Worker || !window.crossOriginIsolated) {
            setError('The chess engine could not start. Reload this page in a supported browser.')
            return
        }
        // Each worker belongs to one position; reset/undo invalidate all its replies.
        let worker: Worker
        try { worker = new Worker('/stockfish/stockfish.js') }
        catch { setError('The chess engine failed to load. Retry to keep playing.'); return }
        let active = true
        setThinking(true)
        const fail = (message: string) => {
            if (!active) return
            active = false; window.clearTimeout(timeout); worker.terminate(); setThinking(false); setError(message)
        }
        const timeout = window.setTimeout(() => fail('The engine took too long. Retry to keep playing.'), 30000)
        worker.onerror = () => fail('The chess engine failed to load. Retry to keep playing.')
        worker.onmessage = ({ data }) => {
            if (!active || typeof data !== 'string') return
            const response = data.trim()
            if (response === 'uciok') {
                worker.postMessage(`setoption name Skill Level value ${difficulty}`)
                worker.postMessage('isready')
            } else if (response === 'readyok') {
                worker.postMessage(positionCommand)
                worker.postMessage('go depth 8')
            } else if (/^bestmove(?:\s|$)/.test(response)) {
                // The engine may fail or return a reply for a different position. Do
                // not leave the game waiting forever, or silently default a promotion.
                const best = /^bestmove\s+([a-h][1-8])([a-h][1-8])([qrbn])?(?:\s+ponder\s+[a-h][1-8][a-h][1-8][qrbn]?)?$/.exec(response)
                const legal = best && position.moves({ verbose: true }).find(move =>
                    move.from === best[1] && move.to === best[2] && move.promotion === best[3])
                if (!legal) {
                    fail('The engine returned an invalid move. Retry to keep playing.')
                    return
                }
                active = false; window.clearTimeout(timeout); setThinking(false)
                worker.terminate()
                callback.current({ from: legal.from, to: legal.to, promotion: legal.promotion })
            }
        }
        worker.postMessage('uci')
        return () => { active = false; window.clearTimeout(timeout); worker.terminate() }
    }, [fen, positionCommand, difficulty, playerColor, enabled, attempt])
    return { error, thinking, retry: window.Worker && window.crossOriginIsolated ? retry : undefined }
}
