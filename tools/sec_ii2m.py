exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/lib.py').read()); exec(open('/tmp/claude-0/s/770877730003/scratchpad/s2/auto.py').read())
_line=True
def heading(t, need=40):
    ensure(min(need,200)); pg=state['page']; x=colx()
    if _line and state['y'] > M+5 and not (state['col']==1 and abs(state['y']-HB.get(id(pg),-99))<1):
        pg.draw_line((x, state['y']+1), (x+COLW, state['y']+1), color=(0.1,0.1,0.1), width=1); state['y'] += 3
    text(pg, x+3, state['y']+12, f'<{t}>', font='nr', size=11, color=C['title']); state['y'] += 16
B={pn:page_blocks(pn) for pn in (122,123,124)}
NL={pn:note_list(pn) for pn in (122,123,124,125)}
def mk(pn,i): b=B[pn][i]; return b['clip'], b['marks']
header('Ⅱ. 2. 정수와 유리수의 대소 관계', '22개정 미래엔 중학교 수학1 · 지도서 122~125쪽', notes=[dict(n,maxs=0.72) for n in panel_rect(122)], hand='유의점 먼저 확인!')
def put(n, maxs):
    n=dict(n, maxs=maxs); r=place_note(state['page'], colx(), state['y'], n, COLW-4); state['y']=r.y1+4
c0,m0=mk(122,0); c1,m1=mk(122,1)
heading('절댓값이란 무엇일까?', need=260)
row(122, (c0[0],c0[1],c1[2],c1[3]), notes=NL[122], marks=m0+m1, pad=3)
c0,m0=mk(123,0); c1,m1=mk(123,1)
heading('수의 대소는 어떻게 비교할까?', need=260)
side=[n for n in NL[123] if n['color']=='purple']; wide=[n for n in NL[123] if n['color']!='purple']
row(123, (c0[0],c0[1],c1[2],c1[3]), notes=side, marks=m0+m1, pad=3)
w0=wide[0]; w1=wide[1]
c0r=pymupdf.Rect(w0['src'][1]); c1r=pymupdf.Rect(w1['src'][1])
room=PH-M-state['y']-6
sc=min((COLW-8)/(c0r.width+c1r.width), room/max(c0r.height,c1r.height))
print('pair scale', round(sc,3))
y0=state['y']; x=colx()
r0=place_note(state['page'], x, y0, dict(w0,maxs=sc), 999)
place_note(state['page'], r0.x1+4, y0, dict(w1,maxs=sc), 999)
state.update(col=1, y=HB[id(state['page'])])
c,m=mk(124,0)
row(124, c, notes=[n for n in NL[124] if n['color']=='purple'], marks=m, pad=3)
n=[n for n in NL[124] if n['color']!='purple'][0]; h=pymupdf.Rect(n['src'][1]).height; w=pymupdf.Rect(n['src'][1]).width
put(n, min(0.75,(COLW-4)/w,(PH-M-state['y']-6)/h))
print('end', state['col'], round(state['y']), len(out))
out.save('/tmp/claude-0/s/770877730003/scratchpad/s2/ii2m.pdf', garbage=3, deflate=True); print(len(out),'pages')
