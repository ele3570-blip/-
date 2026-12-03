import { distanceKm } from './geo'

export type StationId = string
export type Country = 'KR' | 'KP' | 'JP' | 'CN' | 'MN'
export type RegionId =
  | 'eastasia' | 'russia' | 'seasia' | 'centralasia' | 'southasia'
  | 'europe' | 'africa' | 'northamerica' | 'southamerica' | 'oceania'

export interface StationDef { id: StationId; name: string; lat: number; lon: number; country: Country; region: RegionId }
export interface SegmentDef { id: string; a: StationId; b: StationId; sea: boolean }
export interface RegionDef { id: RegionId; name: string; price: number; available: boolean }

const S = (id: string, name: string, lat: number, lon: number, country: Country): StationDef =>
  ({ id, name, lat, lon, country, region: 'eastasia' })

export const STATIONS: StationDef[] = [
  S('seoul', '서울', 37.57, 126.98, 'KR'),
  S('gangneung', '강릉', 37.75, 128.88, 'KR'),
  S('daejeon', '대전', 36.35, 127.38, 'KR'),
  S('gwangju', '광주', 35.16, 126.85, 'KR'),
  S('daegu', '대구', 35.87, 128.60, 'KR'),
  S('busan', '부산', 35.18, 129.08, 'KR'),
  S('jeju', '제주', 33.50, 126.53, 'KR'),
  S('pyongyang', '평양', 39.03, 125.75, 'KP'),
  S('sinuiju', '신의주', 40.10, 124.40, 'KP'),
  S('wonsan', '원산', 39.15, 127.44, 'KP'),
  S('chongjin', '청진', 41.80, 129.78, 'KP'),
  S('fukuoka', '후쿠오카', 33.59, 130.40, 'JP'),
  S('hiroshima', '히로시마', 34.39, 132.46, 'JP'),
  S('osaka', '오사카', 34.69, 135.50, 'JP'),
  S('nagoya', '나고야', 35.18, 136.91, 'JP'),
  S('tokyo', '도쿄', 35.68, 139.69, 'JP'),
  S('sendai', '센다이', 38.27, 140.87, 'JP'),
  S('sapporo', '삿포로', 43.06, 141.35, 'JP'),
  S('shenyang', '선양', 41.80, 123.43, 'CN'),
  S('beijing', '베이징', 39.90, 116.40, 'CN'),
  S('harbin', '하얼빈', 45.80, 126.53, 'CN'),
  S('shanghai', '상하이', 31.23, 121.47, 'CN'),
  S('wuhan', '우한', 30.59, 114.31, 'CN'),
  S('guangzhou', '광저우', 23.13, 113.26, 'CN'),
  S('xian', '시안', 34.34, 108.94, 'CN'),
  S('chengdu', '청두', 30.67, 104.07, 'CN'),
  S('kunming', '쿤밍', 25.04, 102.71, 'CN'),
  S('ulaanbaatar', '울란바토르', 47.92, 106.92, 'MN'),
]

const SEA = new Set<string>() // 바다 구간도 땅 구간과 똑같이 실선으로 그린다
const SEGMENT_PAIRS = [
  'seoul-gangneung', 'seoul-daejeon', 'daejeon-gwangju', 'daejeon-daegu', 'daegu-busan', 'gwangju-jeju',
  'seoul-pyongyang', 'pyongyang-sinuiju', 'gangneung-wonsan', 'wonsan-chongjin',
  'busan-fukuoka', 'fukuoka-hiroshima', 'hiroshima-osaka', 'osaka-nagoya', 'nagoya-tokyo', 'tokyo-sendai', 'sendai-sapporo',
  'sinuiju-shenyang', 'shenyang-beijing', 'shenyang-harbin', 'beijing-shanghai', 'beijing-wuhan', 'wuhan-shanghai',
  'wuhan-guangzhou', 'beijing-xian', 'xian-chengdu', 'chengdu-kunming', 'beijing-ulaanbaatar',
]
export const SEGMENTS: SegmentDef[] = SEGMENT_PAIRS.map(id => {
  const [a, b] = id.split('-')
  return { id, a, b, sea: SEA.has(id) }
})

const R = (id: RegionId, name: string, price: number, available = false): RegionDef => ({ id, name, price, available })
export const REGIONS: RegionDef[] = [
  R('eastasia', '동아시아', 0, true),
  R('russia', '러시아', 20000),
  R('seasia', '동남아', 25000),
  R('centralasia', '중앙아시아', 30000),
  R('southasia', '남아시아', 35000),
  R('europe', '유럽', 40000),
  R('africa', '아프리카', 45000),
  R('northamerica', '북미', 50000),
  R('southamerica', '남미', 55000),
  R('oceania', '오세아니아', 60000),
]

const byId = new Map(STATIONS.map(s => [s.id, s]))
export function station(id: StationId): StationDef {
  const s = byId.get(id)
  if (!s) throw new Error(`unknown station ${id}`)
  return s
}

const segById = new Map(SEGMENTS.map(s => [s.id, s]))
export function segment(id: string): SegmentDef {
  const s = segById.get(id)
  if (!s) throw new Error(`unknown segment ${id}`)
  return s
}

export function segmentKm(seg: SegmentDef): number {
  return distanceKm(station(seg.a), station(seg.b))
}
