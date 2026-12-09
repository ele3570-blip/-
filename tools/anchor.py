import contextlib
def GROUP(*a): return contextlib.nullcontext()
# anchored layout: each 지도서 note is placed beside the textbook spot it explains
MK='➊➋➌➍➎➏➐➑➒➓'
KEYS=[('생각열기','open'),('생각이크는','think'),('신나는놀이','play'),('함께하기','together'),('창의적탐구','explore'),('수학이야기','story')]
def note_key(n):
    h=re.sub(r'\(계속\)','',n['head'])
    for k,v in KEYS:
        if k in h: return v
    return None
def tb_anchors(pn, clip):
    clip=pymupdf.Rect(clip)+(-5,0,4,0); A=[]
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
def nheight(n, w):
    if n.get('hand'): return len(hand_lines(n['text'], n['size'], w))*n['size']*1.05+4
    return compact_h(dict(n, maxs=nscale(n,w)), 9999)
COLH=PH-2*M
def page_blocks_m(pn):
    blocks=page_blocks(pn)
    if len(blocks)>1 and blocks[0]['name'] is None and blocks[0]['clip'][3]-blocks[0]['clip'][1]<90:
        b0,b1=blocks[0],blocks[1]; b1=dict(b1, clip=(b0['clip'][0],b0['clip'][1],*b1['clip'][2:]), marks=b0['marks']+b1['marks']); blocks=[b1]+blocks[2:]
    return blocks
def page_notes(pn):
    notes=[n for n in note_list(pn) if not (pn in HDRCHG and (n['color']=='chg' or n['head']==''))]+EXTRA.get(pn,[])
    mine_inh=[tuple(x['r']) for x in sections(pn) if x.get('inh') and x['kind'] not in ('purple',)]
    notes=[n for n in notes if not (n['src'][0]==pn and tuple(n['src'][1]) in mine_inh)]
    if tbrect(pn+1) is not None and pn+1 not in SKIPPG:
        for x in sections(pn+1):
            if x.get('inh') and x['kind'] not in ('purple','skip','panel'):
                c=N(pn+1, tuple(x['r']), x['kind'], head=x['head']); base=re.sub(r'(\(계속\))+','',x['head'])
                idx=max([i for i,n in enumerate(notes) if re.sub(r'(\(계속\))+','',n['head'])==base], default=len(notes)-1)
                notes.insert(idx+1, c)
    # merge vertically continuing pieces of the same box (same page & x)
    out=[]
    for n in notes:
        if out and n['color']!='purple' and out[-1]['src'][0]==n['src'][0] and re.sub(r'(\(계속\))+','',out[-1]['head'])==re.sub(r'(\(계속\))+','',n['head']) and abs(out[-1]['src'][1][0]-n['src'][1][0])<10:
            a=pymupdf.Rect(out[-1]['src'][1])|pymupdf.Rect(n['src'][1]); out[-1]=dict(out[-1], src=(n['src'][0], tuple(a)))
        else: out.append(n)
    return out
ASSIGN={}
HANDS=[]
_PENF=pymupdf.Font(fontfile=F+'Nanum_Pen_Script.ttf')
def hand_lines(t, size, w):
    out=[]
    for para in t.split('\n'):
        cur=''
        for ch in para:
            if _PENF.text_length(cur+ch, size)>w and cur:
                k=cur.rfind(' ')
                if k>0: out.append(cur[:k]); cur=cur[k+1:]+ch
                else: out.append(cur); cur=ch
            else: cur+=ch
        out.append(cur)
    return out
def plan_all(pages):
    pages=list(pages); BL={pn:page_blocks_m(pn) for pn in pages}
    AN={pn:[(bi,a,y) for bi,b in enumerate(BL[pn]) for a,y in tb_anchors(pn,b['clip'])] for pn in pages}
    seq=0; last=None; lastnum=0
    CLAIM={pn:{q.get('num') for n in page_notes(pn) if n['color']=='purple' for q in split_purple(n)} for pn in pages}
    for pn in pages:
        if last is None or last[0]!=pn and not any(True for _ in []): pass
        if last is None: last=(pn,0,BL[pn][0]['clip'][1])
        for n in page_notes(pn):
            for p in (split_purple(n) if n['color']=='purple' else [dict(n,num=None)]):
                f=None
                if p['color']=='purple' and p.get('num'):
                    order=[pn,pn-1,pn+1]
                    for q in order:
                        if q in AN and (q==pn or p['num'] not in CLAIM.get(q,())):
                            hit=[(bi,y) for bi,a,y in AN[q] if a==('num',p['num'])]
                            if hit: f=(q,)+hit[0]; break
                else:
                    k=note_key(p)
                    if k and '(계속)' not in p['head']:
                        for q in (pn,pn+1):
                            if q in AN:
                                hit=[(bi,y) for bi,a,y in AN[q] if a[0]==k]
                                if hit: f=(q,)+hit[0]; break
                cont = p['head']=='' or '(계속)' in p['head'] or (p['color']=='purple' and not p.get('num'))
                if f is None and not cont:
                    lb=len(BL[pn])-1; f=(pn,lb,BL[pn][lb]['clip'][3]); anc=False
                elif f is None:
                    f=last if last[0]>=pn-1 else (pn,0,BL[pn][0]['clip'][1]); anc=False
                    if f[0]<pn and False: pass
                else: anc=True
                if not anc and last[0]<pn and last[0]!=pn-1: f=(pn,0,BL[pn][0]['clip'][1])
                last=f; seq+=1
                if anc: lastnum=p.get('num') or 0
                ASSIGN.setdefault((f[0],f[1]),[]).append(((f[2],seq),dict(p, _n=lastnum),anc))
        if last[0]<pn: last=(pn,0,BL[pn][0]['clip'][1])
    for hd in HANDS:
        if hd['pn'] not in BL: continue
        bl=BL[hd['pn']]; bi=0
        for i,b in enumerate(bl):
            if b['clip'][1]-2<=hd['y']<=b['clip'][3]: bi=i
        if hd['y']<bl[0]['clip'][1]: bi=0
        seq+=1
        ASSIGN.setdefault((hd['pn'],bi),[]).append(((max(hd['y'],bl[bi]['clip'][1]),seq),dict(hd, hand=True, color=hd['color'], head='', _n=99),True))
    for k in ASSIGN:
        L=sorted(ASSIGN[k], key=lambda t:(t[0][0], t[0][1]))
        ch=True
        while ch:
            ch=False
            for i in range(len(L)-1):
                a,b=L[i],L[i+1]
                if abs(a[0][0]-b[0][0])<8 and (a[1]['_n'],a[0][1])>(b[1]['_n'],b[0][1]): L[i],L[i+1]=b,a; ch=True
        ASSIGN[k]=L
