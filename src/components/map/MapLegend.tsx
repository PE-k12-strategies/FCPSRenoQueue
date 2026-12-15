import {
  defaultMapMetricId,
  getMapMetric,
  mapMetrics,
  type MapMetricId,
} from '../../config/mapMetrics'
import type { CategoryShape } from '../../lib/categoryMarkers'
import './MapLegend.css'

export type BasemapMode = 'light' | 'satellite'
export type ViewMode = 'map' | 'school' | 'queue'

type Props = {
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  showQueueView?: boolean
  basemap: BasemapMode
  onBasemapChange: (mode: BasemapMode) => void
  mapMetric: MapMetricId
  onMapMetricChange: (metric: MapMetricId) => void
}

export function MapLegend({
  viewMode,
  onViewModeChange,
  showQueueView = false,
  basemap,
  onBasemapChange,
  mapMetric = defaultMapMetricId,
  onMapMetricChange,
}: Props) {
  const metric = getMapMetric(mapMetric)
  const showMapControls = viewMode === 'map'

  return (
    <section
      className={
        showMapControls ? 'map-legend' : 'map-legend map-legend--collapsed'
      }
      aria-label="View controls and map legend"
    >
      <div className="map-legend-view">
        <p
          className={
            showMapControls
              ? 'map-legend-title'
              : 'map-legend-title visually-hidden'
          }
          id="view-mode-legend"
        >
          View
        </p>
        <div
          className="map-legend-toggle map-legend-toggle--view"
          role="group"
          aria-labelledby="view-mode-legend"
        >
          <button
            type="button"
            className="map-legend-toggle-btn"
            aria-pressed={viewMode === 'map'}
            onClick={() => onViewModeChange('map')}
          >
            Map View
          </button>
          <button
            type="button"
            className="map-legend-toggle-btn"
            aria-pressed={viewMode === 'school'}
            onClick={() => onViewModeChange('school')}
          >
            School View
          </button>
          {showQueueView ? (
            <button
              type="button"
              className="map-legend-toggle-btn"
              aria-pressed={viewMode === 'queue'}
              onClick={() => onViewModeChange('queue')}
            >
              Queue View
            </button>
          ) : null}
        </div>
      </div>

      {showMapControls ? (
        <>
          <div className="map-legend-metric">
            <label className="map-legend-title" htmlFor="map-metric-select">
              Metric
            </label>
            <select
              id="map-metric-select"
              className="map-legend-select"
              value={mapMetric}
              onChange={(e) =>
                onMapMetricChange(e.target.value as MapMetricId)
              }
            >
              {mapMetrics.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <ul className="map-legend-list" aria-label={`${metric.label} legend`}>
            {metric.legendItems.map(({ id, label, color, shape }) => (
              <li key={id} className="map-legend-row">
                <CategoryShapeMark shape={shape} color={color} />
                <span>{label}</span>
              </li>
            ))}
          </ul>

          <div className="map-legend-basemap">
            <p className="map-legend-title" id="basemap-legend">
              Basemap
            </p>
            <div
              className="map-legend-toggle"
              role="group"
              aria-labelledby="basemap-legend"
            >
              <button
                type="button"
                className="map-legend-toggle-btn"
                aria-pressed={basemap === 'light'}
                onClick={() => onBasemapChange('light')}
              >
                Light Grey
              </button>
              <button
                type="button"
                className="map-legend-toggle-btn"
                aria-pressed={basemap === 'satellite'}
                onClick={() => onBasemapChange('satellite')}
              >
                Satellite
              </button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  )
}

function starPoints(): string {
  const points: string[] = []
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 6.6 : 2.8
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    points.push(
      `${(8 + Math.cos(angle) * radius).toFixed(2)},${(8 + Math.sin(angle) * radius).toFixed(2)}`,
    )
  }
  return points.join(' ')
}

function CategoryShapeMark({
  shape,
  color,
}: {
  shape: CategoryShape
  color: string
}) {
  const stroke = '#525252'
  if (shape === 'circle') {
    return (
      <svg className="map-legend-swatch" viewBox="0 0 16 16" aria-hidden>
        <circle cx="8" cy="8" r="5.2" fill={color} stroke={stroke} strokeWidth="1.1" />
      </svg>
    )
  }
  if (shape === 'square') {
    return (
      <svg className="map-legend-swatch" viewBox="0 0 16 16" aria-hidden>
        <rect x="3" y="3" width="10" height="10" fill={color} stroke={stroke} strokeWidth="1.1" />
      </svg>
    )
  }
  if (shape === 'diamond') {
    return (
      <svg className="map-legend-swatch" viewBox="0 0 16 16" aria-hidden>
        <polygon points="8,1.6 14.2,8 8,14.4 1.8,8" fill={color} stroke={stroke} strokeWidth="1.1" />
      </svg>
    )
  }
  if (shape === 'triangle') {
    return (
      <svg className="map-legend-swatch" viewBox="0 0 16 16" aria-hidden>
        <polygon points="8,1.8 14.4,14 1.6,14" fill={color} stroke={stroke} strokeWidth="1.1" />
      </svg>
    )
  }
  return (
    <svg className="map-legend-swatch" viewBox="0 0 16 16" aria-hidden>
      <polygon points={starPoints()} fill={color} stroke={stroke} strokeWidth="1.1" />
    </svg>
  )
}
