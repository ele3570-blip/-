"""시험판 만들기: 간이역(하루 승차 200명 미만 한국 역)과 광역열차를 뺀 판
- train/web/data_lite.js: 한국 간이역을 선로에서 빼고(앞뒤 거리는 더함) 빈 자리(gone)로 남김. 갈림역·선로 끝 역은 남김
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
pre = txt[:txt.index('{')]
open(os.path.join(web, 'data_lite.js'), 'w', encoding='utf-8').write(pre + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + txt[txt.rindex('}') + 1:])
left = sum(1 for s in st if kr(s) and not s.get('gone'))
print(f'→ train/web/data_lite.js (한국 간이역 {len(drop)}개 뺌, 남은 한국 역 {left}개)')
h = open(os.path.join(web, 'dev.html'), encoding='utf-8').read()
h = h.replace('<script src="data.js"></script>', '<script>window.RAIL_LITE = true; // 시험판</script>\n<script src="data_lite.js"></script>', 1)
assert 'data_lite.js' in h
open(os.path.join(web, 'lite.html'), 'w', encoding='utf-8').write(h)
print('→ train/web/lite.html')