def emit_anchor(pn):
    for f in PRE.get(pn,[]): f()
    blocks=page_blocks_m(pn); W=NW-4
    for bi,b in enumerate(blocks):
        clip=pymupdf.Rect(b['clip']); s=TW/clip.width; th=clip.height*s
        mine=ASSIGN.get((pn,bi),[])
        pos=[]; yb=0
        for k,p,anc in mine:
            h=nheight(p, W); yt=(k[0]-clip.y0)*s-6 if anc else yb
            y=max(yt, yb); pos.append((y,h,p)); yb=y+h+3
        rowh=max(th, yb); cap=COLH-30; over=[]
        if state['page'] is not None:
            hh=22 if b['name'] else 0
            rem=PH-M-state['y']-hh-6
            if rowh>rem and th<=rem and rem>150 and any(y+h<=rem for y,h,p in pos): cap=min(cap,rem)
        if rowh>cap and pos and sum(h+3 for y,h,p in pos)<=cap:
            # pull notes up (earlier ones may move above their anchor) so that all stay beside the textbook
            ny=cap
            for i in range(len(pos)-1,-1,-1):
                y,h,p=pos[i]; y=min(y, ny-h-3); pos[i]=(y,h,p); ny=y
            rowh=max(th, max(y+h for y,h,p in pos)+3)
        if rowh>cap:
            # pull up as much as possible, then split the first note that does not fit
            ny=0; P2=[]
            for y,h,p in pos:
                P2.append((y,h,p))
            keep=[(y,h,p) for y,h,p in P2 if y+h<=cap]; over=[p for y,h,p in P2 if y+h>cap]
            if over and not over[0].get('hand'):
                p0=over[0]; ystart=max([y+h+3 for y,h,p in keep], default=0)
                ydes=[y for y,h,p in P2 if p is p0][0]
                ystart=max(ystart, min(ydes, cap-80))
                avail=cap-ystart
                if avail>60:
                    sc=nscale(p0,W); R=pymupdf.Rect(p0['src'][1])
                    ls=sorted([l['bb'] for l in _lines(SRC[p0['src'][0]-1]) if R.contains(l['bb'].tl+(0.5,0.5))], key=lambda b:b.y0)
                    cut=None
                    for i in range(1,len(ls)):
                        if ls[i].y0>=ls[i-1].y1-0.5 and (ls[i].y0-1-R.y0)*sc+4<=avail: cut=ls[i].y0-1
                    if cut and cut-R.y0>20:
                        pa=dict(p0, src=(p0['src'][0],(R.x0,R.y0,R.x1,cut))); pb=dict(p0, src=(p0['src'][0],(R.x0,cut,R.x1,R.y1)))
                        keep.append((ystart, nheight(pa,W), pa)); over[0]=pb
            pos=keep
            rowh=max(th, max([y+h for y,h,p in pos], default=0))
        if b['name'] and (pn,b['name']) not in TOPIC_SKIP: heading(b['name'], need=rowh+22)
        ensure(rowh+3)
        x0=colx(); y0=state['y']
        _row0(pn, b['clip'], notes=[], marks=b['marks'], pad=0)
        for y,h,p in pos:
            if p.get('hand'):
              with GROUP('hand', p['text']):
                for li,line in enumerate(hand_lines(p['text'], p['size'], W)):
                    text(state['page'], x0+NX+2, y0+y+p['size']*0.95+li*p['size']*1.05, line, size=p['size'], color=C[p['color']])
                continue
            place_compact(state['page'], x0+NX, y0+y, dict(p, maxs=nscale(p,W)), 9999)
        state['y']=y0+rowh+5
        for p in over:
            sc=min(0.62,(COLW-4)/pymupdf.Rect(p['src'][1]).width); ensure(compact_h(dict(p,maxs=sc),9999)+4)
            r=place_compact(state['page'], colx(), state['y'], dict(p,maxs=sc), 9999); state['y']=r.y1+4
    for f in HOOK.get(pn,[]): f()
