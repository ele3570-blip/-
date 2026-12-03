export interface LatLon { lat: number; lon: number }

const EARTH_RADIUS_KM = 6371
export const MAP_WIDTH = 3600
export const MAP_HEIGHT = 1800
/** 지도 왼쪽 끝 경도(태평양 중심 지도, 가운데 155°E) */
export const MAP_LEFT_LON = -25

const rad = (d: number) => (d * Math.PI) / 180

export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

export function project(lat: number, lon: number): { x: number; y: number } {
  const shifted = (((lon - MAP_LEFT_LON) % 360) + 360) % 360
  return { x: shifted * (MAP_WIDTH / 360), y: (90 - lat) * (MAP_HEIGHT / 180) }
}
