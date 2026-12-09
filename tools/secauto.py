# usage: python3 secauto.py ROMAN IDX FIRST LAST OUT [OPENER_A OPENER_CLIP_x0,y0,x1,y1 OPENER_TITLE]
import sys
exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/lib.py').read()); exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/auto.py').read())
roman, idx, first, last, dst = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
_line=True
import os as _os
TW=float(_os.environ.get('TW1','172')); NX=TW+6; NW=COLW-NX; NMAX=float(_os.environ.get('NM1','0.7'))
def heading(t, need=40):
    need=min(need, PH-2*M-30)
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
exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/anchor.py').read())
def _emit_anc(pn):
    heads=[re.sub(r'\(계속\)','',x['head']) for x in sections(pn)] if tbrect(pn) else []
    if not _plan_ok(pn):
        for f in HOOK.get(pn,[]): f()
        return
    emit_anchor(pn)
_emit0=_emit_anc if _os.environ.get('ANCHOR','1')=='1' else emit_page
def emit_page(pn):
    if tbrect(pn) is None: return
    heads=[re.sub(r'\(계속\)','',x['head']) for x in sections(pn)]
    if pn not in FORCE and any(h in DROP for h in heads) and not any(x['kind']=='purple' for x in sections(pn)):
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
exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/record.py').read())
header(f'{roman} {idx}. {subtitle(first)}', f'22개정 미래엔 중학교 수학1 · 지도서 {a}~{last}쪽', notes=panel_rect(first), hand='유의점 먼저 확인!')
MEMOS={('Ⅱ.',3):{126:[('pen','덧셈 원리 발견 발문 (15개정 단권화)'),
    ('nr','T: 부호가 항상 음수가 나오는 걸까요?  S: 왼쪽, 오른쪽 중 더 많이 간 쪽의 부호를 따를 것 같아요.'),
    ('nr','T: 그럼 부호 뒤에 오는 수는?  S: 두 수가 이동한 거리를 빼면 될 것 같아요.'),
    ('nr','T: 절댓값으로 표현해 볼까요?  S: 절댓값이 큰 수의 부호를, 두 절댓값의 차에 붙여요.')]}}
for _pn,_ls in MEMOS.get((roman,idx),{}).items(): HOOK.setdefault(_pn,[]).append(lambda _ls=_ls: memo(_ls))
def _plan_ok(pn):
    if pn in FORCE: return True
    if tbrect(pn) is None or pn in SKIPPG: return False
    heads=[re.sub(r'\(계속\)','',x['head']) for x in sections(pn)]
    if any(h in ('배운내용확인하기풀이','준비학습풀이') for h in heads) and not any(x['kind'] in ('purple','orange','yellow') and re.sub(r'\(계속\)','',x['head']) not in DROP for x in sections(pn)): return False
    if any(h in DROP for h in heads) and not any(x['kind']=='purple' for x in sections(pn)): return False
    return True
FORCE=set(); CROP={}
if (roman,idx)==('Ⅰ.',1):
    FORCE.add(92); CROP[92]=[dict(clip=(262,304,534,422), name='수학 이야기: 더 큰 소수를 찾아서', marks=[])]
_pbc=page_blocks
def page_blocks(pn): return CROP[pn] if pn in CROP else _pbc(pn)
COLBREAK={('Ⅱ.',1):121, ('Ⅱ.',3):132}
if (roman,idx) in COLBREAK: PRE.setdefault(COLBREAK[(roman,idx)],[]).append(lambda: state.update(col=1, y=HB.get(id(state['page']),M)) if state['col']==0 else None)
if roman=='Ⅰ.':
    import json as _json
    HANDS[:]=_json.load(open('/tmp/claude-0/s/770877730003/scratchpad/s2/hand_'+{1:'unit1',2:'sec2',3:'sec3'}[idx]+'.json'))
if _emit0 is _emit_anc: plan_all([p for p in range(a,last+1) if _plan_ok(p)])
for pn in range(a, last+1): emit_page(pn)
_ukey=('I' if roman=='Ⅰ.' else 'II' if roman=='Ⅱ.' else roman.strip('.'))+f'-{idx}'
_fin=finalize(dst, _ukey, _os.environ.get('PREVIEW'))
out=_fin
print(dst.split('/')[-1], len(out),'pages', 'last', state['col'], round(state['y']))
