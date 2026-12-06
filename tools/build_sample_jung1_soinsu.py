import pymupdf, math, os
F = os.path.expanduser('~/.fonts/')
SRC = pymupdf.open('/tmp/claude-0/s/770877730003/scratchpad/new/m1.pdf')
PW, PH = 612, 792
M = 8; GAP = 10
COLW = (PW - 2*M - GAP)/2
TW = 172            # textbook width in column
NX = TW + 6         # note x offset in column
NW = COLW - NX
C = dict(blue=(0.36,0.78,0.91), purple=(0.69,0.36,0.94), orange=(0.97,0.64,0.29), yellow=(0.96,0.88,0.18),
         pink=(0.95,0.5,0.75), green=(0.55,0.82,0.42), red=(0.88,0.15,0.15), hl=(0.45,0.85,0.95), hlp=(0.85,0.55,1), title=(0.1,0.48,1))
out = pymupdf.open()
state = dict(page=None, col=0, y=0)
def fonts(pg):
    pg.insert_font(fontname='pen', fontfile=F+'Nanum_Pen_Script.ttf')
    pg.insert_font(fontname='nb', fontfile=F+'Noto_Sans_KR_wght_700.ttf')
    pg.insert_font(fontname='nr', fontfile=F+'Noto_Sans_KR_wght_400.ttf')
    pg.insert_font(fontname='gg', fontfile=F+'Gaegu_wght_700.ttf')
def newpage():
    pg = out.new_page(width=PW, height=PH); fonts(pg)
    sh = pg.new_shape()
    for x in range(0, PW, 14): sh.draw_line((x,0),(x,PH))
    for y in range(0, PH, 14): sh.draw_line((0,y),(PW,y))
    sh.finish(color=(0.88,0.88,0.9), width=0.4); sh.commit()
    pg.draw_line((PW/2, 0), (PW/2, PH), color=(0.2,0.2,0.2), width=0.8)
    state.update(page=pg, col=0, y=M)
    return pg
def colx(): return M + state['col']*(COLW+GAP)
def ensure(h):
    if state['page'] is None: newpage()
    if state['y'] + h > PH - M:
        if state['col'] == 0: state.update(col=1, y=M)
        else: newpage()
def text(pg, x, y, s, font='pen', size=10, color=C['red'], rot=0):
    pg.insert_text((x, y), s, fontname=font, fontsize=size, color=color, rotate=rot)
def box(pg, r, color, w=1.8, fill=None, radius=0.06):
    pg.draw_rect(r, color=color, width=w, fill=fill, radius=radius)
def badge(pg, x, y, n, r=7.5):
    pts = []
    for i in range(16):
        a = math.pi*2*i/16 - math.pi/2; rr = r if i % 2 == 0 else r*0.8
        pts.append((x + rr*math.cos(a), y + rr*math.sin(a)))
    pg.draw_polyline(pts + [pts[0]], color=(0.6,0.05,0.12), fill=(0.6,0.05,0.12), width=0.5)
    pg.insert_text((x - 3, y + 4.2), str(n), fontname='nb', fontsize=11, color=(1,1,1))
def arrow(pg, a, b, color):
    pg.draw_line(a, b, color=color, width=1.1)
    ang = math.atan2(b[1]-a[1], b[0]-a[0])
    for da in (2.6, -2.6):
        pg.draw_line(b, (b[0]+5*math.cos(ang+da), b[1]+5*math.sin(ang+da)), color=color, width=1.1)

def heading(t, need=40):
    ensure(need)
    pg = state['page']; x = colx()
    if state['y'] > M + 5:
        pg.draw_line((x, state['y']+2), (x+COLW, state['y']+2), color=(0.1,0.1,0.1), width=1.2)
        state['y'] += 6
    text(pg, x+4, state['y']+19, f'<{t}>', font='nr', size=16, color=C['title'])
    state['y'] += 26

def green(label='수업실연 메모', h=36):
    ensure(h+4); pg = state['page']; x = colx()
    r = pymupdf.Rect(x+NX, state['y'], x+COLW-2, state['y']+h)
    box(pg, r, C['green'], w=2.2, radius=0.15)
    text(pg, r.x0+5, r.y0+10, label+' (김민아·AtoZ 추가 예정)', font='nr', size=5, color=(0.35,0.6,0.3))
    state['y'] += h + 4

def place_note(pg, x, y, n, maxw):
    pno, clip, col = n['src'][0], pymupdf.Rect(n['src'][1]), n['color']
    s = min(maxw / clip.width, n.get('maxs', 0.7))
    w, h = clip.width*s, clip.height*s
    r = pymupdf.Rect(x+2, y+2, x+2+w, y+2+h)
    pg.show_pdf_page(r, SRC, pno-1, clip=clip)
    box(pg, pymupdf.Rect(r.x0-2, r.y0-2, r.x1+2, r.y1+2), C[col], w=2.0)
    return pymupdf.Rect(r.x0-2, r.y0-2, r.x1+2, r.y1+2)

