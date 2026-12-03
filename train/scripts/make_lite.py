"""시험판 만들기: 간이역(하루 승차 200명 미만 한국 역)과 광역열차를 뺀 판
- train/web/data_lite.js: 한국 간이역을 선로에서 빼고(앞뒤 거리는 더함) 빈 자리(gone)로 남김. 갈림역·선로 끝 역은 남김
  그다음 가까운 역(MERGE_KM 안, 같은 나라)은 승차가 많은 역 하나로 합침(승하차는 더함, 합쳐진 역은 빈 자리)
- train/web/lite.html: dev.html(개발자용 속도) + window.RAIL_LITE(광역열차 없음, 저장 칸 따로) + data_lite.js
사용법: python3 train/scripts/make_lite.py (make_dev.py 다음에)
"""
import json, os
web = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')
txt = open(os.path.join(web, 'data.js'), encoding='utf-8').read()
d = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
st = d['stations']
deg = {}
for l in d['lines']:
    for i, s in enumerate(l['stations']):
        deg.setdefault(s, set()).add(l['id'])
ends = {l['stations'][0] for l in d['lines']} | {l['stations'][-1] for l in d['lines']}
def kr(s): r = s['region']; return r and not r.startswith(('nk_', 'jp_', 'cn_'))
drop = {i for i, s in enumerate(st) if kr(s) and not s.get('gone') and s['on'] < 200 and i not in ends and len(deg.get(i, ())) < 2}
for l in d['lines']:
    ss, km = [l['stations'][0]], []
    acc = 0
    for s, k in zip(l['stations'][1:], l['km']):
        acc += k
        if s in drop: continue
        ss.append(s); km.append(round(acc, 1)); acc = 0
    l['stations'], l['km'] = ss, km
for i in drop:
    s = st[i]; st[i] = {'name': s['name'], 'lon': s['lon'], 'lat': s['lat'], 'on': 0, 'off': 0, 'ktx': 0, 'region': '', 'si': '', 'gone': 1, 'was': {'on': s['on'], 'region': s['region']}}
# 가까운 역 합치기: 승차 많은 역부터, 아직 안 합쳐진 MERGE_KM 안의 같은 나라 역을 흡수(연쇄 없음)
import math
MERGE_KM = 5.0
def ctry(s): r = s['region']; return 'kr' if kr(s) else r.split('_')[0]
def dist(a, b):
    x = (b['lon'] - a['lon']) * math.cos(math.radians((a['lat'] + b['lat']) / 2)); y = b['lat'] - a['lat']
    return 6371 * math.radians(1) * math.hypot(x, y)
used = sorted({s for l in d['lines'] for s in l['stations']}, key=lambda i: -st[i]['on'])
into, merged = {}, []
for i in used:
    if i in into: continue
    for j in used:
        if j == i or j in into or j in into.values(): continue  # 이미 합쳐졌거나 다른 역을 합친 역은 그대로
        if ctry(st[i]) == ctry(st[j]) and dist(st[i], st[j]) < MERGE_KM:
            into[j] = i
for j, i in into.items():
    a, b = st[i], st[j]
    merged.append(f"{a['name']} ← {b['name']} ({dist(a, b):.1f}km)")
    a['on'] += b['on']; a['off'] += b['off']
for l in d['lines']:
    ss, km = [], []
    for k, s in enumerate(l['stations']):
        s = into.get(s, s)
        if ss and ss[-1] == s:  # 같은 역으로 합쳐진 이웃: 이 구간 거리는 앞 구간에 더함(첫 구간이면 버림)
            if km: km[-1] = round(km[-1] + l['km'][k - 1], 1)
            continue
        if ss: km.append(l['km'][k - 1])
        ss.append(s)
    assert len(set(ss)) == len(ss), (l['id'], [st[x]['name'] for x in ss])
    l['stations'], l['km'] = ss, km
for j in into:
    s = st[j]; st[j] = {'name': s['name'], 'lon': s['lon'], 'lat': s['lat'], 'on': 0, 'off': 0, 'ktx': 0, 'region': '', 'si': '', 'gone': 1, 'was': {'on': s['on'], 'region': s['region']}}
print('합친 역:', ', '.join(merged))
drop |= set(into)
pre = txt[:txt.index('{')]
open(os.path.join(web, 'data_lite.js'), 'w', encoding='utf-8').write(pre + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + txt[txt.rindex('}') + 1:])
left = sum(1 for s in st if kr(s) and not s.get('gone'))
print(f'→ train/web/data_lite.js (뺀·합친 역 {len(drop)}개, 남은 한국 역 {left}개)')
h = open(os.path.join(web, 'dev.html'), encoding='utf-8').read()
h = h.replace('<script src="data.js"></script>', '<script>window.RAIL_LITE = true; // 시험판</script>\n<script src="data_lite.js"></script>', 1)
assert 'data_lite.js' in h
open(os.path.join(web, 'lite.html'), 'w', encoding='utf-8').write(h)
print('→ train/web/lite.html')
