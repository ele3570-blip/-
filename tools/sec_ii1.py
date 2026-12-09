import sys
exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/lib.py').read()); exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/auto.py').read())
_line=True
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
a,first,last=114,116,121
_pb0=page_blocks
def page_blocks(pn):
    if pn==a: return [dict(clip=(296,82,512,240), name='단원 도입: 독도, 보이는 게 전부가 아니다!', marks=[])]
    return _pb0(pn)
HDRCHG.update(range(a,first)); SKIPPG.update(range(a+1,first))
EXTRA[a]=[n for p in range(a+1,first) for n in note_list(p) if '단원도입' in n['head']]
header(f'Ⅱ. 1. {subtitle(first)}', '22개정 미래엔 중학교 수학1 · 지도서 114~121쪽', notes=panel_rect(first), hand='유의점 먼저 확인!')
for pn in range(a, last+1): emit_page(pn)
out.save('/tmp/claude-0/s/770877730003/scratchpad/s2/ii1.pdf', garbage=3, deflate=True)
print(len(out),'pages')