def row(pno, clip, notes=(), marks=(), below=(), pad=6):
    clip = pymupdf.Rect(clip); s = TW/clip.width
    th = clip.height*s
    # estimate notes height
    def nh(n, mw): c = pymupdf.Rect(n['src'][1]); return c.height*min(mw/c.width, n.get('maxs',0.7)) + 6
    rh = max(th, sum(nh(n, NW) for n in notes))
    rh_s = rh + sum((m[3] if len(m)>3 else 11)*1.1*len(m[1].split('\n'))+3 for m in marks if m[0]=='side')
    ensure(rh_s + pad)
    pg = state['page']; x0 = colx(); y0 = state['y']
    T = lambda x, y: (x0 + (x-clip.x0)*s, y0 + (y-clip.y0)*s)
    TR = lambda r: pymupdf.Rect(*T(r[0], r[1]), *T(r[2], r[3]))
    # highlights first (under text visually acceptable)
    pg.show_pdf_page(pymupdf.Rect(x0, y0, x0+TW, y0+th), SRC, pno-1, clip=clip)
    for m in marks:
        k = m[0]
        if k == 'hl': pg.draw_rect(TR(m[1]), color=None, fill=C[m[2] if len(m)>2 else 'hl'], fill_opacity=0.38)
        elif k == 'box': box(pg, TR(m[1]), C['blue'], w=2.0)
        elif k == 'badge': badge(pg, *T(*m[1]), m[2])
        elif k == 'oval': pg.draw_oval(TR(m[1]), color=C[m[2] if len(m)>2 else 'red'], width=1.0)
        elif k == 'ul': a, b = T(m[1][0], m[1][1]), T(m[1][2], m[1][1]); pg.draw_line(a, b, color=C['red'], width=1.0)
        elif k == 'strike': a, b = T(m[1][0], m[1][1]), T(m[1][2], m[1][1]); pg.draw_line(a, b, color=(0,0,0), width=1.2)
        elif k == 'hand':
            px, py = T(m[1][0], m[1][1]); text(pg, px, py, m[2], size=m[4] if len(m)>4 else 10, color=C[m[3] if len(m)>3 else 'red'])
    sides = [m for m in marks if m[0]=='side']
    sh_h = sum(m[3] if len(m)>3 else 12 for m in sides)
    if state['y'] != y0: pass
    ny = y0
    for n in notes:
        r = place_note(pg, x0+NX, ny, n, NW-4)
        if 'to' in n: arrow(pg, (r.x0, r.y0+6), T(*n['to']), C[n['color']])
        ny = r.y1 + 4
    for m in sides:
        size = m[3] if len(m)>3 else 11
        for li, line in enumerate(m[1].split('\n')):
            text(pg, x0+NX+2, ny+size*0.9+li*size*1.05, line, size=size, color=C[m[2]])
        ny += size*1.05*len(m[1].split('\n')) + 3
    state['y'] = max(y0 + rh, ny) + pad
    for n in below:
        c = pymupdf.Rect(n['src'][1]); w = COLW-4; h = c.height*min(w/c.width, n.get('maxs',0.7))
        ensure(h+8); pg = state['page']
        r = place_note(pg, colx(), state['y'], n, w); state['y'] = r.y1 + 5

def N(page, rect, color, **kw): return dict(src=(page, rect), color=color, **kw)

# ---------------- spec: 중1 Ⅰ-2 소인수분해 ----------------
pg = newpage()
pg.insert_text((14,46),'Ⅰ.',fontname='nb',fontsize=24,color=(0,0,0))
pg.insert_text((50,46),'소인수분해 - 2. 소인수분해',fontname='pen',fontsize=32,color=(0,0,0),render_mode=2,border_width=0.04)
text(pg, 16, 62, '22개정 미래엔 중학교 수학1 · 교과서 16~20쪽 · 지도서 94~98쪽', font='nr', size=6.5, color=(0.4,0.4,0.4))
# pink 유의점 box at top right of left column / like old
r = place_note(pg, 330, 10, N(94, (48,337,226,447), 'pink'), 150)
text(pg, 486, 22, '유의점 먼저 확인!', size=11, color=C['red'])
leg = [('blue','핵심 개념'),('purple','지도서 여백(본문 설명)'),('pink','유의점·오개념'),('orange','지도 방법·주안점'),('yellow','보충 자료'),('green','수업실연 메모')]
lx = 486
for i,(c,l) in enumerate(leg):
    yy = 32 + i*9
    pg.draw_rect(pymupdf.Rect(lx, yy, lx+7, yy+6), color=C[c], width=1.4)
    text(pg, lx+10, yy+5.5, l, font='nr', size=5, color=(0.3,0.3,0.3))
