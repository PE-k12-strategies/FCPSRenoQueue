import {
  defaultQueueMetricWeights,
  defaultQueueSubMetricWeights,
  type QueueMetricWeights,
  type QueueSubMetricWeights,
} from '../config/queueMetrics'
import { getSupabase } from './supabaseClient'

export type SavedQueueWeights = {
  weights: QueueMetricWeights
  subWeights: QueueSubMetricWeights
}

const defaultSavedQueueWeights: SavedQueueWeights = {
  weights: defaultQueueMetricWeights,
  subWeights: defaultQueueSubMetricWeights,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function percent(value: unknown, fallback: number): number {
  const number = typeof value === 'number' ? value : Number.NaN
  if (!Number.isFinite(number)) return fallback
  return Math.min(100, Math.max(0, Math.round(number)))
}

export function normalizeMetricWeights(value: unknown): QueueMetricWeights {
  const source = isRecord(value) ? value : {}
  return {
    campusAge: percent(source.campusAge, defaultQueueMetricWeights.campusAge),
    facilitiesCondition: percent(
      source.facilitiesCondition,
      defaultQueueMetricWeights.facilitiesCondition,
    ),
    facilitiesSuitability: percent(
      source.facilitiesSuitability,
      defaultQueueMetricWeights.facilitiesSuitability,
    ),
    relocatables: percent(
      source.relocatables,
      defaultQueueMetricWeights.relocatables,
    ),
    equity: percent(source.equity, defaultQueueMetricWeights.equity),
    capacity: percent(source.capacity, defaultQueueMetricWeights.capacity),
  }
}

export function normalizeSubWeights(value: unknown): QueueSubMetricWeights {
  const source = isRecord(value) ? value : {}
  const condition = isRecord(source.facilitiesCondition)
    ? source.facilitiesCondition
    : {}
  const suitability = isRecord(source.facilitiesSuitability)
    ? source.facilitiesSuitability
    : {}
  return {
    facilitiesCondition: {
      mechanical: percent(
        condition.mechanical,
        defaultQueueSubMetricWeights.facilitiesCondition.mechanical,
      ),
      electrical: percent(
        condition.electrical,
        defaultQueueSubMetricWeights.facilitiesCondition.electrical,
      ),
      plumbing: percent(
        condition.plumbing,
        defaultQueueSubMetricWeights.facilitiesCondition.plumbing,
      ),
      hvac: percent(
        condition.hvac,
        defaultQueueSubMetricWeights.facilitiesCondition.hvac,
      ),
    },
    facilitiesSuitability: {
      designFeatures: percent(
        suitability.designFeatures,
        defaultQueueSubMetricWeights.facilitiesSuitability.designFeatures,
      ),
      spaceSufficiency: percent(
        suitability.spaceSufficiency,
        defaultQueueSubMetricWeights.facilitiesSuitability.spaceSufficiency,
      ),
      programAdjacency: percent(
        suitability.programAdjacency,
        defaultQueueSubMetricWeights.facilitiesSuitability.programAdjacency,
      ),
    },
  }
}

export function queueWeightsKey(value: SavedQueueWeights): string {
  return JSON.stringify(value)
}

export function defaultQueueWeights(): SavedQueueWeights {
  return {
    weights: { ...defaultSavedQueueWeights.weights },
    subWeights: {
      facilitiesCondition: {
        ...defaultSavedQueueWeights.subWeights.facilitiesCondition,
      },
      facilitiesSuitability: {
        ...defaultSavedQueueWeights.subWeights.facilitiesSuitability,
      },
    },
  }
}

export async function loadQueueWeights(
  userId: string,
): Promise<SavedQueueWeights | null> {
  const { data, error } = await getSupabase()
    .from('admin_queue_weights')
    .select('weights, sub_weights')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const row = data as { weights: unknown; sub_weights: unknown }
  return {
    weights: normalizeMetricWeights(row.weights),
    subWeights: normalizeSubWeights(row.sub_weights),
  }
}

export async function saveQueueWeights(
  userId: string,
  saved: SavedQueueWeights,
): Promise<void> {
  const { error } = await getSupabase()
    .from('admin_queue_weights')
    .upsert(
      {
        user_id: userId,
        weights: saved.weights,
        sub_weights: saved.subWeights,
      },
      { onConflict: 'user_id' },
    )
  if (error) throw new Error(error.message)
}
