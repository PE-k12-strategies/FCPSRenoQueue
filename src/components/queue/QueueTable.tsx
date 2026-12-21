import { useMemo, useState } from 'react'
import { queueMetricRows, type QueueMetricId } from '../../config/queueMetrics'
import {
  buildQueueRows,
  formatQueueScore,
  type QueueSchoolRow,
} from '../../lib/renovationQueue'
import type { SchoolFeatureCollection } from '../../types/data'
import type { SelectedSchool } from '../map/SchoolPopup'
import { useQueueWeights } from './queueWeightsContext'
import './QueueTable.css'

type Props = {
  features: SchoolFeatureCollection['features']
  ready: boolean
  searchQuery: string
  selectedSchoolId: string | null
  onSelectSchool: (school: SelectedSchool | null) => void
}

type SortKey = 'rank' | 'name' | 'score' | 'region' | 'grade' | QueueMetricId
type SortDir = 'asc' | 'desc'

const categoryRank: Record<string, number> = {
  'Highest Priority': 5,
  'High Priority': 4,
  'Medium Priority': 3,
  'Low Priority': 2,
  'Lowest Priority': 1,
  Critical: 5,
  Poor: 4,
  Fair: 3,
  Good: 2,
  Excellent: 1,
  Overutilized: 4,
  'Optimally Utilized': 3,
  'Fairly Utilized': 2,
  'Under Utilized': 1,
  'No data': 0,
  '—': 0,
}

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

