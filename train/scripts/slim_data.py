"""역 정리(v0.78): 한국에 역이 너무 많아 게임 데이터에서 정리. build_train_data.py가 data.js를 쓰기 전에 부름
- 지운 선로(REMOVE_LINES) 빼기
- 한국 간이역(하루 승차 200명 미만)을 선로에서 빼기(앞뒤 거리는 더함). 갈림역·선로 끝 역은 남김
- 가까운 역(MERGE_KM 안, 같은 나라)은 승차가 많은 역 하나로(연쇄 없음)
- 같은 도시 이름 역(김천구미·김천·구미, 서대구·동대구 등)은 NAME_KM 안이면 하나로, MANUAL 묶음도 하나로
- 빠진·합쳐진 역은 번호를 지키려고 빈 자리(gone)로 남김. 합쳐진 역은 into = 남은 역 번호(예전 저장 옮기기용)
- 선로마다 src: 구간별 원래 역 순서(정리 전). 예전 저장의 산 구간(노선|역|역)을 새 구간으로 옮길 때 씀
"""
import math, re

REMOVE_LINES = {'gyooe', 'seohae', 'gyeongbuk', 'namhae'}  # 교외선, 서해선, 경북선(v0.83), 남해선 임성리–보성(v1.02)
RAISE_ON = {'보성': 200}            # 남길 갈림역은 소형역(승차 200명)으로
SMALL_ON = 200
MERGE_KM = 5.0
NAME_KM = 15.0
# 손으로 고른 묶음(첫 역으로 남음). 단둥(중국)은 신의주(북한)로: 압록강 국경철도는 없어지고 선단 고속철이 신의주에서 시작
MANUAL = [['동해', '묵호', '삼척'], ['목포', '임성리'], ['태백', '동백산'], ['문경', '점촌'], ['신의주', '단둥']]


def _kr(s):
    r = s['region']
    return bool(r) and not r.startswith(('nk_', 'jp_', 'cn_'))


def _ctry(s):
    return 'kr' if _kr(s) else s['region'].split('_')[0]


def _dist(a, b):
    x = (b['lon'] - a['lon']) * math.cos(math.radians((a['lat'] + b['lat']) / 2)); y = b['lat'] - a['lat']
    return 6371 * math.radians(1) * math.hypot(x, y)


def _core(n):
    return re.sub(r'(역|시청|온천|공항|청년)$', '', re.sub(r'^(서|동|남|북|신)(?=..)', '', n))


def _related(a, b):
    A, B = a['name'], b['name']
    return (len(A) >= 2 and A in B) or (len(B) >= 2 and B in A) or (_core(A) == _core(B) and len(_core(A)) >= 2)


def _gone(s, into=None):
    g = {'name': s['name'], 'lon': s['lon'], 'lat': s['lat'], 'on': 0, 'off': 0, 'ktx': 0, 'region': '', 'si': '', 'gone': 1,
         'was': s.get('was') or {'on': s['on'], 'region': s['region']}}
    if into is not None: g['into'] = into
    return g


