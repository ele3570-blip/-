"""전국 기차역 게임 데이터 → train/web/data.js

사용법: python3 train/scripts/build_train_data.py

입력 (train/data/raw/)
- korail_station_ridership_2025.csv : 한국철도공사 역별 승하차 현황(2025년 1년 합계)
- ktx_station_ridership_2023.csv     : 한국철도공사 KTX 상하행 역별 승하차(월별) → 역별 KTX 비율
- wikidata_stations.json             : 위키데이터 한국 철도역 좌표(SPARQL 결과)
- skorea_provinces_geo_simple.json   : 시도 경계(통계청 2013, southkorea-maps)
- skorea_municipalities_geo_simple.json : 시군구 경계(같은 출처) → 역이 속한 시군 판정

선로(노선별 역 순서)는 아래 LINES에 직접 적었다. 무궁화~KTX가 서는 역만 넣고,
수도권 전철·도시철도 전용역은 뺀다. 역 사이 거리는 train/data/rail_geom.json(OpenStreetMap 선로, build_rail_geom.py로 만듦)의 실제 선로 길이를 쓰고(지도는 직선으로 그림), 없는 구간만 직선거리 × 선형 보정(CURVE).
"""
import csv, json, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'data', 'raw')
OUT = os.path.join(ROOT, 'web', 'data.js')

# ───────── 선로 ─────────
# kind: conv(일반선) / hs(고속선). elec: 전철화. dbl: 복선. vmax: 선로 최고속도(km/h)
# 역 이름은 승하차 자료의 역명과 같아야 한다.
LINES = [
    ('gyeongbu', '경부선', 'conv', True, True, 150,
     '서울 용산 영등포 안양 수원 오산 서정리 평택 성환 천안 전의 조치원 부강 신탄진 대전 옥천 이원 지탄 심천 각계 영동 황간 추풍령 김천 구미 약목 왜관 신동 서대구 대구 동대구 경산 남성현 청도 상동 밀양 삼랑진 원동 물금 화명 구포 부산'),
    ('gyeongbu_hs', '경부고속선', 'hs', True, True, 300,
     '서울 광명 천안아산 오송 대전 김천구미 동대구 경주 울산 부산'),
    ('honam_hs', '호남고속선', 'hs', True, True, 300,
     '오송 공주 익산 정읍 광주송정 제주'),  # 광주송정–제주 바로(해저터널, 구상)
    ('honam', '호남선', 'conv', True, True, 150,
     '대전 서대전 계룡 연산 논산 강경 함열 익산 김제 신태인 정읍 백양사 장성 광주송정 나주 다시 함평 무안 몽탄 일로 임성리 목포 제주 서귀포'),  # 목포–제주 해저터널(호남고속철도 제주 연장 구상, 게임에서는 일반선)
    ('jeolla', '전라선', 'conv', True, True, 150,
     '익산 삼례 전주 임실 오수 남원 곡성 구례구 순천 여천 여수엑스포'),
    ('janghang', '장항선', 'conv', False, False, 120,
     '천안 아산 온양온천 신창 도고온천 신례원 예산 삽교 홍성 광천 청소 대천 웅천 판교(충남) 서천 장항 군산 대야 익산'),
    ('seohae', '서해선', 'conv', True, True, 150, '홍성 합덕 인주 안중 향남 화성시청 서화성'),
    ('chungbuk', '충북선', 'conv', True, False, 120,
     '조치원 오송 청주 오근장 청주공항 증평 음성 주덕 충주 삼탄 봉양 제천'),
    ('jungang', '중앙선', 'conv', True, True, 150,
     '서울 청량리 상봉 덕소 양평 용문 지평 석불 일신 매곡 양동 삼산 서원주 원주 제천 단양 풍기 영주 안동 의성 군위 영천 아화 경주'),
    ('daegu', '대구선', 'conv', True, True, 150, '동대구 하양 영천'),
    ('gangneung', '강릉선', 'hs', True, True, 250, '서울 청량리 양평 서원주 만종 횡성 둔내 평창 진부 강릉'),  # 서울–원주는 게임용 고속선(실제는 중앙선 경유)
    ('jungbu', '중부내륙선', 'conv', True, False, 230,
     '서울 수서 판교(경기) 부발 가남 감곡장호원 앙성온천 충주 살미 수안보온천 연풍 문경 점촌 함창 상주 청리 김천'),  # 위로 수서(SRT)–서울, 아래로 문경–점촌에서 옛 경북선 선로를 따라 김천
    ('gyeongbuk', '경북선(점촌~영주)', 'conv', False, False, 100, '점촌 용궁 개포 예천 영주'),  # 김천–점촌은 중부내륙선에 합침
    ('yeongdong', '영동선', 'conv', True, False, 100,
     '영주 봉화 춘양 임기 현동 분천 양원 승부 석포 철암 동백산 도계 신기 동해 묵호 정동진 강릉'),
    ('taebaek', '태백선', 'conv', True, False, 100, '제천 쌍룡 영월 예미 민둥산 사북 고한 태백 동백산'),
    ('samcheok', '삼척선', 'conv', False, False, 80, '동해 추암 삼척해변 삼척'),
    ('ulleung', '울릉선', 'conv', True, False, 120, '동해 울릉 독도'),  # 동해–울릉도–독도 해저터널(게임 구상)
    ('donghae', '동해선', 'conv', True, False, 150,
     '부전 센텀 신해운대 기장 남창 태화강 북울산 경주 서경주 안강 포항 월포 장사 강구 영덕 영해 고래불 후포 평해 기성 매화 울진 죽변 흥부 옥원 임원 근덕 삼척'),
    ('bujeon', '가야선', 'conv', True, True, 100, '부산 부전'),
    ('gyeongjeon_e', '경전선(삼랑진~진주)', 'conv', True, True, 150,
     '삼랑진 한림정 진영 진례 창원중앙 창원 마산 중리 함안 군북 반성 진주'),
    ('gyeongjeon_m', '경전선(진주~순천)', 'conv', False, False, 120, '진주 완사 북천 횡천 하동 진상 광양 순천'),
    ('gyeongjeon_w', '경전선(순천~광주송정)', 'conv', False, False, 100,
     '순천 벌교 조성 예당 득량 보성 명봉 이양 능주 화순 효천 서광주 광주송정'),
    ('namhae', '남해선', 'conv', True, False, 150, '임성리 영암 해남 강진 전남장흥 장동 신보성 보성'),
    ('gyeongui', '경의선', 'conv', True, True, 120, '서울 행신 대곡 임진강 도라산'),  # 도라산에서 북한 평부선으로
    ('gyooe', '교외선', 'conv', False, False, 80, '대곡 원릉 일영 장흥 송추 의정부'),
    ('gyeongwon', '경원선', 'conv', True, True, 100, '청량리 의정부 동두천 연천 신탄리 백마고지'),  # 백마고지에서 북한 평강(강원선)으로(nk_data)
    # 춘천–속초 동서고속화철도(공사 중, 단선 전철 250km/h)
    ('dongseo', '동서고속화철도', 'conv', True, False, 250, '춘천 화천 양구 인제 백담 속초'),
    ('gyeongchun', '경춘선', 'conv', True, True, 180, '상봉 춘천'),
    # 동해북부선(공사 중, 단선 전철 200km/h): 강릉–제진. 제진에서 북한 동해선(금강산청년)으로 이어짐(nk_data)
    ('donghae_bukbu', '동해북부선', 'conv', True, False, 200, '강릉 주문진 양양 속초 간성 제진'),
]
# 아직 개통 안 한 역(승하차 자료 없음): 하루 승차·하차 추정(비슷한 규모 강원 동해안 역: 동해 1,160 · 묵호 620 · 정동진 350명)
PLANNED_ON = {'주문진': 400, '양양': 500, '속초': 1500, '간성': 250, '제진': 100,
              '수서': 24000,
              '연천': 600, '신탄리': 100, '백마고지': 150,  # 경원선 연천 이북: 코레일 자료에 없음
              '화천': 200, '양구': 250, '인제': 300, '백담': 200,
              '제주': 5000, '서귀포': 1500, '울릉': 700, '독도': 400}  # 제주: 철도가 없어 추정(제주 오가는 항공 하루 약 8만 명 중 일부만 철도로)  # 동서고속화철도 계획 역  # 수서: SRT(SR 운영)라 코레일 자료에 없음 → SRT 승차 대략값
