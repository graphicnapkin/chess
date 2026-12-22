import React, { useEffect, useRef } from 'react'

const choices = [['q', 'Queen'], ['r', 'Rook'], ['b', 'Bishop'], ['n', 'Knight']] as const

export default function PromotionDialog({ onChoose, onCancel }: {
    onChoose: (piece: typeof choices[number][0]) => void
    onCancel: () => void
}) {
    const ref = useRef<HTMLDialogElement>(null)
    useEffect(() => {
        const dialog = ref.current
        if (!dialog) return
        dialog.showModal()
        dialog.querySelector('button')?.focus()
        return () => { dialog.close() }
    }, [])

    const cancel = () => { ref.current?.close(); onCancel() }

    return <dialog ref={ref} className="game-result promotion-dialog" aria-labelledby="promotion-heading"
        onCancel={event => { event.preventDefault(); cancel() }}
        onKeyDown={event => {
            if (event.key !== 'Tab') return
            const buttons = event.currentTarget.querySelectorAll('button')
            const first = buttons[0], last = buttons[buttons.length - 1]
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
        }}>
        <h2 id="promotion-heading">Promote pawn</h2>
        <p>Choose the piece your pawn becomes.</p>
        <div className="promotion-choices">{choices.map(([piece, label]) =>
            <button className={piece === 'q' ? 'primary' : undefined} key={piece} onClick={() => onChoose(piece)}>{label}</button>
        )}</div>
        <button className="promotion-cancel" onClick={cancel}>Cancel move</button>
    </dialog>
}
