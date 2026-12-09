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
NMAX = 0.7
C['chg']=(0.9,0.2,0.2)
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
    s = min(maxw / clip.width, n.get('maxs', NMAX))
    w, h = clip.width*s, clip.height*s
    r = pymupdf.Rect(x+2, y+2, x+2+w, y+2+h)
    pg.show_pdf_page(r, SRC, pno-1, clip=clip)
    box(pg, pymupdf.Rect(r.x0-2, r.y0-2, r.x1+2, r.y1+2), C[col], w=2.0)
    return pymupdf.Rect(r.x0-2, r.y0-2, r.x1+2, r.y1+2)

def row(pno, clip, notes=(), marks=(), below=(), pad=6):
    clip = pymupdf.Rect(clip); s = TW/clip.width
    th = clip.height*s
    # estimate notes height
    def nh(n, mw): c = pymupdf.Rect(n['src'][1]); return c.height*min(mw/c.width, n.get('maxs',NMAX)) + 6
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
        c = pymupdf.Rect(n['src'][1]); w = COLW-4; h = c.height*min(w/c.width, n.get('maxs',NMAX))
        ensure(h+8); pg = state['page']
        r = place_note(pg, colx(), state['y'], n, w); state['y'] = r.y1 + 5

def N(page, rect, color, **kw): return dict(src=(page, rect), color=color, **kw)


HB = {}
def ensure(h):
    if state['page'] is None: newpage()
    if state['y'] + h > PH - M:
        if state['col'] == 0: state.update(col=1, y=HB.get(id(state['page']), M))
        else: newpage()
def header(title, sub, notes=(), hand=None, leg=True):
    pg = newpage()
    roman, rest = title.split(' ', 1)
    pg.insert_text((14,46), roman, fontname='nb', fontsize=24, color=(0,0,0))
    pg.insert_text((14+len(roman)*15+6,46), rest, fontname='pen', fontsize=32, color=(0,0,0), render_mode=2, border_width=0.04)
    text(pg, 16, 62, sub, font='nr', size=6.5, color=(0.4,0.4,0.4))
    y = 10; bottom = 70
    for n in notes:
        r = place_note(pg, 316, y, n, 168); y = r.y1 + 6; bottom = max(bottom, r.y1)
    if hand: text(pg, 492, 22, hand, size=11, color=C['red'])
    if leg:
        legs = [('blue','핵심 개념'),('purple','지도서 여백(본문 설명)'),('pink','유의점·오개념'),('orange','지도 방법·주안점'),('yellow','보충·읽기 자료')]
        for i,(c,l) in enumerate(legs):
            yy = 32 + i*9
            pg.draw_rect(pymupdf.Rect(492, yy, 499, yy+6), color=C[c], width=1.4)
            text(pg, 502, yy+5.5, l, font='nr', size=5, color=(0.3,0.3,0.3))
    HB[id(pg)] = max(bottom, 100) + 8
    state.update(col=0, y=72)
    return pg
def memo(lines, src='15개정 단권화에서', color='purple', font_first=None):
    h = 8 + 13*len(lines)
    ensure(h+6); pg = state['page']; x = colx()
    r = pymupdf.Rect(x+2, state['y'], x+COLW-2, state['y']+h)
    box(pg, r, C[color], w=1.6, fill=(0.98,0.95,1) if color=='purple' else (1,0.96,0.96))
    for i, (f, t) in enumerate(lines):
        if f == 'nr': text(pg, r.x0+5, r.y0+12+13*i, t, font='nr', size=6.3, color=(0.45,0.1,0.7) if color=='purple' else (0.75,0.1,0.1))
        else: text(pg, r.x0+5, r.y0+13+13*i, t, size=11, color=(0.45,0.1,0.7) if color=='purple' else (0.75,0.1,0.1))
    if src: text(pg, r.x1-len(src)*4.6-4, r.y0+7, src, font='nr', size=4.5, color=(0.5,0.5,0.5))
    state['y'] = r.y1 + 6