CURVE = {'conv': 1.15, 'hs': 1.05}
# 실제 선로 모양이 없는 구간의 실제 거리(km): 중앙선 서울–청량리(용산·왕십리 경유, KTX-이음이 다니는 길)
KM_FIX = {('jungang', '서울', '청량리'): 12.9,
          ('honam', '목포', '제주'): 167.0, ('honam_hs', '광주송정', '제주'): 225.0, ('ulleung', '동해', '울릉'): 161.0, ('ulleung', '울릉', '독도'): 88.0}  # 제주 해저터널 구상: 목포–해남–보길도–추자도–제주 약 167km

# 위키데이터에 없거나 같은 이름이 여럿인 역(lon, lat)
COORD_FIX = {
    '경주': (129.138889, 35.798333),   # 옛 신경주역 자리(2021년 이름 변경)
    '서경주': (129.1800141, 35.8849466),
    '양원': (129.092, 36.9648),
    '장동': (126.9961, 34.7538),
    '신기': (129.0780, 37.3550),
    '판교(경기)': (127.111137, 37.394762),
    '김천구미': (128.18, 36.1131),
    '삼산': (127.7797374, 37.3922547),
    '연산': (127.2007488, 36.2122515),
    '용문': (127.5945, 37.4823),
    '대곡': (126.8112, 37.6315),
    # 동해북부선 계획 역(대략 위치)
    '주문진': (128.8215, 37.8930), '양양': (128.6370, 38.0580), '속초': (128.5740, 38.1960),
    '간성': (128.4650, 38.3780), '제진': (128.4080, 38.5520), '수서': (127.1043, 37.4875), '제주': (126.4930, 33.5070), '서귀포': (126.5600, 33.2530), '울릉': (130.9050, 37.4850), '독도': (131.8671, 37.2417),
    '화천': (127.7080, 38.1060), '양구': (127.9900, 38.1050), '인제': (128.1700, 38.0690), '백담': (128.3700, 38.1650),
}
COORD_MID = {'일신': ('석불', '매곡'), '판교(충남)': ('웅천', '서천')}  # 좌표 없음 → 이웃 역 가운데

