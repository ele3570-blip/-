# anchored layout: each 지도서 note is placed beside the textbook spot it explains
MK='➊➋➌➍➎➏➐➑➒➓'
KEYS=[('생각열기','open'),('생각이크는','think'),('신나는놀이','play'),('함께하기','together'),('창의적탐구','explore'),('수학이야기','story')]
def note_key(n):
    h=re.sub(r'\(계속\)','',n['head'])
    for k,v in KEYS:
        if k in h: return v
    return None
def tb_anchors(pn, clip):
    clip=pymupdf.Rect(clip); A=[]
    for l in _lines(SRC[pn-1]):
        if not clip.contains(l['bb'].tl+(0.5,0.5)): continue
        for sp in l['sp']:
            t=sp['text'].strip()
            if len(t)==1 and t in MK and sp['color']==0xb85685: A.append((('num',MK.index(t)+1), sp['bbox'][1]))
        t=l['t'].replace(' ','')
        if t.startswith('생각이') and len(t)<=4: A.append((('think',None), l['bb'].y0))
        elif t=='열기' and l['font'].startswith('HSSantokki'): A.append((('open',None), l['bb'].y0-8))
        elif t.startswith('신나는놀이'): A.append((('play',None), l['bb'].y0))
        elif t in ('함께','함께하기'): A.append((('together',None), l['bb'].y0))
        elif t.startswith('창의적') and len(t)<=6: A.append((('explore',None), l['bb'].y0))
    return A
def split_purple(n):
    pno=n['src'][0]; r=pymupdf.Rect(n['src'][1]); cuts=[]
    for l in _lines(SRC[pno-1]):
        if not r.contains(l['bb'].tl+(0.5,0.5)): continue
        t=l['t']
        if t and t[0] in MK and l['bb'].x0 < r.x0+25 and l['sp'][0]['color']==0xb85685: cuts.append((l['bb'].y0-2, MK.index(t[0])+1))
    cuts.sort()
    if not cuts: return [dict(n, num=None)]
    out=[]; ys=[c[0] for c in cuts]
    if cuts[0][0]-r.y0>14 and not (n['head'] in ('본문설명',) or n['head'][:1] in MK):
        out.append(dict(n, src=(pno,(r.x0,r.y0,r.x1,cuts[0][0])), num=None))
        start=0
    for i,(y,k) in enumerate(cuts):
        y0 = r.y0 if (i==0 and not out) else y
        y1 = cuts[i+1][0] if i+1<len(cuts) else r.y1
        out.append(dict(n, src=(pno,(r.x0,y0,r.x1,y1)), num=k))
    return [o for o in out if o['src'][1][3]-o['src'][1][1]>6]
def nscale(n, w): c=pymupdf.Rect(n['src'][1]); return min(n.get('maxs',NMAX), w/c.width)
def nheight(n, w): return compact_h(dict(n, maxs=nscale(n,w)), 9999)
COLH=PH-2*M
def emit_anchor(pn, extra=()):
    for f in PRE.get(pn,[]): f()
    blocks=page_blocks(pn)
    if len(blocks)>1 and blocks[0]['name'] is None and blocks[0]['clip'][3]-blocks[0]['clip'][1]<90:
        b0,b1=blocks[0],blocks[1]; b1=dict(b1, clip=(b0['clip'][0],b0['clip'][1],*b1['clip'][2:]), marks=b0['marks']+b1['marks']); blocks=[b1]+blocks[2:]
    notes=list(extra)+[n for n in note_list(pn) if not (pn in HDRCHG and (n['color']=='chg' or n['head']==''))]+EXTRA.get(pn,[])
    mine_inh=[tuple(x['r']) for x in sections(pn) if x.get('inh') and x['kind'] not in ('purple',)]
    notes=[n for n in notes if tuple(n['src'][1]) not in mine_inh or n['src'][0]!=pn]
    if tbrect(pn+1) is not None and pn+1 not in SKIPPG:
        for x in sections(pn+1):
            if x.get('inh') and x['kind'] not in ('purple','skip','panel'):
                c=N(pn+1, tuple(x['r']), x['kind'], head=x['head']); base=re.sub(r'(\(계속\))+','',x['head'])
                idx=max([i for i,n in enumerate(notes) if re.sub(r'(\(계속\))+','',n['head'])==base], default=len(notes)-1)
                notes.insert(idx+1, c)
    pieces=[]
    for n in notes:
        pieces += split_purple(n) if n['color']=='purple' else [dict(n, num=None)]
    # anchors -> (block, y)
    AN=[(bi,a,y) for bi,b in enumerate(blocks) for a,y in tb_anchors(pn,b['clip'])]
    def find(p):
        if p['color']=='purple' and p.get('num'):
            for bi,a,y in AN:
                if a==('num',p['num']): return (bi,y)
        k=note_key(p)
        if k and not p['head'].startswith('(계속)') and '(계속)' not in p['head']:
            for bi,a,y in AN:
                if a[0]==k: return (bi,y)
        return None
    keyed=[]; last=(0, blocks[0]['clip'][1])
    for i,p in enumerate(pieces):
        f=find(p)
        if f: last=f
        keyed.append(((last[0], last[1], i), p, f is not None))
    keyed.sort(key=lambda t:t[0])
    W=NW-4
    for bi,b in enumerate(blocks):
        clip=pymupdf.Rect(b['clip']); s=TW/clip.width; th=clip.height*s
        mine=[(k,p,anc) for k,p,anc in keyed if k[0]==bi]
        # layout relative
        pos=[]; yb=0
        for k,p,anc in mine:
            h=nheight(p, W); yt=(k[1]-clip.y0)*s-6 if anc else yb
            y=max(yt, yb); pos.append((y,h,p)); yb=y+h+3
        rowh=max(th, yb)
        cap=COLH-30
        over=[]
        if rowh>cap:
            keep=[(y,h,p) for y,h,p in pos if y+h<=cap]; over=[p for y,h,p in pos if y+h>cap]; pos=keep
            rowh=max(th, max([y+h for y,h,p in pos], default=0))
        if b['name'] and (pn,b['name']) not in TOPIC_SKIP: heading(b['name'], need=rowh+22)
        ensure(rowh+3)
        x0=colx(); y0=state['y']
        _row0(pn, b['clip'], notes=[], marks=b['marks'], pad=0)
        for y,h,p in pos:
            place_compact(state['page'], x0+NX, y0+y, dict(p, maxs=nscale(p,W)), 9999)
        state['y']=y0+rowh+5
        for p in over:
            sc=min(0.62,(COLW-4)/pymupdf.Rect(p['src'][1]).width); ensure(compact_h(dict(p,maxs=sc),9999)+4)
            r=place_compact(state['page'], colx(), state['y'], dict(p,maxs=sc), 9999); state['y']=r.y1+4
    for f in HOOK.get(pn,[]): f()
