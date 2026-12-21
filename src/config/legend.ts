import type { ExpressionSpecification } from 'mapbox-gl'
import {
  capacityUtilizationProperty,
  type CapacityUtilizationRating,
} from '../lib/capacityUtilization'
import {
  facilitySuitabilityProperty,
  type FacilitySuitabilityBand,
  type FacilitySuitabilityRating,
} from '../lib/facilitySuitability'

export type {
  CapacityUtilizationRating,
  FacilitySuitabilityBand,
  FacilitySuitabilityRating,
}

/** Shared palette for priority labels and Good–Deficient bands. */
const scoreBandColors = {
  lowest: '#15803d',
  low: '#65a30d',
  medium: '#eab308',
  high: '#f97316',
  highest: '#e11d48',
} as const

export type SuitabilityColorKey =
  | FacilitySuitabilityRating
  | FacilitySuitabilityBand

/** Overall FS_Score colors. Critical is the high-need end. */
export const facilitySuitabilityOverallColors: Record<
  FacilitySuitabilityRating,
  string
> = {
  Excellent: scoreBandColors.lowest,
  Good: scoreBandColors.low,
  Fair: scoreBandColors.medium,
  Poor: scoreBandColors.high,
  Critical: scoreBandColors.highest,
}

/** Subcategory band colors. These words mean the score band, not the overall label. */
export const facilitySuitabilityColors: Record<FacilitySuitabilityBand, string> =
  {
    Good: scoreBandColors.low,
    Fair: scoreBandColors.medium,
    Poor: scoreBandColors.high,
    Deficient: scoreBandColors.highest,
  }

export const facilitySuitabilityLegendItems: {
  rating: FacilitySuitabilityRating
  label: string
}[] = [
  { rating: 'Excellent', label: 'Excellent' },
  { rating: 'Good', label: 'Good' },
  { rating: 'Fair', label: 'Fair' },
  { rating: 'Poor', label: 'Poor' },
  { rating: 'Critical', label: 'Critical' },
]

/** Mapbox expression for marker color from Facility Suitability. */
export const circleColorExpression: ExpressionSpecification = [
  'match',
  ['get', facilitySuitabilityProperty],
  'Excellent',
  facilitySuitabilityOverallColors.Excellent,
  'Good',
  facilitySuitabilityOverallColors.Good,
  'Fair',
  facilitySuitabilityOverallColors.Fair,
  'Poor',
  facilitySuitabilityOverallColors.Poor,
  'Critical',
  facilitySuitabilityOverallColors.Critical,
  '#94a3b8',
]

export const capacityUtilizationColors: Record<
  CapacityUtilizationRating,
  string
> = {
  Overutilized: '#e11d48',
  'Optimally Utilized': '#65a30d',
  'Fairly Utilized': '#eab308',
  'Under Utilized': '#3b82f6',
}

export const capacityUtilizationLegendItems: {
  rating: CapacityUtilizationRating
  label: string
}[] = [
  { rating: 'Overutilized', label: 'Overutilized' },
  { rating: 'Optimally Utilized', label: 'Optimally Utilized' },
  { rating: 'Fairly Utilized', label: 'Fairly Utilized' },
  { rating: 'Under Utilized', label: 'Under Utilized' },
]

/** Mapbox expression for circle fill from program capacity utilization. */
export const capacityUtilizationColorExpression: ExpressionSpecification = [
  'match',
  ['get', capacityUtilizationProperty],
  'Overutilized',
  capacityUtilizationColors.Overutilized,
  'Optimally Utilized',
  capacityUtilizationColors['Optimally Utilized'],
  'Fairly Utilized',
  capacityUtilizationColors['Fairly Utilized'],
  'Under Utilized',
  capacityUtilizationColors['Under Utilized'],
  '#94a3b8',
]
