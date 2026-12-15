import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ExpressionSpecification } from 'mapbox-gl'
import Map, {
  Layer,
  NavigationControl,
  Source,
  type MapMouseEvent,
  type MapRef,
} from 'react-map-gl/mapbox'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { FeatureCollection, GeoJsonProperties, Geometry } from 'geojson'
import {
  defaultMapMetricId,
  getMapMetric,
  mapMetrics,
  type MapMetricId,
} from '../../config/mapMetrics'
import { boundsFromPoints } from '../../lib/geoBounds'
import { filterGeoJsonByCapacityUtilization } from '../../lib/filterGeoJsonByCapacityUtilization'
import { filterGeoJsonBySearch } from '../../lib/filterGeoJsonBySearch'
import { filterGeoJsonBySuitability } from '../../lib/filterGeoJsonBySuitability'
import {
  capacityUtilizationProperty,
  type CapacityUtilizationRating,
} from '../../lib/capacityUtilization'
import {
  facilitySuitabilityProperty,
  type FacilitySuitabilityRating,
} from '../../lib/facilitySuitability'
import {
  ensureMarkerImage,
  fallbackMarkerIconId,
} from '../../lib/categoryMarkers'
import { schoolRegionsGeoJsonUrl } from '../../lib/loadSchoolDatasetFromSupabase'
import { normalizeRegionsGeoJson } from '../../lib/normalizeRegionsGeoJson'
import type { SchoolFeatureCollection } from '../../types/data'
import { DraftWatermark } from './DraftWatermark'
import { MapLegend, type BasemapMode, type ViewMode } from './MapLegend'
import { QueueTable } from '../queue/QueueTable'
import {
  RegionPopup,
  SchoolPopup,
  type SelectedSchool,
} from './SchoolPopup'
import { SchoolView } from './SchoolView'
import './DraftWatermark.css'
import './SchoolMap.css'

const MAP_STYLE_LIGHT = 'mapbox://styles/mapbox/light-v11'
const MAP_STYLE_SATELLITE = 'mapbox://styles/mapbox/satellite-streets-v12'
const SCHOOL_LAYER_ID = 'school-sites-circle'
const REGION_FILL_LAYER_ID = 'school-regions-fill'
const REGION_LINE_LAYER_ID = 'school-regions-line'
const SCHOOL_REGIONS_URL = schoolRegionsGeoJsonUrl()

/** Same stack as `:root --font` in `index.html` / `index.css` (Mapbox glyph override). */
const MAP_LABEL_FONT_FAMILY =
  "'Plus Jakarta Sans', system-ui, 'Segoe UI', Roboto, sans-serif"

type Props = {
  /** Enriched GeoJSON (already merged with CSV columns). */
  data: SchoolFeatureCollection | null
  searchQuery: string
  suitabilityFilter: FacilitySuitabilityRating | null
  capacityFilter: CapacityUtilizationRating | null
  selectedSchool: SelectedSchool | null
  onSelectSchool: (school: SelectedSchool | null) => void
}

function schoolIdFromProps(props: Record<string, unknown> | null | undefined) {
  if (!props) return ''
  const id = props['FCPS_School ID']
  return id == null ? '' : String(id)
}

function regionNameFromProps(props: Record<string, unknown> | null | undefined) {
  if (!props) return 'SCHOOL REGION: —'
  const region = props.REGION ?? props.Region ?? props.region
  if (region == null || region === '') return 'SCHOOL REGION: —'
  return `SCHOOL REGION: ${region}`
}

type SelectedRegion = {
  name: string
  x: number
  y: number
}

