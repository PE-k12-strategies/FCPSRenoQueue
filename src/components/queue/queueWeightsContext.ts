import { createContext, useContext } from 'react'
import {
  defaultQueueMetricWeights,
  defaultQueueSubMetricWeights,
  type QueueMetricId,
  type QueueMetricWeights,
  type QueueSubMetricId,
  type QueueSubMetricWeights,
} from '../../config/queueMetrics'
import type { QueueWeightSavePhase } from '../../hooks/useSavedQueueWeights'

export type QueueWeightsValue = {
  weights: QueueMetricWeights
  subWeights: QueueSubMetricWeights
  phase: QueueWeightSavePhase
  message: string | null
  loaded: boolean
  setWeight: (id: QueueMetricId, value: number) => void
  setSubWeight: (
    parent: 'facilitiesCondition' | 'facilitiesSuitability',
    id: QueueSubMetricId,
    value: number,
  ) => void
  retry: () => void
}

export const idleQueueWeights: QueueWeightsValue = {
  weights: defaultQueueMetricWeights,
  subWeights: defaultQueueSubMetricWeights,
  phase: 'ready',
  message: null,
  loaded: true,
  setWeight: () => {},
  setSubWeight: () => {},
  retry: () => {},
}

export const QueueWeightsContext = createContext<QueueWeightsValue | null>(null)

export function useQueueWeights(): QueueWeightsValue {
  const value = useContext(QueueWeightsContext)
  if (!value) {
    throw new Error('useQueueWeights must be used inside QueueWeightsProvider')
  }
  return value
}