function downloadCsv(filename: string, rows: string[][]) {
  const body = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${body}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function compareRows(
  a: QueueSchoolRow & { rank: number },
  b: QueueSchoolRow & { rank: number },
  key: SortKey,
): number {
  if (key === 'rank') return a.rank - b.rank
  if (key === 'score') return (a.score ?? -1) - (b.score ?? -1)
  if (key === 'name') return a.name.localeCompare(b.name)
  if (key === 'region') {
    const aNum = Number(a.region)
    const bNum = Number(b.region)
    if (Number.isFinite(aNum) && Number.isFinite(bNum) && aNum !== bNum) {
      return aNum - bNum
    }
    return a.region.localeCompare(b.region)
  }
  if (key === 'grade') return a.grade.localeCompare(b.grade)
  const aCat = a.metrics[key].category
  const bCat = b.metrics[key].category
  const aRank = categoryRank[aCat] ?? 0
  const bRank = categoryRank[bCat] ?? 0
  if (aRank !== bRank) return aRank - bRank
  return aCat.localeCompare(bCat)
}

export function QueueTable({
  features,
  ready,
  searchQuery,
  selectedSchoolId,
  onSelectSchool,
}: Props) {
  const saved = useQueueWeights()
  const [sortKey, setSortKey] = useState<SortKey>('score')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [regionFilter, setRegionFilter] = useState('all')
  const [gradeFilter, setGradeFilter] = useState('all')

  const ranked = useMemo(() => {
    const built = buildQueueRows(features, saved.weights, saved.subWeights)
    return built.map((row, index) => ({ ...row, rank: index + 1 }))
  }, [features, saved.weights, saved.subWeights])

  const regions = useMemo(() => {
    const values = new Set(ranked.map((row) => row.region).filter((v) => v !== '—'))
    return [...values].sort((a, b) => {
      const aNum = Number(a)
      const bNum = Number(b)
      if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum
      return a.localeCompare(b)
    })
  }, [ranked])

  const grades = useMemo(() => {
    const values = new Set(ranked.map((row) => row.grade).filter((v) => v !== '—'))
    return [...values].sort((a, b) => a.localeCompare(b))
  }, [ranked])

  const visible = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const filtered = ranked.filter((row) => {
      if (regionFilter !== 'all' && row.region !== regionFilter) return false
      if (gradeFilter !== 'all' && row.grade !== gradeFilter) return false
      if (!query) return true
      return (
        row.name.toLowerCase().includes(query) ||
        row.id.toLowerCase().includes(query)
      )
    })
    const direction = sortDir === 'asc' ? 1 : -1
    filtered.sort((a, b) => {
      if (sortKey === 'score') {
        if (a.score == null && b.score == null) return a.name.localeCompare(b.name)
        if (a.score == null) return 1
        if (b.score == null) return -1
      }
      const compared = compareRows(a, b, sortKey)
      if (compared !== 0) return compared * direction
      return a.name.localeCompare(b.name)
    })
    return filtered
  }, [ranked, searchQuery, regionFilter, gradeFilter, sortKey, sortDir])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(key)
    setSortDir(key === 'name' || key === 'region' || key === 'grade' ? 'asc' : 'desc')
  }

  const exportCsv = () => {
    const header = [
      'Rank',
      'School',
      'Queue score',
      ...queueMetricRows.map((row) => row.label),
      'Region',
      'Grade served',
    ]
    const lines = visible.map((row) => [
      String(row.rank),
      row.name,
      formatQueueScore(row.score),
      ...queueMetricRows.map((metric) => row.metrics[metric.id].category),
      row.region,
      row.grade,
    ])
    const stamp = new Date().toISOString().slice(0, 10)
    downloadCsv(`fcps-renovation-queue-${stamp}.csv`, [header, ...lines])
  }

  if (!ready || !saved.loaded) {
    return (
      <div className="queue-view" role="region" aria-label="Renovation queue">
        <div className="queue-view-dashboard">
          {saved.phase === 'error' ? (
            <p className="queue-view-status" role="alert">
              {saved.message ?? 'Could not load your saved weights.'}{' '}
              <button type="button" className="queue-view-retry" onClick={saved.retry}>
                Try again
              </button>
            </p>
          ) : (
            <p className="queue-view-status" role="status">
              Loading your renovation queue…
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="queue-view" role="region" aria-label="Renovation queue">
      <div className="queue-view-dashboard">
        <header className="queue-view-header">
          <p className="queue-view-kicker">Queue View</p>
          <h2 className="queue-view-title">Renovation queue</h2>
          <p className="queue-view-body">
            Schools are ordered by a score from 0 to 100. A higher score is a
            greater renovation need, using the metric percentages saved to
            your account. Campus age, facility suitability and its
            submetrics, and capacity are included. Facilities condition,
            relocatables, and equity do not have school data yet, so those
            percentages are not applied. Grade served is the school level.
            Change the percentages in the sidebar and this list updates.
            They stay on your account after you log off.
          </p>
        </header>

        <div className="queue-view-toolbar">
          <label className="queue-view-filter">
            <span>Region</span>
            <select
              value={regionFilter}
              onChange={(event) => setRegionFilter(event.target.value)}
            >
              <option value="all">All regions</option>
              {regions.map((region) => (
                <option key={region} value={region}>
                  Region {region}
                </option>
              ))}
            </select>
          </label>
          <label className="queue-view-filter">
            <span>Grade served</span>
            <select
              value={gradeFilter}
              onChange={(event) => setGradeFilter(event.target.value)}
            >
              <option value="all">All grades</option>
              {grades.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
          </label>
          <p className="queue-view-count" role="status">
            {visible.length} of {ranked.length} schools
          </p>
          <button type="button" className="queue-view-export" onClick={exportCsv}>
            Export CSV
          </button>
        </div>

        <div className="queue-view-scroll">
          <table className="queue-table">
            <caption className="visually-hidden">
              Renovation queue for all school sites, sorted by your metric
              weights. The school search in the sidebar also filters this
              table.
            </caption>
            <thead>
              <tr>
                <SortHeader
                  label="Rank"
                  sortKey="rank"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                />
                <SortHeader
                  label="School"
                  sortKey="name"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                />
                <SortHeader
                  label="Queue score"
                  sortKey="score"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                />
                {queueMetricRows.map((metric) => (
                  <SortHeader
                    key={metric.id}
                    label={metric.label}
                    sortKey={metric.id}
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                ))}
                <SortHeader
                  label="Region"
                  sortKey="region"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                />
                <SortHeader
                  label="Grade served"
                  sortKey="grade"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                />
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td className="queue-table-empty" colSpan={5 + queueMetricRows.length}>
                    No schools match these filters.
                  </td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr
                    key={`${row.id}-${row.name}-${index}`}
                    className={
                      row.id === selectedSchoolId ? 'is-selected' : undefined
                    }
                  >
                    <td>{row.rank}</td>
                    <th scope="row">
                      <button
                        type="button"
                        className="queue-table-school"
                        onClick={() =>
                          onSelectSchool({ id: row.id, properties: row.properties })
                        }
                      >
                        {row.name}
                      </button>
                    </th>
                    <td className="queue-table-score">
                      {formatQueueScore(row.score)}
                    </td>
                    {queueMetricRows.map((metric) => (
                      <td key={metric.id}>{row.metrics[metric.id].category}</td>
                    ))}
                    <td>{row.region}</td>
                    <td>{row.grade}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function SortHeader({
  label,
  sortKey,
  activeKey,
  dir,
  onSort,
}: {
  label: string
  sortKey: SortKey
  activeKey: SortKey
  dir: SortDir
  onSort: (key: SortKey) => void
}) {
  const active = activeKey === sortKey
  return (
    <th scope="col" aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(sortKey)}>
        {label}
        <span aria-hidden>{active ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}</span>
      </button>
    </th>
  )
}
