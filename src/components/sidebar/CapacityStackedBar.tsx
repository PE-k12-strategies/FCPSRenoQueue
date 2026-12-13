import type { MetricBreakdownRow } from './SuitabilityDonut'
import { textColorOn } from '../../lib/textColorOn'
import './CapacityStackedBar.css'

type Props<T extends string> = {
  rows: MetricBreakdownRow<T>[]
  ratedCount: number
  selectedRating: T | null
  onSelectRating: (rating: T | null) => void
  colors: Record<T, string>
  groupAriaLabel: string
  legendAriaLabel: string
}

export function CapacityStackedBar<T extends string>({
  rows,
  ratedCount,
  selectedRating,
  onSelectRating,
  colors,
  groupAriaLabel,
  legendAriaLabel,
}: Props<T>) {
  const segments = rows.filter((row) => row.count > 0)

  const toggleRating = (rating: T) => {
    onSelectRating(selectedRating === rating ? null : rating)
  }

  if (segments.length === 0 || ratedCount === 0) {
    return (
      <div className="capacity-bar-empty">No rated schools yet.</div>
    )
  }

  const selectedRow = selectedRating
    ? rows.find((row) => row.rating === selectedRating)
    : null

  return (
    <div className="capacity-bar-chart">
      <div className="capacity-bar" role="group" aria-label={groupAriaLabel}>
        {segments.map((row) => {
          const isSelected = selectedRating === row.rating
          const isDimmed = selectedRating != null && !isSelected
          const fill = colors[row.rating]
          return (
            <button
              key={row.rating}
              type="button"
              className={
                isDimmed
                  ? 'capacity-bar-segment is-dimmed'
                  : isSelected
                    ? 'capacity-bar-segment is-selected'
                    : 'capacity-bar-segment'
              }
              style={{
                flexGrow: row.count,
                background: fill,
                color: textColorOn(fill),
              }}
              aria-pressed={isSelected}
              aria-label={`${row.rating}, ${row.count} schools, ${row.percent}%`}
              onClick={() => toggleRating(row.rating)}
            >
              {row.percent >= 12 ? (
                <span className="capacity-bar-segment-label">{row.percent}%</span>
              ) : (
                <span className="visually-hidden">{row.percent}%</span>
              )}
            </button>
          )
        })}
      </div>

      {selectedRating ? (
        <div className="capacity-bar-filter">
          <p className="capacity-bar-filter-note" role="status">
            Highlighting {selectedRating}
            {selectedRow ? ` (${selectedRow.count})` : ''}
          </p>
          <button
            type="button"
            className="capacity-bar-clear"
            onClick={() => onSelectRating(null)}
          >
            Clear filter
          </button>
        </div>
      ) : (
        <p className="capacity-bar-hint">
          Choose a row, or click a bar segment, to filter the map.
        </p>
      )}

      <ul className="capacity-bar-legend" aria-label={legendAriaLabel}>
        {rows.map((row) => {
          const isSelected = selectedRating === row.rating
          const isDimmed = selectedRating != null && !isSelected
          return (
            <li key={row.rating}>
              <button
                type="button"
                className={
                  isDimmed
                    ? 'capacity-bar-legend-row is-dimmed'
                    : isSelected
                      ? 'capacity-bar-legend-row is-selected'
                      : 'capacity-bar-legend-row'
                }
                aria-pressed={isSelected}
                disabled={row.count === 0}
                onClick={() => toggleRating(row.rating)}
              >
                <span
                  className="capacity-bar-swatch"
                  style={{ background: colors[row.rating] }}
                  aria-hidden
                />
                <span className="capacity-bar-legend-name">{row.rating}</span>
                <span className="capacity-bar-legend-count">{row.count}</span>
                <span className="capacity-bar-legend-pct">{row.percent}%</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