def slim(d, log=print):
    st, lines = d['stations'], d['lines']
    lines[:] = [l for l in lines if l['id'] not in REMOVE_LINES]
    for l in lines: l['src'] = [[a, b] for a, b in zip(l['stations'], l['stations'][1:])]
    for x in st:
        if x['name'] in RAISE_ON and not x.get('gone'):
            x['on'] = max(x['on'], RAISE_ON[x['name']]); x['off'] = max(x['off'], RAISE_ON[x['name']])
    # 1) 간이역 빼기
    deg = {}
    for l in lines:
        for s in l['stations']: deg.setdefault(s, set()).add(l['id'])
    ends = {l['stations'][0] for l in lines} | {l['stations'][-1] for l in lines}
    drop = {i for i, s in enumerate(st) if _kr(s) and not s.get('gone') and s['on'] < SMALL_ON and i not in ends and len(deg.get(i, ())) < 2}
    for l in lines:
        ss, km, src = [l['stations'][0]], [], []
        acc, sacc = 0, [l['stations'][0]]
        for s, k, sg in zip(l['stations'][1:], l['km'], l['src']):
            acc += k; sacc += sg[1:]
            if s in drop: continue
            ss.append(s); km.append(round(acc, 1)); src.append(sacc); acc, sacc = 0, [s]
        l['stations'], l['km'], l['src'] = ss, km, src
    # 2) 가까운 역
    used = sorted({s for l in lines for s in l['stations']}, key=lambda i: -st[i]['on'])
    into = {}
    for i in used:
        if i in into: continue
        for j in used:
            if j == i or j in into or j in into.values(): continue
            if _ctry(st[i]) == _ctry(st[j]) and _dist(st[i], st[j]) < MERGE_KM: into[j] = i
    root = lambda x: root(into[x]) if x in into else x
    # 3) 같은 도시 이름
    keep = [i for i in used if i not in into]
    groups = {}
    for i in keep:
        for j in keep:
            if i < j and _ctry(st[i]) == _ctry(st[j]) and _related(st[i], st[j]) and _dist(st[i], st[j]) < NAME_KM:
                g = groups.get(i, {i}) | groups.get(j, {j})
                for x in g: groups[x] = g
    for g in {id(g): g for g in groups.values()}.values():
        k = next((x for x in g if all(st[y]['name'] in st[x]['name'] and _core(st[x]['name']) != st[y]['name'] for y in g if y != x)), None)
        if k is None: k = max(g, key=lambda x: st[x]['on'])
        for x in g:
            if x != k: into[x] = k
    # 4) 손으로 고른 묶음
    byn = {st[i]['name']: i for i in used}
    for names in MANUAL:
        if names[0] not in byn: continue
        k = root(byn[names[0]])
        for n in names[1:]:
            if n not in byn: continue  # 이미 간이역으로 빠진 역
            x = root(byn[n])
            if x != k: into[x] = k
    for j in list(into): into[j] = root(j)
    merged = []
    for j, i in into.items():
        merged.append(f"{st[i]['name']}←{st[j]['name']}({_dist(st[i], st[j]):.1f}km)")
        st[i]['on'] += st[j]['on']; st[i]['off'] += st[j]['off']
    for l in lines:
        ss, km, src = [], [], []
        pk, ps = 0, None  # 첫 역끼리 합쳐진 구간: 다음 구간 앞에 붙임
        for k, s in enumerate(l['stations']):
            s = into.get(s, s)
            if ss and ss[-1] == s:  # 같은 역으로 합쳐진 이웃: 거리·원래 구간은 앞 구간에 더함(첫 구간이면 다음 구간에)
                if km: km[-1] = round(km[-1] + l['km'][k - 1], 1); src[-1] = src[-1] + l['src'][k - 1][1:]
                else: pk += l['km'][k - 1]; ps = (ps or [l['src'][k - 1][0]]) + l['src'][k - 1][1:]
                continue
            if ss:
                km.append(round(l['km'][k - 1] + pk, 1)); src.append((ps or [l['src'][k - 1][0]]) + l['src'][k - 1][1:]); pk, ps = 0, None
            ss.append(s)
        assert len(set(ss)) == len(ss), (l['id'], [st[x]['name'] for x in ss])
        l['stations'], l['km'], l['src'] = ss, km, src
    gone_lines = [l['name'] for l in lines if len(l['stations']) < 2]
    lines[:] = [l for l in lines if len(l['stations']) >= 2]
    for j, i in into.items(): st[j] = _gone(st[j], i)
    for i in drop: st[i] = _gone(st[i])
    inline = {x for l in lines for x in l['stations']}
    for i, s in enumerate(st):
        if not s.get('gone') and i not in inline and s['region']: st[i] = _gone(s); drop.add(i)
    for l in lines:  # 원래 그대로인 구간은 src를 줄여 씀(null)
        l['src'] = [None if len(sg) == 2 and sg == [a, b] else sg for sg, a, b in zip(l['src'], l['stations'], l['stations'][1:])]
        if not any(l['src']): del l['src']
    left = sum(1 for s in st if _kr(s) and not s.get('gone'))
    log(f'  역 정리: 간이역 등 {len(drop)}개 뺌, {len(into)}개 합침, 지운 선로 {sorted(REMOVE_LINES)} + {gone_lines} → 남은 한국 역 {left}개')
    log('  합친 역: ' + ', '.join(merged))
    return d
