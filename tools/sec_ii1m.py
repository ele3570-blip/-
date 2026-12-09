# usage: python3 secauto.py ROMAN IDX FIRST LAST OUT [OPENER_A OPENER_CLIP_x0,y0,x1,y1 OPENER_TITLE]
import sys
exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/lib.py').read()); exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/auto.py').read())
roman, idx, first, last, dst = "Ⅱ.",1,116,121,"ii1m.pdf"
sys.argv=sys.argv[:1]+["Ⅱ.","1","116","121","ii1m.pdf","114","296,82,512,240","단원 도입: 독도, 보이는 게 전부가 아니다!"]
_line=True
import os as _os
TW=float(_os.environ.get('TW1','172')); NX=TW+6; NW=COLW-NX; NMAX=float(_os.environ.get('NM1','0.7'))
def heading(t, need=40):
    need=min(need, 200)
    ensure(need); pg=state['page']; x=colx()
    if _line and state['y'] > M+5 and not (state['col']==1 and abs(state['y']-HB.get(id(pg),-99))<1):
        pg.draw_line((x, state['y']+1), (x+COLW, state['y']+1), color=(0.1,0.1,0.1), width=1)
        state['y'] += 3
    s=f'<{t}>'; size=11
    while _NRF.text_length(s, size)>COLW-8 and size>8: size-=0.5
    text(pg, x+3, state['y']+12, s, font='nr', size=size, color=C['title']); state['y'] += 16
_row0=row
def row(*a, pad=3, **k): return _row0(*a, pad=pad, **k)
DROP=('배운내용확인하기풀이','단원마무리하기풀이','교구&공학도구지도방법','스스로돌아보기지도방법','창의UP프로젝트지도방법')
def standalone(n):
    c=pymupdf.Rect(n['src'][1]); s=min((COLW-4)/c.width, 0.62); ensure(c.height*s+8)
    r=place_note(state['page'], colx(), state['y'], n, COLW-4) if False else None
    nn=dict(n, maxs=0.62); r=place_note(state['page'], colx(), state['y'], nn, COLW-4); state['y']=r.y1+5
_emit0=emit_page
def emit_page(pn):
    if tbrect(pn) is None: return
    heads=[re.sub(r'\(계속\)','',x['head']) for x in sections(pn)]
    if any(h in DROP for h in heads) and not any(x['kind']=='purple' for x in sections(pn)):
        for n in note_list(pn):
            if re.sub(r'\(계속\)','',n['head']) not in DROP and not n['head'].startswith('(계속)') and n['head']!='': standalone(n)
        return
    _emit0(pn)
a=first
if len(sys.argv)>6:
    a=int(sys.argv[6]); oc=tuple(map(float,sys.argv[7].split(','))); ot=sys.argv[8]
    HDRCHG.update(range(a,first)); SKIPPG.update(range(a+1,first))
    EXTRA[a]=[n for p in range(a+1,first) for n in note_list(p) if '단원도입' in n['head']]
    _pb0=page_blocks
    def page_blocks(pn):
        if pn==a: return [dict(clip=oc, name=ot, marks=[])]
        return _pb0(pn)
def _hasopen(p): return any('생각열기' in x['head'] for x in sections(p)) if tbrect(p) else False
def _opens(p): return [n for n in note_list(p) if n['head'].startswith('생각열기')]
if _hasopen(first-1) and not _hasopen(first) and first-1 not in range(a,first):
    EXTRA[first]=EXTRA.get(first,[])+_opens(first-1)
_DROPOPEN=_hasopen(last) and tbrect(last+1) is not None and not _hasopen(last+1)
_nl0=note_list
def note_list(pn):
    r=_nl0(pn)
    if _DROPOPEN and pn==last: r=[n for n in r if not n['head'].startswith('생각열기')]
    return r
def put(n, maxs, w=None):
    n=dict(n, maxs=maxs); r=place_compact(state['page'], colx(), state['y'], n, (w or COLW-4)); state['y']=r.y1+4; return r
def fit(n, room, cap=0.7):
    c=pymupdf.Rect(n['src'][1]); return min(cap,(COLW-4)/c.width, room/c.height)
_nl1=note_list
def note_list(pn):
    r=_nl1(pn)
    if pn==118:
        y=[n for n in r if n['head'].startswith('상')]
        if len(y)==2:
            a,b=y; rr=pymupdf.Rect(a['src'][1])|pymupdf.Rect(b['src'][1])
            r=[n for n in r if n not in y]+[dict(a, src=(a["src"][0], tuple(rr)), maxs=0.42)]
    return r
header(f'{roman} {idx}. {subtitle(first)}', f'22개정 미래엔 중학교 수학1 · 지도서 {a}~{last}쪽', notes=panel_rect(first), hand='유의점 먼저 확인!')
for pn in range(a, 119): emit_page(pn)
print('after118', state['col'], round(state['y']))
NL=note_list(119); B=page_blocks(119)
c0=B[0]['clip']; c1=B[1]['clip']
heading('수를 수직선 위에 어떻게 나타낼까?', need=60)
row(119, (c1[0],c1[1],c1[2],c1[3]), notes=[NL[0]], marks=B[0]['marks']+B[1]['marks'])
print('after119', state['col'], round(state['y']))
newpage()
r5=NL[1]; r6=NL[2]
put(r5, 0.62)
heading('문제 6, 7 풀이', need=60) if False else None
put(r6, fit(r6, 200, 0.62))
print('p2 left', round(state['y']))
state.update(col=1, y=M)
B=page_blocks(121); nl=note_list(121)
heading('창의적 탐구 & 활동', need=300)
row(121, B[0]['clip'], notes=[], marks=B[0]['marks'])
for n in nl: put(n, fit(n, 999, 0.62))
print('p2 right', round(state['y']))
out.save(dst, garbage=4, deflate=True); print(len(out))
