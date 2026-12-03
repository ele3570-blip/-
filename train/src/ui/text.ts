import type { CarKind, CrateTier, FacilityType, JobKind, LocoStat, TrainType } from '../core/types'

/** 화면에 나오는 모든 한국어 문구. */
export const T = {
  newGame: { button: '새 게임', title: '새 게임', warn: '지금 게임은 모두 지워지고 처음부터 시작합니다. 되돌릴 수 없습니다.', confirm: '지우고 새로 시작' },
  delivered: '배달 완료', devTopUp: '개발 충전', coins: '코인', tickets: '티켓', trainList: '기차', garage: '차고', shop: '상점', missions: '미션', licenses: '사업권', close: '닫기',
  trainType: { steam: '증기 기관차', diesel: '디젤 기관차', electric: '전기 기관차', highspeed: '고속열차', maglev: '자기부상열차' } as Record<TrainType, string>,
  car: { passenger: '객차', cargo: '화물차', fuel: '연료차' } as Record<CarKind, string>,
  job: { passenger: '승객', cargo: '화물', crate: '상자' } as Record<JobKind, string>,
  crate: { common: '일반 상자', rare: '고급 상자', special: '특급 상자' } as Record<CrateTier, string>,
  facility: { restaurant: '음식점', store: '편의점', hotel: '호텔', warehouse: '창고', garage: '정비소', souvenir: '기념품점' } as Record<FacilityType, string>,
  facilityDesc: {
    restaurant: '이 역에 승객을 내려 주면 보상 +30%',
    store: '이 역에서 출발한 일감 보상 +20%',
    hotel: '먼 곳으로 가는 일감이 더 자주 생김',
    warehouse: '적재 칸 +3',
    garage: '연료가 2배 빨리 참',
    souvenir: '상자 배달 일감이 3배 자주 생김',
  } as Record<FacilityType, string>,
  stat: { speed: '속도', pull: '견인력', eff: '연료 효율' } as Record<LocoStat, string>,
  station: {
    owned: '내 역', notOwned: '아직 사지 않은 역', buy: '역 사기', level: '등급', upgrade: '역 업그레이드',
    storage: '적재 칸', nextLevel: '업그레이드하면', facilities: '시설', build: '짓기', waiting: '기다리는 일감', none: '없음',
    passThrough: '사지 않은 역은 지나갈 수만 있습니다.',
  },
  trainListUi: { title: '기차 목록', moving: '운행 중', parked: '정차 중', at: '정차', show: '보기', jobs: '일감', none: '기차가 없습니다' },
  train: {
    fuel: '연료', cars: '편성', route: '노선', editRoute: '노선 편집', saveRoute: '노선 저장', cancel: '취소',
    pickDest: '목적지 찍기', pickingDest: '지금 역에서 가까운 역부터 목적지까지 차례로 누르세요 (초록 고리). 마지막으로 고른 역을 다시 누르면 취소됩니다', depart: '출발', routeColor: '노선 색', carsHelp: '객차 한 칸에 승객 일감 1개, 화물차 한 칸에 화물·상자 일감 1개를 싣습니다. 연료차는 달릴 수 있는 거리를 늘립니다.', passOnly: '사지 않은 역은 지나가기만 합니다. 내 역까지 더 고르세요', undoStop: '한 칸 취소', notNextStop: '지금 고른 역과 노선으로 바로 이어진 역을 누르세요', editingRoute: '지도에서 구간을 눌러 넣고 빼세요',
    remaining: '남은 시간', fastArrive: '빠른 도착', refuel: '즉시 충전', load: '싣기', unload: '내리기',
    onboard: '실은 일감', here: '이 역의 일감', attach: '붙이기', detach: '떼기', upgrades: '기관차 업그레이드',
    moving: '달리는 중', parkedAt: '정차 중', noRoute: '노선이 없습니다', to: '→',
  },
  segment: { title: '구간', tracks: '선로', upgrade: '선로 늘리기', buy: '선로 구입', none: '선로 없음', km: 'km' },
  garageUi: {
    parts: '부품', toLoco: '기관차로 교환', toFuel: '연료차로 교환', locos: '보유 기관차', fuelCars: '보유 연료차',
    newTrain: '새 기차 만들기', at: '출발역', cars: '보유 차량', buy: '사기',
  },
  shopUi: { have: '보유', open: '열기', buy: '사기', odds: '확률표(%)', got: '획득' },
  missionUi: { daily: '오늘의 미션', claim: '받기', claimed: '받음', achievements: '업적', done: '달성' },
  licenseUi: { owned: '보유', soon: '준비 중' },
  missionName: {
    deliver: (n: number) => `일감 ${n}개 배달`,
    deliverTo: (n: number, st: string) => `${st}(으)로 ${n}번 배달`,
    earn: (n: number) => `코인 ${n.toLocaleString()} 벌기`,
    openCrate: (n: number) => `상자 ${n}개 열기`,
  },
  achievement: {
    firstStation: '첫 역 구매', tenStations: '역 10개 보유', firstLocomotive: '첫 기관차 조립',
    firstTransfer: '첫 환승 배달', hundredDeliveries: '일감 100개 배달', farEnds: '삿포로와 쿤밍에 모두 배달',
  } as Record<string, string>,
  achieved: '업적 달성',
  reasons: {
    notEnoughCoins: '코인이 모자랍니다', notEnoughTickets: '티켓이 모자랍니다', notEnoughFuel: '연료가 모자랍니다',
    notInRoute: '노선 안의 역이 아닙니다', destNotOwned: '사지 않은 역에는 설 수 없습니다', trainMoving: '달리는 중입니다',
    trainNotMoving: '정차 중입니다', alreadyHere: '이미 이 역에 있습니다', routeDuplicate: '같은 구간이 두 번 들어 있습니다', routeEmpty: '구간을 하나 이상 넣으세요', routeNotConnected: '노선이 끊겨 있습니다',
    routeMissingCurrentStation: '기차가 서 있는 역이 노선에 있어야 합니다', segmentLocked: '사업권이 없는 구간입니다',
    trackFull: '선로가 꽉 찼습니다. 선로를 늘리세요', noTrack: '선로가 없는 구간입니다. 선로를 구입하세요', noFreeCar: '빈 칸이 없습니다', jobNotHere: '이 역의 일감이 아닙니다',
    jobNotOnTrain: '이 기차에 실린 일감이 아닙니다', stationNotOwned: '내 역이 아닙니다', storageFull: '적재 칸이 꽉 찼습니다',
    alreadyOwned: '이미 가지고 있습니다', regionLocked: '사업권이 없습니다', regionUnavailable: '아직 준비 중입니다',
    maxLevel: '최대 단계입니다', noFacilitySlot: '시설 칸이 없습니다. 역을 업그레이드하세요', facilityExists: '이미 지은 시설입니다',
    noCrate: '상자가 없습니다', notEnoughParts: '부품이 모자랍니다', fuelTypeMismatch: '같은 종류 연료차만 붙일 수 있습니다',
    tooManyCars: '더 붙일 수 없습니다', noCarInInventory: '차고에 그 차량이 없습니다', carNotEmpty: '짐이 실린 칸입니다',
    noLocomotive: '기관차가 없습니다', notAtOwnedStation: '내 역에 서 있을 때만 할 수 있습니다', fuelFull: '연료가 가득합니다',
    notComplete: '아직 달성하지 못했습니다', alreadyClaimed: '이미 받았습니다',
  } as Record<string, string>,
}

export function reasonText(reason: string): string {
  return T.reasons[reason] ?? reason
}

export function fmtTime(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
