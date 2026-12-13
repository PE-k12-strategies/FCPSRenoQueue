import type { ReactNode } from 'react'
import { useSavedQueueWeights } from '../../hooks/useSavedQueueWeights'
import {
  idleQueueWeights,
  QueueWeightsContext,
} from './queueWeightsContext'

function ActiveQueueWeights({
  userId,
  children,
}: {
  userId: string
  children: ReactNode
}) {
  const saved = useSavedQueueWeights(userId)
  return (
    <QueueWeightsContext.Provider value={saved}>
      {children}
    </QueueWeightsContext.Provider>
  )
}

/** One saved-weight store for the sidebar and the queue table. */
export function QueueWeightsProvider({
  userId,
  children,
}: {
  userId: string | null
  children: ReactNode
}) {
  if (!userId) {
    return (
      <QueueWeightsContext.Provider value={idleQueueWeights}>
        {children}
      </QueueWeightsContext.Provider>
    )
  }
  return <ActiveQueueWeights userId={userId}>{children}</ActiveQueueWeights>
}