export function SchoolMap({
  data,
  searchQuery,
  suitabilityFilter,
  capacityFilter,
  selectedSchool,
  onSelectSchool,
}: Props) {
  const token = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined
  const mapRef = useRef<MapRef>(null)
  const mapStageRef = useRef<HTMLDivElement>(null)
  const markerIconsBound = useRef(false)
  const [viewMode, setViewMode] = useState<ViewMode>('map')
  const [basemap, setBasemap] = useState<BasemapMode>('light')
  const [mapMetric, setMapMetric] = useState<MapMetricId>(defaultMapMetricId)
  const [cursor, setCursor] = useState<'default' | 'pointer'>('default')
  const [selectedRegion, setSelectedRegion] = useState<SelectedRegion | null>(
    null,
  )
  const [regions, setRegions] = useState<FeatureCollection<
    Geometry,
    GeoJsonProperties
  > | null>(null)
  const mapStyle =
    basemap === 'satellite' ? MAP_STYLE_SATELLITE : MAP_STYLE_LIGHT
  const activeMetric = getMapMetric(mapMetric)

  useEffect(() => {
    const controller = new AbortController()
    fetch(SCHOOL_REGIONS_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Regions GeoJSON ${response.status}`)
        return response.json()
      })
      .then((payload: unknown) => {
        setRegions(normalizeRegionsGeoJson(payload))
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setRegions(null)
      })
    return () => controller.abort()
  }, [])

  // Keep map legend colors aligned with the active District Overview filter.
  useEffect(() => {
    if (suitabilityFilter) {
      setMapMetric('facilitySuitability')
      return
    }
    if (capacityFilter) {
      setMapMetric('capacityUtilization')
    }
  }, [suitabilityFilter, capacityFilter])

  // Keep all sites when a school is selected so others can be dimmed (not removed).
  // Search still filters the map only while typing / before a selection.
  const displayData = useMemo(() => {
    if (!data) return null
    if (selectedSchool) return data
    return filterGeoJsonBySearch(data, searchQuery)
  }, [data, searchQuery, selectedSchool])

  /** Matching schools for fitBounds when a category filter is active. */
  const focusData = useMemo(() => {
    if (!displayData) return null
    if (suitabilityFilter) {
      return filterGeoJsonBySuitability(displayData, suitabilityFilter)
    }
    if (capacityFilter) {
      return filterGeoJsonByCapacityUtilization(displayData, capacityFilter)
    }
    return displayData
  }, [displayData, suitabilityFilter, capacityFilter])

  const selectedId = selectedSchool?.id ?? ''
  const categoryFilterActive = Boolean(suitabilityFilter || capacityFilter)

  const circleOpacity = useMemo((): number | ExpressionSpecification => {
    // Dim non-matches like the donut filter: keep the selected school (and/or
    // category matches) bright; fade everything else.
    if (!categoryFilterActive && !selectedId) return 0.92

    const isSelected: ExpressionSpecification = [
      '==',
      ['to-string', ['get', 'FCPS_School ID']],
      selectedId,
    ]

    const matchesCategory: ExpressionSpecification | null = suitabilityFilter
      ? ['==', ['get', facilitySuitabilityProperty], suitabilityFilter]
      : capacityFilter
        ? ['==', ['get', capacityUtilizationProperty], capacityFilter]
        : null

    if (matchesCategory && selectedId) {
      return ['case', isSelected, 0.95, matchesCategory, 0.92, 0.18]
    }

    if (selectedId) {
      return ['case', isSelected, 0.95, 0.18]
    }

    if (matchesCategory) {
      return ['case', matchesCategory, 0.92, 0.18]
    }

    return 0.92
  }, [suitabilityFilter, capacityFilter, categoryFilterActive, selectedId])

  const initialViewState = useMemo(() => {
    if (!displayData) {
      return {
        longitude: -77.3,
        latitude: 38.85,
        zoom: 9,
      }
    }
    const b = boundsFromPoints(displayData)
    if (!b) {
      return { longitude: -77.3, latitude: 38.85, zoom: 9 }
    }
    return {
      bounds: b as [[number, number], [number, number]],
      fitBoundsOptions: { padding: 56, maxZoom: 14 },
    }
  }, [displayData])

  const resizeMap = useCallback(() => {
    const map = mapRef.current?.getMap()
    if (!map || !map.loaded()) return
    const el = mapStageRef.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    if (width < 16 || height < 16) return
    map.resize()
    map.triggerRepaint()
  }, [])

  useEffect(() => {
    if (!token?.trim() || !displayData) return
    const el = mapStageRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    let rafId = 0
    const flush = () => {
      rafId = 0
      resizeMap()
    }

    const schedule = () => {
      if (rafId !== 0) return
      rafId = requestAnimationFrame(flush)
    }

    const ro = new ResizeObserver(schedule)
    ro.observe(el)

    const onVvResize = () => {
      schedule()
    }
    window.visualViewport?.addEventListener('resize', onVvResize)

    queueMicrotask(schedule)

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId)
      ro.disconnect()
      window.visualViewport?.removeEventListener('resize', onVvResize)
    }
  }, [displayData, token, resizeMap])

  // Refit when search or suitability highlight set changes.
  useEffect(() => {
    if (!focusData) return
    // Prefer flying to a single selected school over refitting the whole set.
    if (selectedSchool) return
    const map = mapRef.current?.getMap()
    if (!map || !map.loaded()) return
    const b = boundsFromPoints(focusData)
    if (!b) return
    map.fitBounds(b as [[number, number], [number, number]], {
      padding: 56,
      maxZoom: 14,
      duration: 450,
    })
  }, [focusData, selectedSchool])

  // Ease to the selected school (search, browse, or map).
  useEffect(() => {
    if (!selectedSchool || viewMode !== 'map') return
    const map = mapRef.current?.getMap()
    if (!map || !map.loaded()) return

    const props = selectedSchool.properties
    let lng =
      typeof props.Longitude === 'number'
        ? props.Longitude
        : Number(props.Longitude)
    let lat =
      typeof props.Latitude === 'number'
        ? props.Latitude
        : Number(props.Latitude)

    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      const feature = data?.features.find(
        (f) => schoolIdFromProps(f.properties as Record<string, unknown>) === selectedSchool.id,
      )
      const coords = feature?.geometry?.coordinates
      if (!coords) return
      lng = coords[0]
      lat = coords[1]
    }

    map.easeTo({
      center: [lng, lat],
      zoom: Math.max(map.getZoom(), 12),
      duration: 600,
    })
  }, [selectedSchool, data, viewMode])

  const onMouseMove = useCallback((e: MapMouseEvent) => {
    setCursor(e.features && e.features.length > 0 ? 'pointer' : 'default')
  }, [])

  const onClick = useCallback(
    (e: MapMouseEvent) => {
      const features = e.features ?? []
      const schoolFeature = features.find((f) => f.layer?.id === SCHOOL_LAYER_ID)
      if (schoolFeature?.properties) {
        setSelectedRegion(null)
        const clickedProps = schoolFeature.properties as Record<string, unknown>
        const id = schoolIdFromProps(clickedProps)
        if (!id) {
          onSelectSchool(null)
          return
        }
        // Prefer full joined feature props (Mapbox may stringify/truncate).
        const fromData = data?.features.find(
          (f) =>
            schoolIdFromProps(f.properties as Record<string, unknown>) === id,
        )
        onSelectSchool({
          id,
          properties:
            (fromData?.properties as Record<string, unknown> | null) ??
            clickedProps,
        })
        return
      }

      const regionFeature = features.find(
        (f) => f.layer?.id === REGION_FILL_LAYER_ID,
      )
      if (regionFeature?.properties) {
        onSelectSchool(null)
        setSelectedRegion({
          name: regionNameFromProps(
            regionFeature.properties as Record<string, unknown>,
          ),
          x: e.point.x,
          y: e.point.y,
        })
        return
      }

      setSelectedRegion(null)
      onSelectSchool(null)
    },
    [onSelectSchool, data],
  )

  const legend = (
    <MapLegend
      viewMode={viewMode}
      onViewModeChange={setViewMode}
      showQueueView={import.meta.env.VITE_APP_EDITION === 'admin'}
      basemap={basemap}
      onBasemapChange={setBasemap}
      mapMetric={mapMetric}
      onMapMetricChange={setMapMetric}
    />
  )

  const draftWatermark = (
    <DraftWatermark
      onDark={viewMode === 'map' && basemap === 'satellite'}
      compact={viewMode !== 'map'}
    />
  )

  if (viewMode === 'queue') {
    return (
      <div className="school-map-wrap school-map-wrap--dashboard">
        <QueueTable
          features={data?.features ?? []}
          ready={data != null}
          searchQuery={searchQuery}
          selectedSchoolId={selectedSchool?.id ?? null}
          onSelectSchool={onSelectSchool}
        />
        {draftWatermark}
        {legend}
      </div>
    )
  }

  // School View replaces the map entirely; left pane stays for school selection.
  if (viewMode === 'school') {
    return (
      <div className="school-map-wrap school-map-wrap--dashboard">
        <SchoolView school={selectedSchool} />
        {draftWatermark}
        {legend}
      </div>
    )
  }

  if (!token || !token.trim()) {
    return (
      <div className="school-map-wrap">
        <div
          className="map-placeholder map-placeholder--error"
          role="alert"
        >
          <p className="map-placeholder-title">Mapbox token missing</p>
          <p className="map-placeholder-body">
            Create a <code>.env</code> file next to{' '}
            <code>package.json</code> and set{' '}
            <code>VITE_MAPBOX_TOKEN</code>. See <code>.env.example</code>.
          </p>
        </div>
        {draftWatermark}
        {legend}
      </div>
    )
  }

  if (!displayData) {
    return (
      <div className="school-map-wrap">
        <div className="map-placeholder" role="status" aria-live="polite">
          <p>Loading map data…</p>
        </div>
        {draftWatermark}
        {legend}
      </div>
    )
  }

  const schoolCount = displayData.features.length

  return (
    <div className="school-map-wrap">
      <p className="visually-hidden" id="map-instructions">
        Interactive map of school sites. Each category uses its own color and
        shape. Use search or Browse schools in the sidebar to select a school
        with the keyboard. Map zoom controls are available after the map canvas.
      </p>
      <div
        ref={mapStageRef}
        className="school-map-stage"
        role="region"
        aria-label={`School sites map, ${schoolCount} school${schoolCount === 1 ? '' : 's'} shown`}
        aria-describedby="map-instructions"
      >
        <Map
          ref={mapRef}
          style={{ width: '100%', height: '100%' }}
          mapboxAccessToken={token}
          mapStyle={mapStyle}
          initialViewState={initialViewState}
          reuseMaps
          attributionControl
          localFontFamily={MAP_LABEL_FONT_FAMILY}
          trackResize={false}
          preserveDrawingBuffer
          fadeDuration={0}
          cursor={cursor}
          interactiveLayerIds={[SCHOOL_LAYER_ID, REGION_FILL_LAYER_ID]}
          onMouseMove={onMouseMove}
          onClick={onClick}
          onLoad={() => {
            const map = mapRef.current?.getMap()
            if (map) {
              const refreshIcons = () => {
                for (const metric of mapMetrics) {
                  for (const item of metric.legendItems) {
                    ensureMarkerImage(map, item.iconId)
                  }
                }
                ensureMarkerImage(map, fallbackMarkerIconId)
              }
              if (!markerIconsBound.current) {
                markerIconsBound.current = true
                map.on('styleimagemissing', (event) => {
                  ensureMarkerImage(map, event.id)
                })
                map.on('style.load', refreshIcons)
              }
              refreshIcons()
            }
            queueMicrotask(resizeMap)
          }}
        >
          <NavigationControl position="bottom-right" showCompass={false} />
          {regions ? (
          <Source id="school-regions" type="geojson" data={regions}>
            <Layer
              id={REGION_FILL_LAYER_ID}
              type="fill"
              paint={{
                'fill-color': [
                  'match',
                  ['to-number', ['get', 'REGION']],
                  1,
                  '#93c5fd',
                  2,
                  '#86efac',
                  3,
                  '#fcd34d',
                  4,
                  '#fda4af',
                  5,
                  '#c4b5fd',
                  6,
                  '#fdba74',
                  '#cbd5e1',
                ],
                'fill-opacity': 0.28,
              }}
            />
            <Layer
              id={REGION_LINE_LAYER_ID}
              type="line"
              paint={{
                'line-color': '#475569',
                'line-width': 1.25,
                'line-opacity': 0.75,
              }}
            />
          </Source>
          ) : null}
          <Source id="school-sites" type="geojson" data={displayData}>
            <Layer
              id={SCHOOL_LAYER_ID}
              type="symbol"
              layout={{
                'icon-image': activeMetric.iconExpression,
                'icon-size': [
                  'case',
                  ['==', ['to-string', ['get', 'FCPS_School ID']], selectedId],
                  0.66,
                  0.52,
                ],
                'icon-allow-overlap': true,
                'icon-ignore-placement': true,
              }}
              paint={{
                'icon-opacity': circleOpacity,
              }}
            />
          </Source>
        </Map>
      </div>

      {draftWatermark}
      {legend}

      {selectedSchool ? (
        <SchoolPopup
          school={selectedSchool}
          onClose={() => onSelectSchool(null)}
        />
      ) : selectedRegion ? (
        <RegionPopup
          name={selectedRegion.name}
          x={selectedRegion.x}
          y={selectedRegion.y}
          onClose={() => setSelectedRegion(null)}
        />
      ) : null}
    </div>
  )
}