# 지역(개방 단위). 시군 이름 → 지역. 시작 지역은 대구권
REGIONS = [
    ('daegu', '대구권', ['대구', '경산시', '구미시', '칠곡군', '영천시', '청도군', '김천시', '군위군', '성주군', '고령군']),
    ('gyeongbuk_e', '경북 동해안', ['경주시', '포항시', '영덕군', '울진군', '울릉군']),
    ('gyeongbuk_n', '경북 북부', ['안동시', '영주시', '상주시', '문경시', '예천군', '의성군', '봉화군', '영양군', '청송군']),
    ('busan', '부산·울산', ['부산', '울산', '양산시']),
    ('gyeongnam', '경남', ['경상남도']),
    ('chungcheong', '대전·충남·세종', ['대전', '충청남도', '세종']),
    ('chungbuk', '충북', ['충청북도']),
    ('capital', '수도권', ['서울', '경기도', '인천']),
    ('gangwon', '강원', ['강원도']),
    ('jeonbuk', '전북', ['전라북도']),
    ('jeonnam', '광주·전남', ['광주', '전라남도']),
    ('jeju', '제주', ['제주특별자치도']),
]

# 독도(경상북도 울릉군): 경계 자료가 너무 작아 빠지므로 동도·서도를 직접 넣음(지도에서 보이게 조금 크게)
import math as _m
DOKDO = [(131.8697, 37.2412), (131.8644, 37.2421)]  # 동도, 서도
def _islet(lon, lat, r=0.004, n=10):
    return [[round(lon + r * _m.cos(2 * _m.pi * k / n) / _m.cos(_m.radians(lat)), 4), round(lat + r * _m.sin(2 * _m.pi * k / n), 4)] for k in range(n + 1)]

# 지도 위 지역 이름 위치(겹치는 곳만 손으로)
LABEL_FIX = {'gyeongnam': [128.1, 35.3], 'busan': [129.2, 35.55]}

METRO_WORDS = ('도시철도', '지하철', '수도권 전철', '경전철', '신분당선')


def km(a, b):
    kx = 111.32 * math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110.54)


def point_in_ring(x, y, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]; xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def polys(geom):
    return geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]


def locate(x, y, feats):
    for f in feats:
        for p in polys(f['geometry']):
            if point_in_ring(x, y, p[0]):
                return f['properties']
    # 경계 단순화로 해안 역이 밖에 떨어질 수 있음 → 가장 가까운 꼭짓점
    best, bd = None, 1e9
    for f in feats:
        for p in polys(f['geometry']):
            for q in p[0][::3]:
                d = (q[0] - x) ** 2 + (q[1] - y) ** 2
                if d < bd: best, bd = f['properties'], d
    return best


import nk_data as NK
_nkc = json.load(open(os.path.join(RAW, 'nk_stations.json'), encoding='utf-8'))


def _nk_names():
    """북한 역: OSM 이름 → 게임 이름(남한 역과 겹치면 '(북)')"""
    sk = set()
    for *_x, seq in LINES: sk.update(seq.split())
    out = {}
    for *_x, seq in NK.NK_LINES:
        for s in seq.split():
            if s not in _nkc: out[s] = s; continue  # 도라산(남한 역)
            n = NK.RENAME.get(s, s)
            out[s] = n + '(북)' if n in sk else n
    return out


NK_NAME = _nk_names()
NK_LINES = [(lid, nm, k, e, d, v, ' '.join(NK_NAME[x] for x in seq.split())) for lid, nm, k, e, d, v, seq in NK.NK_LINES]
NK_COORD = {NK_NAME[k]: tuple(v) for k, v in _nkc.items()}

# 일본: 이름이 한국 역과 겹치면 '(일)'. 부산은 해저터널의 한국 쪽 끝(같은 역)
import jp_data as JP
_jpc = json.load(open(os.path.join(RAW, 'jp_stations.json'), encoding='utf-8'))
_jpc.update(JP.FIX)


def _jp_names():
    kr = set(NK_NAME.values())
    for *_x, seq in LINES: kr.update(seq.split())
    out = {}
    for *_x, seq, _c in JP.JP_LINES:
        for s in seq.split():
            out[s] = s if s not in _jpc or s not in kr else s + '(일)'
    return out


