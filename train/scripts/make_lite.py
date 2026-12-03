"""시험판 만들기: 간이역(하루 승차 200명 미만 한국 역)과 광역열차를 뺀 판
- train/web/data_lite.js: 한국 간이역을 선로에서 빼고(앞뒤 거리는 더함) 빈 자리(gone)로 남김. 갈림역·선로 끝 역은 남김
  그다음 가까운 역(MERGE_KM 안, 같은 나라)은 승차가 많은 역 하나로 합침(승하차는 더함, 합쳐진 역은 빈 자리)
  같은 도시 이름 역(김천구미·김천·구미 등)은 NAME_KM 안이면 하나로, MANUAL 묶음(동해·묵호·삼척)도 하나로
- train/web/lite.html: dev.html(개발자용 속도) + window.RAIL_LITE(광역열차 없음, 저장 칸 따로) + data_lite.js
사용법: python3 train/scripts/make_lite.py (make_dev.py 다음에)
"""
import json, os
web = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')
txt = open(os.path.join(web, 'data.js'), encoding='utf-8').read()
d = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
st = d['stations']
REMOVE_LINES = {'gyooe', 'seohae'}  # 시험판에서 지운 선로(교외선, 서해선)
d['lines'] = [l for l in d['lines'] if l['id'] not in REMOVE_LINES]
TRIM_END = {'seohae': '서화성'}  # 선로 끝 간이역 빼기(서해선은 화성시청에서 끝)
for l in d['lines']:
    n = TRIM_END.get(l['id'])
    if n and st[l['stations'][-1]]['name'] == n: l['stations'].pop(); l['km'].pop()
    elif n and st[l['stations'][0]]['name'] == n: l['stations'].pop(0); l['km'].pop(0)
RAISE_ON = {'보성': 200}  # 남길 갈림역은 소형역(승차 200명)으로
for x in st:
    if x['name'] in RAISE_ON and not x.get('gone'): x['on'] = max(x['on'], RAISE_ON[x['name']]); x['off'] = max(x['off'], RAISE_ON[x['name']])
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
# 이름이 같은 도시를 가리키는 역(김천구미·김천·구미, 서대구·동대구, 서원주·원주)은 NAME_KM 안이면 하나로
#  남는 역: 다른 역 이름을 모두 품은 역(김천구미), 없으면 승차가 많은 역
NAME_KM = 15.0
def core(n):
    import re
    return re.sub(r'(역|시청|온천|공항|청년)$', '', re.sub(r'^(서|동|남|북|신)(?=..)', '', n))
def related(a, b):
    A, B = a['name'], b['name']
    return (len(A) >= 2 and A in B) or (len(B) >= 2 and B in A) or (core(A) == core(B) and len(core(A)) >= 2)
root = lambda x: root(into[x]) if x in into else x
keep = [i for i in used if i not in into]
groups = {}
for i in keep:
    for j in keep:
        if i < j and ctry(st[i]) == ctry(st[j]) and related(st[i], st[j]) and dist(st[i], st[j]) < NAME_KM:
            gi, gj = groups.get(i, {i}), groups.get(j, {j})
            g = gi | gj
            for x in g: groups[x] = g
for g in {id(g): g for g in groups.values()}.values():
    k = next((x for x in g if all(st[y]['name'] in st[x]['name'] and core(st[x]['name']) != st[y]['name'] for y in g if y != x)), None)  # 서원주처럼 앞글자만 붙은 이름은 아님
    if k is None: k = max(g, key=lambda x: st[x]['on'])
    for x in g:
        if x != k: into[x] = k
# 손으로 고른 묶음(첫 역 이름으로 남음)
MANUAL = [['동해', '묵호', '삼척'], ['목포', '임성리'], ['태백', '동백산'], ['문경', '점촌']]
byn = {st[i]['name']: i for i in used}
for names in MANUAL:
    k = root(byn[names[0]])
    for n in names[1:]:
        x = root(byn[n])
        if x != k: into[x] = k
for j in list(into): into[j] = root(j)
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
# 어느 선로에도 없는 역(지운 선로에만 있던 역)은 빈 자리로
inline = {x for l in d['lines'] for x in l['stations']}
for i, s in enumerate(st):
    if not s.get('gone') and i not in inline and s['region']:
        st[i] = {'name': s['name'], 'lon': s['lon'], 'lat': s['lat'], 'on': 0, 'off': 0, 'ktx': 0, 'region': '', 'si': '', 'gone': 1, 'was': {'on': s['on'], 'region': s['region']}}
        drop.add(i)
pre = txt[:txt.index('{')]
open(os.path.join(web, 'data_lite.js'), 'w', encoding='utf-8').write(pre + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + txt[txt.rindex('}') + 1:])
left = sum(1 for s in st if kr(s) and not s.get('gone'))
print(f'→ train/web/data_lite.js (뺀·합친 역 {len(drop)}개, 남은 한국 역 {left}개)')
h = open(os.path.join(web, 'dev.html'), encoding='utf-8').read()
h = h.replace('<script src="data.js"></script>', '<script>window.RAIL_LITE = true; // 시험판</script>\n<script src="data_lite.js"></script>', 1)
assert 'data_lite.js' in h
open(os.path.join(web, 'lite.html'), 'w', encoding='utf-8').write(h)
print('→ train/web/lite.html')
