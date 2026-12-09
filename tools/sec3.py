exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/lib.py').read())
SUB = '22개정 미래엔 중학교 수학1'
import os as _os
TW=float(_os.environ.get('TW1','172')); NX=TW+5; NW=COLW-NX; NMAX=float(_os.environ.get('NM1','0.7'))
_heading0=heading
_line=True
def heading(t, need=40):
    ensure(need); pg=state['page']; x=colx()
    if _line and state['y'] > M+5 and not (state['col']==1 and abs(state['y']-HB.get(id(pg),-99))<1):
        pg.draw_line((x, state['y']+1), (x+COLW, state['y']+1), color=(0.1,0.1,0.1), width=1)
        state['y'] += 3
    text(pg, x+3, state['y']+12, f'<{t}>', font='nr', size=11, color=C['title']); state['y'] += 16
# ================= 3. 최대공약수와 최소공배수 =================
header('Ⅰ. 3. 최대공약수와 최소공배수', SUB+' · 교과서 21~24쪽 · 지도서 98~102쪽',
       notes=[N(99,(367,322,553,487),'pink')], hand='유의점 먼저 확인!')
row(99, (55,62,348,104))
heading('최대공약수')
row(99, (55,108,348,226), notes=[N(98,(253,482,523,716),'orange', maxs=0.5)],
    marks=[('side','공약수 = 공통인 약수\n최대공약수 = 그중 가장 큰 수','purple',10.5)])
row(99, (55,228,348,262), marks=[('oval',(77,230,125,262),'purple'), ('side','"배웠어요!" (초등)','red',10)])
row(99, (55,262,348,420), notes=[N(99,(72,480,346,541),'purple'), N(99,(72,549,344,718),'orange')],
    marks=[('side','지수가 작거나 같은 것!','red',11)])
row(100, (262,68,532,128), notes=[N(100,(44,54,237,116),'purple', to=(330,80))],
    marks=[('box',(310,70,555,127)), ('badge',(305,78),1), ('hl',(335,107,515,116)), ('oval',(425,104,460,117))])
row(100, (262,136,532,170), marks=[('side','공통인 소인수에서 지수가 같으면 그대로,\n다르면 작은 것! / 2, 3, 5, 7이 공약수인지\n차례로 확인하면 불편 = 소인수분해가 편리','purple',9)])
heading('서로소', need=80)
row(100, (262,172,532,236), notes=[N(100,(44,116,237,169),'purple'), N(100,(43,268,237,342),'pink')],
    marks=[('box',(318,184,532,208)), ('badge',(312,192),2), ('hl',(440,186,515,196)), ('hl',(340,197,370,207)),
           ('side','합성수인 두 수도 서로소가\n될 수 있다! (예: 4와 9)','red',11)])
_n=N(101,(359,54,551,401),'yellow')
_h=pymupdf.Rect(_n['src'][1]).height; _n['maxs']=min(0.55,(PH-M-state['y']-8)/_h)
_r=place_note(state['page'], colx(), state['y'], _n, COLW-4); state['y']=_r.y1+5
heading('최소공배수', need=150)
row(100, (262,262,532,420), notes=[N(100,(44,169,237,223),'purple'), N(100,(253,482,523,668),'orange')],
    marks=[('side','지수가 크거나 같은 것 +\n공통이 아닌 소인수도 모두!','red',11)])
row(101, (55,76,348,170), notes=[N(100,(44,224,237,263),'purple', to=(140,115))],
    marks=[('box',(130,106,342,168)), ('badge',(124,113),3), ('hl',(165,135,330,144)), ('hl',(165,145,312,154)),
           ('oval',(190,144,222,154))])
row(101, (55,186,348,215), marks=[('side','최대공약수와 차이!! 공통이 아닌 소인수의\n거듭제곱도 모두 택한다 / 공배수는 최소공배수의\n배수, 공약수는 최대공약수의 약수','purple',9)])
row(101, (55,234,348,275), notes=[N(101,(72,605,344,719),'orange', maxs=0.5)],
    marks=[('side','서로소 → 최소공배수 = 두 수의 곱','red',10.5)])
row(101, (55,280,348,435), notes=[N(101,(359,430,551,550),'orange'), N(101,(359,552,551,712),'yellow', maxs=0.55)],
    marks=[('side','최소공배수 소재: 태양계 공전 주기,\n매미의 생존 전략(13년, 17년), 약속 시간\n매미 주기가 소수 = 천적과 덜 만남!','purple',9)])

out.save('/tmp/claude-0/s/770877730003/scratchpad/s2/sec3.pdf', garbage=3, deflate=True)
print(len(out),'pages')