KIM = {}
def kim(src, no, conds, mats, script, mscale=0.6):
    if src not in KIM: KIM[src] = pymupdf.open(src)
    K = KIM[src]
    W = COLW - 4
    mh = sum(pymupdf.Rect(r).height*min(mscale, (W-10)/pymupdf.Rect(r).width) + 4 for _, r in mats)
    h1 = 20 + 9*len(conds) + mh + 4
    h2 = 16 + 9.2*len(script) + 4
    ensure(h1 + h2 + 8)
    pg = state['page']; x = colx()+2; y = state['y']
    r1 = pymupdf.Rect(x, y, x+W, y+h1)
    box(pg, r1, C['red'], w=2.2, fill=(1,0.97,0.97), radius=0.04)
    text(pg, x+5, y+14, f'[조건] 김민아 2차 {no}번', size=13, color=C['red'])
    yy = y + 24
    for c in conds:
        text(pg, x+6, yy, c, font='nr', size=5.8, color=(0.25,0.05,0.05)); yy += 9
    yy += 2
    for pno, r in mats:
        r = pymupdf.Rect(r); s = min(mscale, (W-10)/r.width)
        dst = pymupdf.Rect(x+6, yy, x+6+r.width*s, yy+r.height*s)
        pg.show_pdf_page(dst, K, pno-1, clip=r); yy = dst.y1 + 4
    y2 = r1.y1 + 4
    r2 = pymupdf.Rect(x, y2, x+W, y2+h2)
    box(pg, r2, C['green'], w=2.2, fill=(0.96,1,0.95), radius=0.04)
    text(pg, x+5, y2+11, '발문 초안 (수업실연)', font='nb', size=6.5, color=(0.2,0.5,0.2))
    yy = y2 + 21
    for s_ in script:
        col = (0.1,0.1,0.1) if s_.startswith('T') else (0.15,0.35,0.75) if s_.startswith('S') else (0.6,0.1,0.1)
        text(pg, x+6, yy, s_, font='nr', size=5.9, color=col); yy += 9.2
    state['y'] = r2.y1 + 6

# 강사 문제·수업실연 메모 칸은 넣지 않음
def kim(*a, **k): pass
def green(*a, **k): pass
def segs(pno, clip, gap=22):
    p=SRC[pno-1]; clip=pymupdf.Rect(clip); ys=[]
    for b in p.get_text('dict')['blocks']:
        r=pymupdf.Rect(b['bbox'])
        if r.intersects(clip) and r.height<clip.height*0.9: ys.append((max(r.y0,clip.y0),min(r.y1,clip.y1)))
    for d in p.get_drawings():
        r=d['rect']&clip
        if r.is_empty or r.width<1 and r.height<1: continue
        if r.height>clip.height*0.9 or (r.width>clip.width*0.9 and r.height>clip.height*0.5): continue
        ys.append((r.y0,r.y1))
    ys.sort(); out=[]
    for a,b in ys:
        if out and a-out[-1][1]<gap: out[-1][1]=max(out[-1][1],b)
        else: out.append([a,b])
    if not out: return [clip]
    out[0][0]=clip.y0; out[-1][1]=clip.y1
    return [pymupdf.Rect(clip.x0,a-3 if i else a,clip.x1,b+3 if i<len(out)-1 else b) for i,(a,b) in enumerate(out)]
def place_compact(pg, x, y, n, maxw, gap=22):
    pno, clip, col = n['src'][0], pymupdf.Rect(n['src'][1]), n['color']
    s = min(maxw/clip.width, n.get('maxs', NMAX)); yy=y+2
    for r in segs(pno, clip, gap):
        h=r.height*s; pg.show_pdf_page(pymupdf.Rect(x+2,yy,x+2+clip.width*s,yy+h), SRC, pno-1, clip=r); yy+=h
    R=pymupdf.Rect(x, y, x+4+clip.width*s, yy+2); box(pg, R, C[col], w=2.0); return R
def compact_h(n, maxw, gap=22):
    clip=pymupdf.Rect(n['src'][1]); s=min(maxw/clip.width, n.get('maxs', NMAX))
    return sum(r.height for r in segs(n['src'][0], clip, gap))*s+4