JP_NAME = _jp_names()
JP_LINES = [(lid, nm, k, e, d, v, ' '.join(JP_NAME[x] for x in seq.split())) for lid, nm, k, e, d, v, seq, _c in JP.JP_LINES]
LINE_COUNTRY = {lid: c for lid, *_x, c in JP.JP_LINES}
JP_COORD = {JP_NAME.get(k, k): (v[0], v[1]) for k, v in _jpc.items() if k in JP_NAME}
# 중국: 이름이 겹치면 '(중)'. 신의주·남양은 북한 쪽 국경역(같은 역)
import cn_data as CN


def _cn_names():
    taken = set(NK_NAME.values()) | set(JP_NAME.values())
    for *_x, seq in LINES: taken.update(seq.split())
    out = {}
    for *_x, seq, _c in CN.CN_LINES:
        for s in seq.split():
            out[s] = s if s not in CN.STATIONS or s not in taken else s + '(중)'
    return out


CN_NAME = _cn_names()
CN_LINES = [(lid, nm, k, e, d, v, ' '.join(CN_NAME[x] for x in seq.split())) for lid, nm, k, e, d, v, seq, _c in CN.CN_LINES]
LINE_COUNTRY.update({lid: c for lid, *_x, c in CN.CN_LINES})
LINE_CROSS = {'jp_tunnel': ['ktx', 'shinkansen']}
LINE_CROSS.update({lid: CN.CROSS[c] for lid, *_x, c in CN.CN_LINES if c in CN.CROSS})
CN_COORD = {CN_NAME[k]: (v[0], v[1]) for k, v in CN.STATIONS.items() if k in CN_NAME}
ALL_LINES = LINES + NK_LINES + JP_LINES + CN_LINES
# 끝과 끝이 이어지는 같은 축의 선로는 하나로 합침(새 id, 이름, [합칠 선로 id들]). 속성(종류·전철·복선·속도)은 첫 선로를 따름
MERGES = [
    ('gyeongjeon', '경전선', ['gyeongjeon_e', 'gyeongjeon_m', 'gyeongjeon_w']),          # 삼랑진–진주–순천–광주송정
    ('donghae', '동해선', ['bujeon', 'donghae', 'samcheok']),                             # 부산–부전–포항–삼척–동해
    ('gyeongui', '경의선', ['gyeongui', 'pyongbu', 'pyongui']),                           # 서울–도라산–평양–신의주
    ('gyeongwon', '경원선', ['gyeongwon', 'gyeongwon_nk', 'gangwon_n']),                  # 청량리–백마고지–평강–원산–고원
    ('donghae_bukbu', '동해북부선', ['donghae_bukbu', 'donghae_nk', 'geumgang']),          # 강릉–제진–금강산–안변
    ('gyeongchun', '경춘선·동서고속화철도', ['gyeongchun', 'dongseo']),                    # 상봉–춘천–속초
    ('jp_tokaido_sanyo_s', '도카이도·산요 신칸센', ['jp_tokaido_s', 'jp_sanyo_s']),        # 도쿄–신오사카–하카타
    ('jp_tohoku_hokkaido_s', '도호쿠·홋카이도 신칸센', ['jp_tohoku_s', 'jp_hokkaido_s']),  # 도쿄–신아오모리–신하코다테호쿠토
]
def _rev(g):
    return g and {**g, 'pts': g['pts'][::-1] if g.get('pts') else g.get('pts')}
def _merge(all_lines):
    by = {l[0]: l for l in all_lines}
    out, used = [], set()
    for nid, nm, parts in MERGES:
        seq = by[parts[0]][6].split()
        for pid in parts[1:]:
            q = by[pid][6].split()
            if q[0] == seq[-1]: seq += q[1:]
            elif q[-1] == seq[-1]: seq += q[::-1][1:]
            elif q[-1] == seq[0]: seq = q[:-1] + seq
            elif q[0] == seq[0]: seq = q[::-1][:-1] + seq
            else: raise SystemExit(f'합칠 수 없음: {nid} {pid}')
        used.update(parts)
        f = by[parts[0]]
        if parts[0] in LINE_COUNTRY: LINE_COUNTRY[nid] = LINE_COUNTRY[parts[0]]
        by[nid] = (nid, nm, f[2], f[3], f[4], f[5], ' '.join(seq))
    first = {m[2][0]: m[0] for m in MERGES}
    for l in all_lines:
        if l[0] in first: out.append(by[first[l[0]]])
        elif l[0] not in used: out.append(l)
    return out
KIND_OF = {l[0]: l[2] for l in ALL_LINES}
MERGED_FROM = {nid: parts for nid, _n, parts in MERGES}
ALL_LINES = _merge(ALL_LINES)


def all_coords():
    c = dict(station_coords()); c.update(NK_COORD); c.update(JP_COORD); c.update(CN_COORD); return c


def used_stations():
    used = []
    for *_x, seq in LINES:
        for st in seq.split():
            if st not in used: used.append(st)
    return used


