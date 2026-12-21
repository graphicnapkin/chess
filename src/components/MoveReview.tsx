import React from 'react'
import type { Move } from 'chess.js'

type Props = {
    historyLength: number
    currentPly: number
    move?: Move
    reviewing: boolean
    disabled: boolean
    onChange: (ply: number | null) => void
}

export default function MoveReview({ historyLength, currentPly, move, reviewing, disabled, onChange }: Props) {
    const atStart = currentPly === 0
    const atLatest = currentPly === historyLength
    return <section className="move-review" aria-label="Review moves" tabIndex={0} onKeyDown={event => {
        if (disabled || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        const next = event.key === 'ArrowLeft' && !atStart ? currentPly - 1
            : event.key === 'ArrowRight' && !atLatest ? currentPly + 1
            : event.key === 'Home' && !atStart ? 0
            : event.key === 'End' && reviewing ? null
            : undefined
        if (next === undefined) return
        event.preventDefault()
        onChange(next)
    }}>
        <div className="review-top">
            <div aria-live="polite" aria-atomic="true">
                <strong>{reviewing ? 'Reviewing game' : 'Review moves'}</strong>
                <span>{reviewing ? move ? `Move ${move.before.split(' ')[5]} · ${move.color === 'w' ? 'White' : 'Black'} · ${move.san}` : 'Starting position' : historyLength ? 'Latest position' : 'Available after the first move'}</span>
            </div>
            <button onClick={() => onChange(null)} disabled={disabled || !reviewing}>Return to latest</button>
        </div>
        <div className="review-controls">
            <button onClick={() => onChange(0)} disabled={disabled || atStart} aria-label="Starting position">«</button>
            <button onClick={() => onChange(currentPly - 1)} disabled={disabled || atStart} aria-label="Previous move">‹</button>
            <button onClick={() => onChange(currentPly + 1)} disabled={disabled || atLatest} aria-label="Next move">›</button>
        </div>
    </section>
}
