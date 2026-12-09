# usage: python3 secauto.py ROMAN IDX FIRST LAST OUT [OPENER_A OPENER_CLIP_x0,y0,x1,y1 OPENER_TITLE]
import sys
exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/lib.py').read()); exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/auto.py').read())
roman, idx, first, last, dst = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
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
def row(pno, clip, notes=(), marks=(), below=(), pad=3):
    global TW, NX, NW
    if not notes and not any(m[0]=='side' for m in marks):
        c=pymupdf.Rect(clip); room=PH-M-(state['y'] if state['page'] else PH)
        bh=sum(pymupdf.Rect(n['src'][1]).height*min((COLW-4)/pymupdf.Rect(n['src'][1]).width, n.get('maxs',NMAX))+8 for n in below)
        for w in (COLW-4, 250, 220, 195):
            if c.height*w/c.width + bh + pad <= room:
                t0=(TW,NX,NW); TW=w; NX=TW+6; NW=max(COLW-NX,1)
                try: return _row0(pno, clip, notes=notes, marks=marks, below=below, pad=pad)
                finally: TW,NX,NW=t0
    return _row0(pno, clip, notes=notes, marks=marks, below=below, pad=pad)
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
header(f'{roman} {idx}. {subtitle(first)}', f'22개정 미래엔 중학교 수학1 · 지도서 {a}~{last}쪽', notes=panel_rect(first), hand='유의점 먼저 확인!')
for pn in range(a, last+1): emit_page(pn)
out.save(dst, garbage=4, deflate=True)
print(dst.split('/')[-1], len(out),'pages', 'last', state['col'], round(state['y']))