def station_coords():
    """역 이름 → (lon, lat). 위키데이터 + 수동 보정"""
    wd = {}
    for b in json.load(open(os.path.join(RAW, 'wikidata_stations.json'), encoding='utf-8'))['results']['bindings']:
        n = b['sLabel']['value']
        n = n[:-1] if n.endswith('역') else n
        lon, lat = map(float, b['c']['value'][6:-1].split())
        lines = b.get('lines', {}).get('value', '')
        wd.setdefault(n, []).append((lon, lat, lines))

    used = used_stations()
    coord = {}
    for s in used:
        if s in COORD_FIX: coord[s] = COORD_FIX[s]; continue
        if s in COORD_MID: continue
        c = wd.get(s)
        if not c: sys.exit(f'좌표 없음: {s}')
        main_ = [x for x in c if not any(w in x[2] for w in METRO_WORDS)] or c
        coord[s] = main_[0][:2]
    for s, (a, b) in COORD_MID.items():
        coord[s] = ((coord[a][0] + coord[b][0]) / 2, (coord[a][1] + coord[b][1]) / 2)

    return coord


def load_geom():
    """실제 선로 모양·길이(build_rail_geom.py 결과). 없으면 직선"""
    p = os.path.join(ROOT, 'data', 'rail_geom.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}


def main():
    global GEOM
    GEOM = load_geom()
    print(f'실제 선로 모양: {len(GEOM)}개 구간', file=sys.stderr)
    rows = list(csv.DictReader(open(os.path.join(RAW, 'korail_station_ridership_2025.csv'), encoding='utf-8')))
    rid = {r['역명']: (int(r['승차인원']), int(r['하차인원'])) for r in rows}
    for n, on in PLANNED_ON.items(): rid.setdefault(n, (on * 365, on * 365))

    # KTX 비율: 2023년 역별 KTX 승차 ÷ 전체 승차(2025)
    ktx = {}
    for r in csv.DictReader(open(os.path.join(RAW, 'ktx_station_ridership_2023.csv'), encoding='utf-8')):
        if r['운행년월'].startswith('2023'):
            n = {'신경주': '경주', '김천(구미)': '김천구미'}.get(r['정차역'], r['정차역'])
            ktx[n] = ktx.get(n, 0) + int(r['하행_승차인원수']) + int(r['상행_승차인원수'])

    used = used_stations()
    missing = [s for s in used if s not in rid]
    if missing: sys.exit(f'승하차 자료에 없는 역: {missing}')
    coord = station_coords()

    muni = json.load(open(os.path.join(RAW, 'skorea_municipalities_geo_simple.json'), encoding='utf-8'))['features']
    prov = json.load(open(os.path.join(RAW, 'skorea_provinces_geo_simple.json'), encoding='utf-8'))['features']
    pcode = {f['properties']['code']: f['properties']['name'] for f in prov}

    def muni_region(m):
        """시군구 → 지역 id (없으면 None: 제주 등)"""
        pn = pcode.get(m['code'][:2], '')
        keys = [m['name'], pn, pn.replace('광역시', '').replace('특별시', '').replace('특별자치시', '')]
        for rid_, _, names in REGIONS:
            for k in keys:
                if any(k == n or (n.endswith(('시', '군')) and k.startswith(n)) for n in names): return rid_
        return None

    def region_of(name):
        lon, lat = coord[name]
        m = locate(lon, lat, muni)
        pn = pcode.get(m['code'][:2], '')
        keys = [m['name'], pn, pn.replace('광역시', '').replace('특별시', '').replace('특별자치시', '')]
        for rid_, _, names in REGIONS:
            for k in keys:
                if any(k == n or (n.endswith(('시', '군')) and k.startswith(n)) for n in names): return rid_, m['name'], pn
        return None, m['name'], pn

    stations = []
    idx = {}
    for s in used:
        reg, si, pn = region_of(s)
        if reg is None: sys.exit(f'지역 판정 실패: {s} {si} {pn}')
        on, off = rid[s]
        idx[s] = len(stations)
        stations.append({'name': s, 'lon': round(coord[s][0], 5), 'lat': round(coord[s][1], 5),
                         'on': round(on / 365), 'off': round(off / 365),
                         'ktx': round(min(1, ktx.get(s, 0) / on), 2) if on else 0,
                         'region': reg, 'si': si})

    # 북한 역: 도(ADM1) 경계로 지역, 승차는 인구로 추정
    adm = json.load(open(os.path.join(RAW, 'prk_adm1.geojson'), encoding='utf-8'))['features']
    adm_region = {n: rid_ for rid_, _, ns in NK.NK_REGIONS for n in ns}
    osm_of = {v: k for k, v in NK_NAME.items()}
    for *_x, seq in NK_LINES:
        for s in seq.split():
            if s in idx: continue
            lon, lat = NK_COORD[s]
            pr = locate(lon, lat, adm)
            pop = NK.POP.get(osm_of[s])
            on = round(pop * NK.RIDE_RATE) if pop else NK.SMALL
            idx[s] = len(stations)
            stations.append({'name': s, 'lon': round(lon, 5), 'lat': round(lat, 5), 'on': on, 'off': on, 'ktx': 0,
                             'region': adm_region[pr['shapeName']], 'si': '', 'est': 1})
            coord[s] = (lon, lat)

    # 북한 승객: 인구 추정을 한국 전체 승차 × NK.TOTAL_RATIO 가 되도록 맞춤(한국보다 조금 적게)
    kr_on = sum(st['on'] for st in stations if not st.get('est') and st['name'] not in PLANNED_ON)  # 추정 승차(계획 역·수서)는 빼고 실제 자료만
    nk_st = [st for st in stations if st.get('est')]
    # 인구를 모르는 작은 역은 소형역(하루 SMALL_ON명), 나머지(도시 역)가 남은 승객을 인구^FLATTEN 비율로 나눔
    small = [st for st in nk_st if st['on'] == NK.SMALL]
    big = [st for st in nk_st if st['on'] != NK.SMALL]
    for st in small: st['on'] = st['off'] = NK.SMALL_ON
    rest = kr_on * NK.TOTAL_RATIO - NK.SMALL_ON * len(small)
    w = {id(st): st['on'] ** NK.FLATTEN for st in big}
    nk_scale = rest / sum(w.values())
    for st in big: st['on'] = st['off'] = round(w[id(st)] * nk_scale)
    print(f'북한 승객: 인구 추정 × {nk_scale:.2f} → 한국 전체의 {NK.TOTAL_RATIO:.0%}', file=sys.stderr)
    # 일본 역: 도(都道府県) 경계로 지역, 승객은 한국 전체 승차 × JP.TOTAL_RATIO 가 되도록 줄임(한국보다 조금 많게)
    jadm = json.load(open(os.path.join(RAW, 'jpn_adm1.geojson'), encoding='utf-8'))['features']
    jreg = {n: rid_ for rid_, _, ns in JP.JP_REGIONS for n in ns}
    jp_used = []
    for *_x, seq in JP_LINES:
        for s in seq.split():
            if s not in idx and s not in jp_used: jp_used.append(s)
    osm_j = {v: k for k, v in JP_NAME.items()}
    jp_tot = sum(_jpc[osm_j[s]][2] for s in jp_used)
    jscale = kr_on * JP.TOTAL_RATIO / jp_tot
    print(f'일본 승객 비율: 실제 하루 승하차 × {jscale:.3f} (일본 주요역 {jp_tot:,} → 한국 전체 승차 {kr_on:,})', file=sys.stderr)
    for s in jp_used:
        lon, lat, ps = _jpc[osm_j[s]]
        reg = JP.TUNNEL_REGION[0] if osm_j[s] in ('쓰시마', '이키') else jreg[locate(lon, lat, jadm)['shapeName']]
        on = max(JP.MIN_ON, round(ps * jscale))
        idx[s] = len(stations)
        stations.append({'name': s, 'lon': round(lon, 5), 'lat': round(lat, 5), 'on': on, 'off': on, 'ktx': 0,
                         'region': reg, 'si': '', 'jp': 1})
        coord[s] = (lon, lat)

    # 중국 역: 성 경계로 지역, 승객은 도시 인구로 추정해 중국 전체 = 한국 전체 × CN.TOTAL_RATIO
    cadm = json.load(open(os.path.join(RAW, 'chn_adm1.geojson'), encoding='utf-8'))['features']
    creg = {n: rid_ for rid_, _, ns in CN.CN_REGIONS for n in ns}
    osm_c = {v: k for k, v in CN_NAME.items()}
    cn_used = []
    for *_x, seq in CN_LINES:
        for s in seq.split():
            if s not in idx and s not in cn_used: cn_used.append(s)
    raw = {s: (CN.STATIONS[osm_c[s]][2] * 1e4 * CN.RIDE_RATE) ** CN.FLATTEN for s in cn_used}
    cscale = kr_on * CN.TOTAL_RATIO / sum(raw.values())
    print(f'중국 승객: 인구 추정^{CN.FLATTEN} × {cscale:.2f} → 한국 전체의 {CN.TOTAL_RATIO:.0%}', file=sys.stderr)
    for s in cn_used:
        lon, lat, _pop = CN.STATIONS[osm_c[s]]
        on = max(100, round(raw[s] * cscale))
        idx[s] = len(stations)
        stations.append({'name': s, 'lon': lon, 'lat': lat, 'on': on, 'off': on, 'ktx': 0,
                         'region': creg[locate(lon, lat, cadm)['shapeName']], 'si': '', 'cn': 1})
        coord[s] = (lon, lat)

    # 역 번호(저장 파일이 씀)를 지난번 data.js와 같게: 예전 역은 예전 순서 그대로, 새 역은 맨 뒤에
    prev = []
    if os.path.exists(OUT):
        txt = open(OUT, encoding='utf-8').read()
        prev = [st['name'] for st in json.loads(txt[txt.index('{'):txt.rindex('}') + 1])['stations']]
    rank = {n: i for i, n in enumerate(prev)}
    # 지난번에 있었는데 이제 어느 선로에도 없는 역(선로를 지운 경우): 번호를 지키려고 빈 역으로 남김(gone, 지역 없음)
    have = {st['name'] for st in stations}
    if prev:
        ptxt = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])['stations']
        for st in ptxt:
            if st['name'] not in have:
                stations.append({'name': st['name'], 'lon': st['lon'], 'lat': st['lat'], 'on': 0, 'off': 0, 'ktx': 0, 'region': '', 'si': '', 'gone': 1,
                                 'was': {'on': st.get('was', st)['on'], 'region': st.get('was', st)['region']}})  # 예전 값(가진 역 돌려줄 때)
                print(f"  - 선로에서 빠진 역(빈 자리로 남김): {st['name']}", file=sys.stderr)
    stations.sort(key=lambda st: rank.get(st['name'], len(prev)))  # 안정 정렬: 새 역끼리는 만든 순서
    idx = {st['name']: i for i, st in enumerate(stations)}

    # 검사: 이웃 역이 너무 멀거나 지그재그면 알림
    lines_out = []
    GPAIR = {}
    for k, g in GEOM.items():
        l_, a, b = k.split('|')
        kd = KIND_OF.get(l_, 'conv')  # 지운·합친 옛 선로 id(동해선 남·북부 등)는 일반선
        GPAIR.setdefault((kd, a, b), g); GPAIR.setdefault((kd, b, a), _rev(g))
    for lid, name, kind, elec, dbl, vmax, seq in ALL_LINES:
        ss = seq.split()
        segs, geo = [], []
        for a, b in zip(ss, ss[1:]):
            # 실제 선로 모양: 합친 선로는 원래 선로 것, 옮긴 구간은 같은 종류(일반선/고속선) 선로의 같은 두 역 것
            g = next((x for pid in [lid, *MERGED_FROM.get(lid, [])] for x in [GEOM.get(f'{pid}|{a}|{b}'), _rev(GEOM.get(f'{pid}|{b}|{a}'))] if x), None) or GPAIR.get((kind, a, b))
            d = g['km'] if g else KM_FIX.get((lid, a, b)) or km(coord[a], coord[b]) * CURVE[kind]
            geo.append(g['pts'] if g else None)
            if not g and d > (90 if kind == 'hs' else 45) and lid not in LINE_COUNTRY: print(f'  ! {name} {a}-{b} {d:.0f}km', file=sys.stderr)
            segs.append(round(d, 1))
        for a, b, c in zip(ss, ss[1:], ss[2:]):
            if km(coord[a], coord[c]) < 0.6 * max(km(coord[a], coord[b]), km(coord[b], coord[c])):
                print(f'  ! {name} 꺾임: {a}-{b}-{c}', file=sys.stderr)
        lines_out.append({'id': lid, 'name': name, 'kind': kind, 'elec': elec, 'dbl': dbl, 'vmax': vmax,
                          'stations': [idx[s] for s in ss], 'km': segs, 'country': LINE_COUNTRY.get(lid, 'kr'),
                          **({'cross': LINE_CROSS[lid]} if lid in LINE_CROSS else {})})

    # 지도 배경: 시도 경계(단순화)
    land = []
    for f in prov:
        for p in polys(f['geometry']):
            ring = p[0]
            if len(ring) < 8: continue
            land.append([[round(q[0], 3), round(q[1], 3)] for q in ring[::2]])

    for lon, lat in DOKDO: land.append(_islet(lon, lat))  # 독도
    for f in adm:  # 북한 도 경계
        for p in polys(f['geometry']):
            ring = p[0]
            if len(ring) < 8: continue
            land.append([[round(q[0], 3), round(q[1], 3)] for q in ring[::2]])
    for f in cadm:  # 중국 성 경계(지역이 아닌 성도 땅으로 그림)
        for p in polys(f['geometry']):
            ring = p[0]
            if len(ring) < 8: continue
            land.append([[round(q[0], 2), round(q[1], 2)] for q in ring])
    for f in jadm:  # 일본 도 경계
        for p in polys(f['geometry']):
            ring = p[0]
            if len(ring) < 8: continue
            land.append([[round(q[0], 3), round(q[1], 3)] for q in ring[::2]])
    regions = ([{'id': r, 'name': n} for r, n, _ in REGIONS] + [{'id': r, 'name': n, 'nk': 1} for r, n, _ in NK.NK_REGIONS]
               + [{'id': JP.TUNNEL_REGION[0], 'name': JP.TUNNEL_REGION[1], 'jp': 1, 'tunnel': 1}] + [{'id': r, 'name': n, 'jp': 1} for r, n, _ in JP.JP_REGIONS]
               + [{'id': r, 'name': n, 'cn': 1} for r, n, _ in CN.CN_REGIONS])
    # 지도에 칠할 지역 모양: 시군구 경계를 지역별로 합침(shapely 필요. 없으면 생략)
    data_extra = {}
    try:
        from shapely.geometry import shape, mapping
        from shapely.ops import unary_union
        parts = {}
        for f in muni:
            rg = muni_region(f['properties'])
            if rg: parts.setdefault(rg, []).append(shape(f['geometry']).buffer(0))
        for f in adm:
            parts.setdefault(adm_region[f['properties']['shapeName']], []).append(shape(f['geometry']).buffer(0))
        for f in jadm:
            parts.setdefault(jreg[f['properties']['shapeName']], []).append(shape(f['geometry']).buffer(0))
        for f in cadm:
            if f['properties']['shapeName'] in creg: parts.setdefault(creg[f['properties']['shapeName']], []).append(shape(f['geometry']).buffer(0))
        # 게임 지역이 아닌 중국 땅(네이멍구·신장·티베트·하이난): 열 수 없는 중국 땅으로 그리게 한 덩어리로
        rest = unary_union([shape(f['geometry']).buffer(0) for f in cadm if f['properties']['shapeName'] not in creg]).buffer(0.002).buffer(-0.002).simplify(0.004)
        rest = [q for q in (list(rest.geoms) if rest.geom_type == 'MultiPolygon' else [rest]) if q.area > 0.0005]
        data_extra['cnRest'] = [[[round(x, 3), round(y, 3)] for x, y in q.exterior.coords] for q in rest]
        print(f"  지역 밖 중국 땅: {', '.join(sorted(f['properties']['shapeName'] for f in cadm if f['properties']['shapeName'] not in creg))}", file=sys.stderr)
        for r in regions:
            if not parts.get(r['id']):  # 해저터널: 지도에 칠할 땅 없음
                r['shape'] = []; r['label'] = LABEL_FIX.get(r['id'], [129.55, 34.05]); continue
            g = unary_union(parts.get(r['id'], [])).buffer(0.002).buffer(-0.002).simplify(0.004)
            polys_ = list(g.geoms) if g.geom_type == 'MultiPolygon' else [g]
            polys_ = [q for q in polys_ if q.area > 0.0005]
            r['shape'] = [[[round(x, 3), round(y, 3)] for x, y in q.exterior.coords] for q in polys_]
            if r['id'] == 'gyeongbuk_e': r['shape'] += [_islet(lon, lat) for lon, lat in DOKDO]  # 독도는 울릉군(경북 동해안)
            big = max(polys_, key=lambda q: q.area)
            pt = big.representative_point()
            r['label'] = LABEL_FIX.get(r['id']) or [round(pt.x, 3), round(pt.y, 3)]
    except ImportError:
        print('  (shapely 없음: 지역 모양 생략)', file=sys.stderr)
    total = sum(st['on'] for st in stations)
    print(f'역 {len(stations)}개, 선로 {len(lines_out)}개, 하루 승차 {total:,}명', file=sys.stderr)
    for r in regions:
        ss = [s for s in stations if s['region'] == r['id']]
        print(f"  {r['name']}: 역 {len(ss)}, 하루 승차 {sum(s['on'] for s in ss):,}", file=sys.stderr)

    marks = [{'name': '울릉도', 'lon': 130.9050, 'lat': 37.4850, 'region': 'gyeongbuk_e'}, {'name': '독도', 'lon': 131.8671, 'lat': 37.2417, 'region': 'gyeongbuk_e'}]  # 지도에 늘 이름을 보여 줄 섬
    # 이웃 나라(러시아·몽골·대만 등): 게임 지역은 아니지만 바다와 구분되게 땅으로 그림(Natural Earth 1:50m, 잘라서 단순화)
    foreign = json.load(open(os.path.join(RAW, 'neighbors.json'), encoding='utf-8'))['countries']
    for c in foreign:  # 이름 자리: 러시아는 극동(한국 가까이)에 보이게
        c['label'] = {'RUS': [134.0, 47.5], 'MNG': [107.0, 46.0]}.get(c['id'], c['label'])
    data = {'stations': stations, 'lines': lines_out, 'regions': regions, 'land': land, 'marks': marks, 'foreign': foreign, **data_extra,
            'source': '한국철도공사 역별 승하차 현황(2025), KTX 역별 승하차(2023), 선로 © OpenStreetMap 기여자(ODbL), 북한 도 경계 geoBoundaries(WFP·OCHA ROAP, CC BY 3.0 IGO), 북한 승차는 인구로 추정, 일본 역별 승하차 국토교통성 국토수치정보(S12-24)·노선 N02-24, 일본 도 경계 geoBoundaries(OSM, ODbL), 중국 성 경계·이웃 나라 Natural Earth(Public Domain), 중국 승차는 도시 인구로 추정·노선은 직선'}
    import slim_data; slim_data.slim(data, log=lambda m: print(m, file=sys.stderr))  # 간이역·가까운 역 정리(v0.78)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('window.GAME_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'→ {OUT} ({os.path.getsize(OUT):,} bytes)', file=sys.stderr)


if __name__ == '__main__':
    main()
