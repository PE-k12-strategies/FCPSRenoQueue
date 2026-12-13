import type { Feature, FeatureCollection, GeoJsonProperties, Geometry, Position } from 'geojson'

const WEB_MERCATOR_HALF = 20037508.342789244

type RegionsCollection = FeatureCollection<Geometry, GeoJsonProperties>

/** ArcGIS Web Mercator (EPSG:3857) meters to longitude/latitude. */
function mercatorToLngLat(x: number, y: number): [number, number] {
  const lng = (x / WEB_MERCATOR_HALF) * 180
  const latRadians = Math.atan(Math.sinh((y / WEB_MERCATOR_HALF) * Math.PI))
  return [lng, (latRadians * 180) / Math.PI]
}

function isLngLat(x: number, y: number) {
  return Math.abs(x) <= 180 && Math.abs(y) <= 90
}

function transformPosition(position: Position): Position {
  const [x, y, ...rest] = position
  if (typeof x !== 'number' || typeof y !== 'number' || isLngLat(x, y)) {
    return position
  }
  const [lng, lat] = mercatorToLngLat(x, y)
  return [lng, lat, ...rest]
}

function transformCoordinates(coordinates: unknown): unknown {
  if (!Array.isArray(coordinates)) return coordinates
  if (typeof coordinates[0] === 'number') {
    return transformPosition(coordinates as Position)
  }
  return coordinates.map((child) => transformCoordinates(child))
}

function regionNumber(properties: GeoJsonProperties): unknown {
  if (!properties) return undefined
  if (properties.REGION != null && properties.REGION !== '') return properties.REGION
  if (properties.Region != null && properties.Region !== '') return properties.Region
  if (properties.region != null && properties.region !== '') return properties.region
  return undefined
}

/**
 * Mapbox only draws GeoJSON in longitude/latitude. The updated regions file is
 * EPSG:3857 and names the region field `Region` instead of `REGION`.
 */
export function normalizeRegionsGeoJson(data: unknown): RegionsCollection {
  const collection = data as RegionsCollection
  const features = Array.isArray(collection?.features) ? collection.features : []

  const normalized: Feature<Geometry, GeoJsonProperties>[] = features.map((feature) => {
    const geometry = feature.geometry
    const nextGeometry =
      geometry && 'coordinates' in geometry
        ? ({
            ...geometry,
            coordinates: transformCoordinates(geometry.coordinates),
          } as Geometry)
        : geometry
    const region = regionNumber(feature.properties)
    const properties = {
      ...(feature.properties ?? {}),
      ...(region == null ? {} : { REGION: region }),
    }
    return { ...feature, geometry: nextGeometry, properties }
  })

  return { type: 'FeatureCollection', features: normalized }
}
