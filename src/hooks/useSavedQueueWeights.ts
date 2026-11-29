import { useCallback, useEffect, useRef, useState } from 'react'
import {
  defaultQueueMetricWeights,
  defaultQueueSubMetricWeights,
  type QueueMetricId,
  type QueueMetricWeights,
  type QueueSubMetricId,
  type QueueSubMetricWeights,
} from '../config/queueMetrics'
import {
  defaultQueueWeights,
  loadQueueWeights,
  queueWeightsKey,
  saveQueueWeights,
  type SavedQueueWeights,
} from '../lib/savedQueueWeights'

export type QueueWeightSavePhase =
  | 'loading'
  | 'ready'
  | 'saving'
  | 'saved'
  | 'error'

function messageFrom(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

export function useSavedQueueWeights(userId: string) {
  const [weights, setWeights] = useState<QueueMetricWeights>(
    defaultQueueMetricWeights,
  )
  const [subWeights, setSubWeights] = useState<QueueSubMetricWeights>(
    defaultQueueSubMetricWeights,
  )
  const [phase, setPhase] = useState<QueueWeightSavePhase>('loading')
  const [message, setMessage] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [loadId, setLoadId] = useState(0)
  const savedKey = useRef<string | null>(null)
  const ready = useRef(false)
  const mounted = useRef(true)
  const writing = useRef(false)
  const queued = useRef<SavedQueueWeights | null>(null)
  const snapshot = useRef<SavedQueueWeights>(defaultQueueWeights())

  const persist = useCallback(
    async (next: SavedQueueWeights, report = true) => {
      queued.current = next
      if (writing.current) return
      writing.current = true
      let failed = false
      try {
        while (queued.current) {
          const pending = queued.current
          queued.current = null
          const key = queueWeightsKey(pending)
          if (key === savedKey.current) continue
          if (report && mounted.current) setPhase('saving')
          await saveQueueWeights(userId, pending)
          savedKey.current = key
          if (
            snapshot.current &&
            queueWeightsKey(snapshot.current) !== savedKey.current
          ) {
            queued.current = snapshot.current
          }
        }
      } catch (error: unknown) {
        failed = true
        if (report && mounted.current) {
          setMessage(messageFrom(error, 'Could not save your weights.'))
          setPhase('error')
        }
      } finally {
        writing.current = false
      }
      if (failed || !report || !mounted.current) return
      setMessage(null)
      setPhase('saved')
    },
    [userId],
  )

  useEffect(() => {
    snapshot.current = { weights, subWeights }
  }, [weights, subWeights])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ready.current = false
    savedKey.current = null
    void loadQueueWeights(userId)
      .then((saved) => {
        if (cancelled) return
        const next = saved ?? defaultQueueWeights()
        savedKey.current = queueWeightsKey(next)
        ready.current = true
        setWeights(next.weights)
        setSubWeights(next.subWeights)
        setMessage(null)
        setLoaded(true)
        setPhase('ready')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        ready.current = false
        setLoaded(false)
        setMessage(messageFrom(error, 'Could not load your saved weights.'))
        setPhase('error')
      })
    return () => {
      cancelled = true
    }
  }, [userId, loadId])

  useEffect(() => {
    if (!ready.current) return
    const next = { weights, subWeights }
    if (queueWeightsKey(next) === savedKey.current) return
    const handle = window.setTimeout(() => {
      void persist(next)
    }, 400)
    return () => window.clearTimeout(handle)
  }, [weights, subWeights, persist])

  useEffect(() => {
    const flush = () => {
      if (!ready.current) return
      const next = snapshot.current
      if (queueWeightsKey(next) === savedKey.current) return
      void persist(next, false)
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [persist])

  const setWeight = (id: QueueMetricId, value: number) => {
    setWeights((current) => ({ ...current, [id]: value }))
    setPhase('saving')
    setMessage(null)
  }

  const setSubWeight = (
    parent: 'facilitiesCondition' | 'facilitiesSuitability',
    id: QueueSubMetricId,
    value: number,
  ) => {
    setSubWeights((current) => ({
      ...current,
      [parent]: {
        ...current[parent],
        [id]: value,
      },
    }))
    setPhase('saving')
    setMessage(null)
  }

  const retry = () => {
    setMessage(null)
    if (!ready.current) {
      setPhase('loading')
      setLoadId((current) => current + 1)
      return
    }
    void persist(snapshot.current)
  }

  return {
    weights,
    subWeights,
    phase,
    message,
    loaded,
    setWeight,
    setSubWeight,
    retry,
  }
}
