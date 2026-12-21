import type { ExpressionSpecification } from 'mapbox-gl'
import {
  capacityUtilizationProperty,
} from '../lib/capacityUtilization'
import {
  categoryShapeAt,
  fallbackMarkerIconId,
  markerIconId,
  type CategoryShape,
} from '../lib/categoryMarkers'
import { facilitySuitabilityProperty } from '../lib/facilitySuitability'
import {
  capacityUtilizationColorExpression,
  capacityUtilizationColors,
  capacityUtilizationLegendItems,
  circleColorExpression,
  facilitySuitabilityLegendItems,
  facilitySuitabilityOverallColors,
} from './legend'

/** Metrics that can drive map point coloring. */
export type MapMetricId = 'facilitySuitability' | 'capacityUtilization'

export type MapMetricLegendItem = {
  id: string
  label: string
  color: string
  shape: CategoryShape
  iconId: string
}

export type MapMetricDefinition = {
  id: MapMetricId
  label: string
  /** Mapbox paint expression for marker color. */
  colorExpression: ExpressionSpecification
  /** Mapbox layout expression for marker shape. */
  iconExpression: ExpressionSpecification
  legendItems: MapMetricLegendItem[]
}

function withShapes(
  items: { id: string; label: string; color: string }[],
): MapMetricLegendItem[] {
  return items.map((item, index) => {
    const shape = categoryShapeAt(index)
    return {
      ...item,
      shape,
      iconId: markerIconId(shape, item.color),
    }
  })
}

function iconExpression(
  property: string,
  items: MapMetricLegendItem[],
): ExpressionSpecification {
  return [
    'match',
    ['get', property],
    ...items.flatMap((item) => [item.id, item.iconId]),
    fallbackMarkerIconId,
  ]
}

const suitabilityLegend = withShapes(
  facilitySuitabilityLegendItems.map(({ rating, label }) => ({
    id: rating,
    label,
    color: facilitySuitabilityOverallColors[rating],
  })),
)

const capacityLegend = withShapes(
  capacityUtilizationLegendItems.map(({ rating, label }) => ({
    id: rating,
    label,
    color: capacityUtilizationColors[rating],
  })),
)

export const mapMetrics: MapMetricDefinition[] = [
  {
    id: 'facilitySuitability',
    label: 'Facility Suitability',
    colorExpression: circleColorExpression,
    iconExpression: iconExpression(facilitySuitabilityProperty, suitabilityLegend),
    legendItems: suitabilityLegend,
  },
  {
    id: 'capacityUtilization',
    label: 'Capacity Utilization',
    colorExpression: capacityUtilizationColorExpression,
    iconExpression: iconExpression(
      capacityUtilizationProperty,
      capacityLegend,
    ),
    legendItems: capacityLegend,
  },
]

export const defaultMapMetricId: MapMetricId = 'facilitySuitability'

export function getMapMetric(id: MapMetricId): MapMetricDefinition {
  return mapMetrics.find((m) => m.id === id) ?? mapMetrics[0]
}
