import { useCallback, useEffect, useRef, useState } from 'react'
import { gameAction, OnlineGame, supabase } from '../services/supabase'
export function useOnlineGame(id: string | null, userId: string | undefined) {
    const [game, setGame] = useState<OnlineGame | null>(null)
    const [connection, setConnection] = useState('Connecting…')
    const [snapshotError, setSnapshotError] = useState('')
    const [moveError, setMoveError] = useState('')
    const [pending, setPending] = useState(false)
    const busy = useRef(false)
    const refreshCurrent = useRef<(() => Promise<void>) | null>(null)
    const activeId = useRef(id)
    activeId.current = userId ? id : null
    const accept = useCallback((next: OnlineGame) => {
        if (next.id !== activeId.current) return
        setGame(current => current?.id === next.id && current.version > next.version ? current : next)
    }, [])
    useEffect(() => {
        setGame(null); setSnapshotError(''); setMoveError('')
        if (!id || !userId || !supabase) return
        let active = true
        let issued = 0, settled = 0
        const refresh = async () => {
            const sequence = ++issued
            const { data, error } = await supabase!.from('games').select('*').eq('id', id).single()
            if (!active) return
            // A delayed response must not replace the availability status established by a newer read.
            if (sequence >= settled) {
                settled = sequence
                setSnapshotError(error ? 'This game is unavailable or you have not joined it.' : '')
            }
            // The existing version guard still handles snapshots arriving out of order.
            if (!error) accept(data as OnlineGame)
        }
        refreshCurrent.current = refresh
        const channel = supabase.channel(`game:${id}`).on('postgres_changes', {
            event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}`,
        }, payload => { if (active) accept(payload.new as OnlineGame) }).on('system', {}, payload => {
            // PostgreSQL subscription readiness can lag the websocket join.
            if (active && payload.status === 'ok') void refresh()
        }).subscribe(status => {
            if (!active) return
            setConnection(status === 'SUBSCRIBED' ? 'Connected' : 'Reconnecting…')
            if (status === 'SUBSCRIBED') void refresh()
        })
        void refresh()
        const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
        window.addEventListener('online', refresh)
        document.addEventListener('visibilitychange', onVisible)
        return () => {
            active = false; refreshCurrent.current = null; void supabase!.removeChannel(channel)
            window.removeEventListener('online', refresh)
            document.removeEventListener('visibilitychange', onVisible)
        }
    }, [id, userId, accept])
    const move = async (from: string, to: string, promotion = 'q') => {
        if (!game || busy.current) return
        busy.current = true; setPending(true); setMoveError('')
        try { accept(await gameAction('move', { id: game.id, version: game.version, from, to, promotion })) }
        catch (e) {
            if (activeId.current === game.id) {
                setMoveError(e instanceof Error ? e.message : 'Move could not be saved.')
                await refreshCurrent.current?.()
            }
        } finally { busy.current = false; setPending(false) }
    }
    return { game, connection, error: moveError || snapshotError, pending, move }
}