state['y'] = 70
state['col'] = 0
# reset column 1 start below header
HEADER_BOTTOM = max(r.y1, 90) + 6
_orig_ensure = ensure
def ensure(h):
    if state['page'] is None: newpage()
    if state['y'] + h > PH - M:
        if state['col'] == 0: state.update(col=1, y=HEADER_BOTTOM if len(out)==1 else M)
        else: newpage()

row(94, (268,55,525,112))
heading('거듭제곱')
row(94, (262,118,525,226), notes=[N(94,(255,482,522,614),'orange')],
    marks=[('side','같은 수를 여러 번 곱하는 걸 간단히!','red',10)])
row(94, (262,252,525,338),
    notes=[N(95,(362,78,548,124),'purple', to=(420,312)), N(95,(362,286,548,419),'pink', to=(470,330))],
    marks=[('box',(316,293,468,339)), ('badge',(306,302),1),
           ('hl',(345,297,462,306)), ('hl',(402,307,429,317)), ('hl',(387,317,397,327)), ('hl',(339,327,354,337)),
           ('oval',(270,276,316,286),'purple'), ('hand',(272,296),'지수 1도 약속!','purple',8)])
row(94, (262,341,525,381), notes=[N(95,(362,129,548,192),'purple', to=(400,360))],
    marks=[('side','밑이 작은 수부터 차례대로!','red',10.5)])
row(94, (262,392,525,430), notes=[N(94,(255,650,445,731),'orange', maxs=0.55)])
green()

heading('소인수분해')
row(95, (98,74,350,178), notes=[N(95,(76,484,342,627),'orange')],
    marks=[('side','12의 약수 중에서 "소수"인 것!','purple',10.5)])
row(95, (56,184,350,218), notes=[N(95,(362,198,548,276),'purple', to=(250,198))],
    marks=[('box',(128,185,348,217)), ('badge',(122,192),2), ('hl',(243,196,259,206)), ('oval',(58,186,124,195),'purple')])
row(95, (98,222,350,252))
row(95, (98,256,350,283),
    marks=[('box',(128,257,348,282)), ('badge',(122,263),3), ('hl',(178,272,224,281)), ('hl',(258,272,283,281)),
           ('oval',(205,271,216,282)), ('side','1보다 큰 자연수를\n소인수들"만"의 곱으로!','red',11)])
row(95, (98,284,350,473), notes=[N(95,(362,632,548,716),'orange')],
    marks=[('side','어떤 순서로 나눠도\n결과는 같다!','red',11)])
row(96, (262,74,525,119),
    notes=[N(96,(48,58,232,124),'purple', to=(400,100))],
    marks=[('box',(318,76,523,118)), ('badge',(312,83),4), ('hl',(330,108,388,117)), ('oval',(266,76,318,116),'purple')])
# 15개정 단권화 메모 이관
ensure(36); pg = state['page']; x = colx()
r = pymupdf.Rect(x+2, state['y'], x+COLW-2, state['y']+32)
box(pg, r, C['purple'], w=1.6, fill=(0.98,0.95,1))
text(pg, r.x0+5, r.y0+12, '※ 1이 소수라면 1×2³×3, 1²×2³×3, … 도 모두 24의 소인수분해', font='nr', size=6.3, color=(0.45,0.1,0.7))
text(pg, r.x0+5, r.y0+25, '   = 결과가 하나로 정해지지 않음! (1을 소수에서 빼는 이유)', size=11, color=(0.45,0.1,0.7))
text(pg, r.x1-48, r.y0+8, '15개정 단권화에서', font='nr', size=4.5, color=(0.5,0.5,0.5))
state['y'] = r.y1 + 6
row(96, (262,124,525,212),
    marks=[('side','작은 소수부터 나누기\n마지막 몫이 소수가 될 때까지!','red',11)])
row(96, (262,220,525,252))
green()

heading('소인수분해를 이용한 약수 구하기', need=120)
row(96, (262,284,525,380),
    notes=[N(96,(48,130,232,192),'purple', to=(300,360)), N(96,(48,220,232,458),'yellow', maxs=0.62)],
    marks=[('box',(326,327,522,378)), ('badge',(318,334),5), ('hl',(343,340,440,348)), ('hl',(343,349,420,357)),
           ('side','표로 정리하면 약수를 빠짐없이!','red',10.5)])
row(96, (262,392,525,447))
green()

heading('배운 내용 확인하기', need=300)
row(97, (62,55,345,472), notes=[N(97,(362,282,548,478),'orange', to=(200,305))],
    marks=[('side','4번 서술형 채점기준 확인!','orange',10)])
heading('교구 & 공학 도구', need=300)
row(98, (262,50,560,470), notes=[N(98,(48,55,232,390),'orange')])
green()
out.save('/tmp/claude-0/s/770877730003/scratchpad/s2/sample2.pdf', garbage=3, deflate=True)
print(len(out), 'pages')
