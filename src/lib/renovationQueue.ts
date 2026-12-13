import {
  queueMetricRows,
  type QueueMetricId,
  type QueueMetricWeights,
  type QueueSubMetricWeights,
} from '../config/queueMetrics'
import {
  parseFacilitySuitabilityRating,
  parseFsScore,
  scoreToFacilitySuitability,
} from './facilitySuitability'
import {
  scoreToCapacityUtilization,
  utilizationToPercent,
} from './capacityUtilization'

const SERVICE_LIFE_YEARS = 75

const PRIORITY_NEED = {
  'Highest Priority': 100,
  'High Priority': 75,
  'Medium Priority': 50,
  'Low Priority': 25,
  'Lowest Priority': 0,
} as const

export type QueueMetricCell = {
  category: string
  /** 0–100 renovation need. Null when this metric has no source data. */
  need: number | null
}

export type QueueSchoolRow = {
  id: string
  name: string
  region: string
  grade: string
  /** Weighted need, 0–100. Null when no scored metric has data. */
  score: number | null
  metrics: Record<QueueMetricId, QueueMetricCell>
  properties: Record<string, unknown>
}

const metricIds = queueMetricRows.map((row) => row.id)

function textProp(
  props: Record<string, unknown>,
  key: string,
): string | null {
  const value = props[key]
  if (value == null) return null
  const text = String(value).trim()
  if (text === '' || text === '---') return null
  return text
}

function yearOpened(props: Record<string, unknown>): number | null {
  const raw = textProp(props, 'Year Opened')
  if (!raw) return null
  const match = raw.match(/\d{4}/)
  if (!match) return null
  const year = Number(match[0])
  if (!Number.isFinite(year) || year < 1800 || year > 2100) return null
  return year
}

function ageCategory(age: number): string {
  if (age < 25) return 'Lowest Priority'
  if (age < 40) return 'Low Priority'
  if (age < 55) return 'Medium Priority'
  if (age < 70) return 'High Priority'
  return 'Highest Priority'
}

function suitabilityNeed(
  props: Record<string, unknown>,
  subWeights: QueueSubMetricWeights['facilitiesSuitability'],
): number | null {
  const parts: { key: string; weight: number }[] = [
    { key: 'DF_Score', weight: subWeights.designFeatures },
    { key: 'SS_Score', weight: subWeights.spaceSufficiency },
    { key: 'PA_Score', weight: subWeights.programAdjacency },
  ]
  let weighted = 0
  let weightSum = 0
  for (const part of parts) {
    if (part.weight <= 0) continue
    const score = parseFsScore(props[part.key])
    if (score == null) continue
    const unit = score > 1.5 ? score / 100 : score
    const clamped = Math.min(1, Math.max(0, unit))
    weighted += (1 - clamped) * 100 * part.weight
    weightSum += part.weight
  }
  if (weightSum > 0) return weighted / weightSum

  const labeled =
    parseFacilitySuitabilityRating(props.FS_Score) ??
    (() => {
      const numeric = parseFsScore(props.FS_Score)
      return numeric == null ? null : scoreToFacilitySuitability(numeric)
    })()
  return labeled == null ? null : PRIORITY_NEED[labeled]
}

function suitabilityCategory(props: Record<string, unknown>): string {
  const labeled = parseFacilitySuitabilityRating(props.FS_Score)
  if (labeled) return labeled
  const numeric = parseFsScore(props.FS_Score)
  if (numeric == null) return 'No data'
  return scoreToFacilitySuitability(numeric)
}

function capacityNeed(props: Record<string, unknown>): number | null {
  const percent = utilizationToPercent(
    props['SY25-26 Program Capacity Utilization'],
  )
  if (percent == null) return null
  if (percent >= 100) return Math.min(100, 70 + (percent - 100))
  return Math.max(0, (percent / 100) * 70)
}

/** Grade band from School Type. The source data has no PK–12 grade span. */
export function gradeServed(schoolType: string | null): string {
  if (!schoolType) return '—'
  if (/elementary/i.test(schoolType)) return 'Elementary'
  if (/middle/i.test(schoolType)) return 'Middle'
  if (/high/i.test(schoolType)) return 'High'
  if (/other/i.test(schoolType)) return 'Other'
  return schoolType
}

function emptyMetrics(): Record<QueueMetricId, QueueMetricCell> {
  return {
    campusAge: { category: 'No data', need: null },
    facilitiesCondition: { category: 'No data', need: null },
    facilitiesSuitability: { category: 'No data', need: null },
    relocatables: { category: 'No data', need: null },
    equity: { category: 'No data', need: null },
    capacity: { category: 'No data', need: null },
  }
}

function schoolId(props: Record<string, unknown>): string {
  const id = props['FCPS_School ID']
  return id == null ? '' : String(id)
}

export function queueScoreForSchool(
  props: Record<string, unknown>,
  weights: QueueMetricWeights,
  subWeights: QueueSubMetricWeights,
  year = new Date().getFullYear(),
): { score: number | null; metrics: Record<QueueMetricId, QueueMetricCell> } {
  const metrics = emptyMetrics()

  const opened = yearOpened(props)
  if (opened != null) {
    const age = Math.max(0, year - opened)
    metrics.campusAge = {
      category: ageCategory(age),
      need: Math.min(100, (age / SERVICE_LIFE_YEARS) * 100),
    }
  }

  const suitability = suitabilityNeed(props, subWeights.facilitiesSuitability)
  metrics.facilitiesSuitability = {
    category: suitabilityCategory(props),
    need: suitability,
  }

  const capacity = capacityNeed(props)
  if (capacity != null) {
    const percent = utilizationToPercent(
      props['SY25-26 Program Capacity Utilization'],
    )
    metrics.capacity = {
      category:
        percent == null ? 'No data' : scoreToCapacityUtilization(percent),
      need: capacity,
    }
  }

  let weighted = 0
  let weightSum = 0
  for (const id of metricIds) {
    const need = metrics[id].need
    const weight = weights[id]
    if (need == null || weight <= 0) continue
    weighted += need * weight
    weightSum += weight
  }

  return {
    score: weightSum > 0 ? weighted / weightSum : null,
    metrics,
  }
}

export function buildQueueRows(
  features: { properties?: Record<string, unknown> | null }[],
  weights: QueueMetricWeights,
  subWeights: QueueSubMetricWeights,
  year = new Date().getFullYear(),
): QueueSchoolRow[] {
  const rows: QueueSchoolRow[] = features.map((feature) => {
    const props = (feature.properties ?? {}) as Record<string, unknown>
    const scored = queueScoreForSchool(props, weights, subWeights, year)
    const name =
      textProp(props, 'School') ??
      textProp(props, 'NCES School Name') ??
      'Unnamed school'
    return {
      id: schoolId(props),
      name,
      region: textProp(props, 'Region') ?? '—',
      grade: gradeServed(textProp(props, 'School Type')),
      score: scored.score,
      metrics: scored.metrics,
      properties: props,
    }
  })

  rows.sort((a, b) => {
    const aScore = a.score ?? -1
    const bScore = b.score ?? -1
    if (bScore !== aScore) return bScore - aScore
    return a.name.localeCompare(b.name)
  })

  return rows
}

export function formatQueueScore(score: number | null): string {
  if (score == null) return '—'
  return score.toFixed(1)
}
