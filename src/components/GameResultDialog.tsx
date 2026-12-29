import React, { useEffect, useRef } from 'react'
import { getGameOutcome } from '../gameOutcome'

type Result = NonNullable<ReturnType<typeof getGameOutcome>>

export default function GameResultDialog({ result, playerColor, opponent, online, onNewGame }: {
    result: Result; playerColor: 'w' | 'b'; opponent: string; online: boolean; onNewGame: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null)
    const reviewButton = useRef<HTMLButtonElement>(null)
    const previousOverflow = useRef<string | null>(null)
    const open = () => {
        if (!dialog.current || dialog.current.open) return
        previousOverflow.current = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        dialog.current.showModal()
        reviewButton.current?.focus()
    }
    const restoreScroll = () => {
        if (previousOverflow.current !== null) {
            document.body.style.overflow = previousOverflow.current
            previousOverflow.current = null
        }
    }
    useEffect(() => {
        open()
        return () => { dialog.current?.close(); restoreScroll() }
    }, [])
    const title = result.outcome === 'won' ? 'You won!' : result.outcome === 'lost' ? `${opponent} won` : 'Game drawn'
    const whiteResult = result.winner === null ? '½' : result.winner === 'w' ? '1' : '0'
    const blackResult = result.winner === null ? '½' : result.winner === 'b' ? '1' : '0'
    return <>
        <button className="result-reopen" onClick={open}>View result</button>
        <dialog ref={dialog} className={`game-result result-${result.outcome}`} aria-labelledby="game-result-heading" aria-describedby="game-result-description" onClose={restoreScroll} onKeyDown={event => {
            if (event.key !== 'Tab') return
            const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
            if (!buttons.length) return
            // Safari keyboard navigation may skip buttons; explicitly cycle the modal's controls.
            const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
            const next = current < 0 ? (event.shiftKey ? buttons.length - 1 : 0)
                : (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length
            event.preventDefault()
            buttons[next].focus()
        }}>
            <div className="result-symbol" aria-hidden="true">{result.outcome === 'draw' ? '½' : '♚︎'}</div>
            <h2 id="game-result-heading">{result.heading}</h2>
            <p className="result-title">{title}</p>
            <p id="game-result-description">{result.reason}</p>
            <div className="result-score" aria-label="Final score">
                <div><span>{playerColor === 'w' ? 'You' : opponent}</span><small>White</small><strong>{whiteResult}</strong></div>
                <span className="score-divider" aria-hidden="true">–</span>
                <div><span>{playerColor === 'b' ? 'You' : opponent}</span><small>Black</small><strong>{blackResult}</strong></div>
            </div>
            <div className="result-actions">
                <button className="primary" onClick={onNewGame}>{online ? 'Play the computer' : 'New game'}</button>
                <button ref={reviewButton} onClick={() => dialog.current?.close()}>Review board</button>
            </div>
        </dialog>
    </>
}
