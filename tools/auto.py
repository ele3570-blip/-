# auto layout helpers on top of lib.py (exec lib.py first)
import re
def _lines(p):
    out=[]
    for b in p.get_text('dict')['blocks']:
        if b['type']: continue
        for l in b['lines']:
            sp=[s for s in l['spans'] if s['text'].strip()]
            if not sp: continue
            out.append(dict(t=''.join(s['text'] for s in sp).strip(), sp=sp, sz=max(s['size'] for s in sp), font=sp[0]['font'], bb=pymupdf.Rect(l['bbox'])))
    return out
def good(t):
    h=sum(1 for c in t if '가'<=c<='힣'); return len(t)>0 and h>=max(1,0.6*len(re.sub(r'[\s\d,.?!·()]','',t)))
def tbrect(pn):
    p=SRC[pn-1]
    for g in p.get_drawings():
        r=g['rect']
        if 405<r.height<445 and r.width>300:
            return pymupdf.Rect(max(r.x0,0), r.y0, min(r.x1,p.rect.width), r.y1)
    return None
HEADC = [('본문설명','purple'),('교육과정변화','chg'),('수준별지도자료','yellow'),('참고자료','yellow'),('지도방법','orange')]
SKIP = ('풀이',)
def sections(pn):
    p=SRC[pn-1]; tb=tbrect(pn); even = pn%2==0
    if tb is None: return []
    ls=[l for l in _lines(p) if l['bb'].y0>44 and l['bb'].y1<p.rect.height-30 and not tb.intersects(l['bb'])]
    cols = [(44,240,0,tb.y1),(44,247,tb.y1,999),(250,526,tb.y1,999)] if even else [(357,553,0,tb.y1),(70,348,tb.y1,999),(355,553,tb.y1,999)]
    secs=[]; cur=None
    for ci,(x0,x1,ya,yb) in enumerate(cols):
        cl=sorted([l for l in ls if x0-4<=l['bb'].x0<x1 and ya-2<=l['bb'].y0<yb], key=lambda l:l['bb'].y0)
        if not cl: continue
        first=True
        for l in cl:
            t=re.sub(r'\s','',l['t'])
            kind=None
            if 'NanumSquareRound' in l['font'] and 10.5<l['sz']<11.6:
                kind='skip' if t.endswith('풀이') else next((c for k,c in HEADC if k in t), 'orange')
                head=t
            elif 'Gyeokdong' in l['font'] and 9<l['sz']<9.8:
                kind='panel'; head=t
            elif cur and cur['kind']=='purple' and re.match(r'^[➊➋➌➍➎]', l['t']) and 'Myeongjo' in l['font']:
                kind='purple'; head=l['t'][:1]
            elif cur and cur['kind']=='yellow' and 'NanumSquareRound' in l['font'] and 8<l['sz']<9 and t in ('상','중','하','하중'):
                kind='yellow'; head=t
            if kind or first and cur is None:
                cur=dict(kind=kind or 'orange', head=head if kind else '', col=ci, r=pymupdf.Rect(x0, l['bb'].y0-3, x1, l['bb'].y1+2), pn=pn); secs.append(cur)
            elif first:  # continuation into new column
                cur=dict(kind=cur['kind'], head=cur['head']+'(계속)', col=ci, r=pymupdf.Rect(x0, l['bb'].y0-3, x1, l['bb'].y1+2), pn=pn); secs.append(cur)
            else:
                cur['r'].y1=max(cur['r'].y1, l['bb'].y1+2)
            first=False
    # extend to include drawings/images just below text inside each section span
    for i,s in enumerate(secs):
        nxt=[t['r'].y0 for t in secs if t['col']==s['col'] and t['r'].y0>s['r'].y0]
        lim=min(nxt) if nxt else s['r'].y1+0
        for g in p.get_drawings():
            r=g['rect']
            if r.x0>=s['r'].x0-3 and r.x1<=s['r'].x1+3 and r.y0>=s['r'].y0 and r.y1<=lim and r.height<200: s['r'].y1=max(s['r'].y1, r.y1+1)
        for im in p.get_image_info():
            r=pymupdf.Rect(im['bbox'])
            if r.x0>=s['r'].x0-3 and r.x1<=s['r'].x1+3 and r.y0>=s['r'].y0 and r.y1<=lim: s['r'].y1=max(s['r'].y1, r.y1+1)
    return secs

def tbinfo(pn):
    p=SRC[pn-1]; tb=tbrect(pn); even=pn%2==0
    inner = pymupdf.Rect(262 if even else 52, tb.y0, 534 if even else 350, tb.y1-6)
    ls=[l for l in _lines(p) if inner.contains(l['bb'].tl+(1,1)) and l['bb'].y1<tb.y1-12]
    imgs=[pymupdf.Rect(i['bbox'])&inner for i in p.get_image_info()]
    ys=[l['bb'].y1 for l in ls]+[r.y1 for r in imgs if not r.is_empty]
    top=min([l['bb'].y0 for l in ls]+[r.y0 for r in imgs if not r.is_empty]+[999])
    inner.y0=max(tb.y0, top-4); inner.y1=min(tb.y1-4, max(ys+[0])+4)
    topics=[]; terms=[]
    for l in ls:
        for s in l['sp']:
            r=pymupdf.Rect(s['bbox'])
            if s['color']==0x622e3c and s['size']>6: topics.append((r.y0, s['text'].strip(), l))
            if s['color']==0x964b35: terms.append((r, s['text'].strip(), l))
    # merge topic spans on same line
    tp={}
    for y,t,l in topics: tp.setdefault(round(l['bb'].y0), []).append(t)
    topics=sorted((y, ' '.join(v)) for y,v in tp.items())
    return inner, ls, topics, terms
import subprocess, tempfile
def ocr(pn, r):
    p=SRC[pn-1]; pix=p.get_pixmap(clip=pymupdf.Rect(r)+(-2,-2,2,2), dpi=400)
    f=tempfile.mktemp(suffix='.png'); pix.save(f)
    t=subprocess.run(['tesseract',f,'-','-l','kor','--psm','7'],capture_output=True,text=True).stdout
    os.remove(f); return re.sub(r'\s+',' ',t).strip()
FIX=[('머떤','어떤'),('머느','어느'),('머디','어디'),('머떻','어떻'),('머떻게','어떻게'),('메 ','에 '),('네교','비교'),('무멋','무엇'),('@',''),('}',''),(')',''),('|','')]
FIX2=[('니교','비교'),('금셈','곱셈'),('미용','이용'),('나늦셈','나눗셈'),('머떨게','어떻게'),('밸셈','뺄셈'),('받정식','방정식'),('정네레','정비례'),('반네레','반비례'),('71호','기호'),('사미','사이'),('메서','에서'),('메는','에는'),('크717','크기가'),('크7의','크기의'),('크7와','크기와'),('성질미','성질이'),('변들','변을'),(']인각','끼인각'),('다각혐','다각형'),('다각선','대각선'),('부새끌','부채꼴'),('점다면체','정다면체'),('뿔이 부피','뿔의 부피'),('불의 걷넓이','뿔의 겉넓이'),('대값으로','대푯값으로'),('풀?','풀까?')]
TAILS=[('간단히 나타낼','간단히 나타낼까?'),('관계가 있','관계가 있을까?'),('해석','해석할까?'),('분포를 어떻게','분포를 어떻게 비교할까?'),('관계가 있을까','관계가 있을까?'),('위치 관계가 있을까','위치 관계가 있을까?'),('어떻게 나타낼까','어떻게 나타낼까?')]
def clean_topic(t):
    for a,b in FIX: t=t.replace(a,b)
    for a,b in FIX2: t=t.replace(a,b)
    t=re.sub(r'^[^가-힣<]*', '', t).strip()
    t=re.sub(r'^(때|몰)\s+', '', t)
    if sum('가'<=c<='힣' for c in t)<5: return None
    t=t.rstrip(' .:;')
    for a,b in TAILS:
        if t.endswith(a): t=t[:-len(a)]+b; break
    if not t.endswith('?') and t.endswith('까'): t+='?'
    t=re.sub(r'([^까])\?$', r'\1까?', t)
    return t
TOPIC_OVR={}
def topic_name(pn, y, t, ls, inner, terms):
    if (pn,round(y)) in TOPIC_OVR: return TOPIC_OVR[(pn,round(y))]
    if good(t): return t.strip()
    l=[l for l in ls if abs(l['bb'].y0-y)<3][0]; b=l['bb']
    return clean_topic(ocr(pn,(inner.x0,b.y0-2,inner.x1,b.y1+2)))

BADGE=[0]
def term_marks(pn, inner, terms, y0, y1):
    marks=[]; groups=[]
    for r,t,l in terms:
        if not (y0<=r.y0<y1): continue
        marks.append(('hl',(r.x0-1,r.y0-1,r.x1+1,r.y1+1)))
        lb=l['bb']
        g=next((g for g in groups if g.y0-6<=lb.y0<=g.y1+6), None)
        if g: g|=lb
        else: groups.append(pymupdf.Rect(lb))
    for g in groups:
        g=pymupdf.Rect(max(inner.x0,g.x0-4), g.y0-3, min(inner.x1,g.x1+4), g.y1+3)
        marks.append(('box',tuple(g))); BADGE[0]+=1
        marks.append(('badge',(max(inner.x0+6,g.x0-4), g.y0+6), BADGE[0]))
    return marks

def page_blocks(pn):
    inner, ls, topics, terms = tbinfo(pn)
    cuts=[inner.y0]+[y-5 for y,_ in topics if y-5>inner.y0+20]+[inner.y1]
    names=[None]+[topic_name(pn,y,t,ls,inner,terms) for y,t in topics if y-5>inner.y0+20]
    if topics and not (topics[0][0]-5>inner.y0+20): names[0]=topic_name(pn,*topics[0],ls,inner,terms)
    blocks=[]
    for i in range(len(cuts)-1):
        a,b=cuts[i],cuts[i+1]
        # split very tall blocks (> 300) at largest gap
        blocks.append(dict(clip=(inner.x0,a,inner.x1,b), name=names[i], marks=term_marks(pn,inner,terms,a,b)))
    return blocks

def note_list(pn):
    secs=[s for s in sections(pn) if s['kind'] not in ('skip','panel')]
    secs=sorted(secs, key=lambda s:(s['col'], s['r'].y0))
    # clip overlaps within column
    for s in secs:
        nx=[t['r'].y0 for t in secs if t['col']==s['col'] and t['r'].y0>s['r'].y0+2]
        if nx: s['r'].y1=min(s['r'].y1, min(nx)-1)
    # merge header-only stubs ("본문설명" title alone) into next
    haspanel=any(s['kind']=='panel' for s in sections(pn))
    out=[]
    for s in secs:
        if haspanel and s['head']=='' and s['col']==0: continue
        pass  # 수준별 지도 자료(상·중·하)는 모두 포함
        if s['r'].height<26 and s['head'] in ('본문설명','수준별지도자료',''): s['stub']=True
        out.append(s)
    res=[]; carry=None
    for s in out:
        if s.get('stub'): carry=s; continue
        r=pymupdf.Rect(s['r'])
        if carry and carry['col']==s['col'] and abs(carry['r'].y1-s['r'].y0)<12: r|=carry['r']
        carry=None
        if r.height<14: continue
        if s['kind']=='chg': continue
        res.append(N(pn, tuple(r), s['kind'], head=s['head']))
    return res

def panel_rect(pn, name='지도상의유의점'):
    ss=[s for s in sections(pn) if s['kind']=='panel' and s['head'].startswith(name)]
    allp=[s for s in sections(pn) if s['kind']=='panel']
    out=[]
    for s in ss:
        nx=[t['r'].y0 for t in allp if t['col']==s['col'] and t['r'].y0>s['r'].y0+2]
        r=pymupdf.Rect(s['r']);
        if nx: r.y1=min(r.y1,min(nx)-1)
        out.append(N(pn,tuple(r),'pink',maxs=0.85))
    return out

def subtitle(pn):
    for l in _lines(SRC[pn-1]):
        if 'NanumSquareRound' in l['font'] and 11.7<l['sz']<12.1: return l['t'].strip()
    return ''
HDRCHG=set(); SKIPPG=set(); EXTRA={}
HOOK={}   # pn -> list of callables run after that page's rows
PRE={}    # pn -> list of callables run before that page's rows
TOPIC_SKIP=set()
def emit_page(pn):
    for f in PRE.get(pn,[]): f()
    heads=[re.sub(r'\(계속\)','',x['head']) for x in sections(pn)] if tbrect(pn) else []
    if tbrect(pn) is None or pn in SKIPPG or any(h in ('배운내용확인하기풀이','준비학습풀이') for h in heads):
        for f in HOOK.get(pn,[]): f()
        return
    blocks=page_blocks(pn); notes=[n for n in note_list(pn) if not (pn in HDRCHG and (n['color']=='chg' or n['head']==''))]+EXTRA.get(pn,[])
    # merge tiny leading block into next
    if len(blocks)>1 and blocks[0]['name'] is None and blocks[0]['clip'][3]-blocks[0]['clip'][1]<90:
        b0,b1=blocks[0],blocks[1]; b1['clip']=(b0['clip'][0],b0['clip'][1],*b1['clip'][2:]); b1['marks']=b0['marks']+b1['marks']; blocks=blocks[1:]
    wide=[n for n in notes if pymupdf.Rect(n['src'][1]).width>230]
    side=[n for n in notes if n not in wide]
    s0=TW/ (blocks[0]['clip'][2]-blocks[0]['clip'][0])
    assign=[[] for _ in blocks]; bi=0; acc=0
    for n in side:
        c=pymupdf.Rect(n['src'][1]); h=c.height*min((NW-4)/c.width,0.7)+6
        while bi<len(blocks)-1 and acc+h > (blocks[bi]['clip'][3]-blocks[bi]['clip'][1])*s0+30 and acc>0:
            bi+=1; acc=0
        assign[bi].append(n); acc+=h
    for i,b in enumerate(blocks):
        if b['name'] and (pn,b['name']) not in TOPIC_SKIP: heading(b['name'], need=min((b['clip'][3]-b['clip'][1])*TW/(b['clip'][2]-b['clip'][0]), 360)+34)
        row(pn, b['clip'], notes=assign[i], marks=b['marks'], below=[dict(n, maxs=0.62) for n in wide] if i==len(blocks)-1 else ())
    for f in HOOK.get(pn,[]): f()

def build_unit(roman, pages, starts, unit_sub, out_path, tail_skip=()):
    """starts: list of 소단원 start pages; pages: (first,last) of unit material"""
    a,b=pages
    HDRCHG.update(range(a,starts[0])); SKIPPG.update(range(a+1,starts[0]))
    EXTRA[a]=[n for p in range(a+1,starts[0]) for n in note_list(p) if '단원도입' in n['head']]
    unit_chg=[n for p in range(a,starts[0]) for n in note_list(p) if n['color']=='chg']
    for k,st in enumerate(starts):
        end=(starts[k+1]-1) if k+1<len(starts) else b
        first= a if k==0 else st
        title=f'{roman} {k+1}. {subtitle(st)}'
        hn=panel_rect(st)
        header(title, unit_sub, notes=hn)
        for pn in range(first, end+1):
            if pn in tail_skip: continue
            emit_page(pn)
    out.save(out_path, garbage=3, deflate=True)

_NRF=pymupdf.Font(fontfile=F+'Noto_Sans_KR_wght_400.ttf')
def heading(t, need=40):
    ensure(need)
    pg = state['page']; x = colx()
    if state['y'] > M + 5 and not (state['col']==1 and abs(state['y']-HB.get(id(pg),-99))<1):
        pg.draw_line((x, state['y']+2), (x+COLW, state['y']+2), color=(0.1,0.1,0.1), width=1.2)
        state['y'] += 6
    s=f'<{t}>'; size=16
    while _NRF.text_length(s, size)>COLW-8 and size>9: size-=0.5
    text(pg, x+4, state['y']+19, s, font='nr', size=size, color=C['title'])
    state['y'] += 26

def _wrap(lines, size, width):
    out=[]
    for ln in lines:
        ind = '    ' if ln[:2] in ('T:','S:') else '   '
        cur=''
        for ch in ln:
            if _NRF.text_length(cur+ch, size) > width:
                # break at last space if possible
                k=cur.rfind(' ')
                if k>len(cur)*0.6: out.append(cur[:k]); cur=ind+cur[k+1:]+ch
                else: out.append(cur); cur=ind+ch
            else: cur+=ch
        out.append(cur)
    return out


_SEC={}
_sections0 = sections
def sections(pn):
    if pn in _SEC: return _SEC[pn]
    ss=_sections0(pn)
    if ss and ss[0]['head']=='' and ss[0]['kind']=='orange' and pn>1 and not any(x['kind']=='panel' for x in ss):
        prev=_sections0(pn-1) if tbrect(pn-1) else []
        fresh=[x for x in ss[1:] if pn%2==1 and x['col']==1 and x['head'] and '(계속)' not in x['head']]
        if fresh and (fresh[0]['kind']=='skip' or re.sub(r'\(계속\)','',fresh[0]['head']) in ('배운내용확인하기풀이','단원마무리하기풀이','교구&공학도구지도방법','스스로돌아보기지도방법','창의UP프로젝트지도방법')):
            ss[0]['kind']='skip'; ss[0]['head']=fresh[0]['head']+'(계속)'; prev=[]
        if prev:
            k=prev[-1]['kind']
            if k!='panel': ss[0]['kind']=k; ss[0]['head']=prev[-1]['head']+'(계속)'
            # propagate to its column continuations
            for s in ss[1:]:
                if s['head']=='(계속)' or s['head'].startswith('(계속)'): s['kind']=k
    _SEC[pn]=ss
    return ss

# fix: strip section text that flows into the bottom column directly below it
_sections1 = sections
_SEC2={}
def sections(pn):
    if pn in _SEC2: return _SEC2[pn]
    ss=_sections1(pn)
    even=pn%2==0; bc = 1 if even else 2
    strip=[s for s in ss if s['col']==0]
    below=[s for s in ss if s['col']==bc]
    if strip and below and strip[-1]['kind'] not in ('panel',):
        S=strip[-1]; F=below[0]
        if F['head'].endswith('(계속)') or F['head']=='':
            ls=sorted([l for l in _lines(SRC[pn-1]) if F['r'].contains(l['bb'].tl+(1,1))], key=lambda l:l['bb'].y0)
            ysplit=None; prev=None
            for l in ls:
                if prev is not None and l['bb'].y0-prev>18: ysplit=l['bb'].y0-3; break
                prev=max(prev or 0, l['bb'].y1)
            if ls and ls[0]['bb'].y0 - S['r'].y1 < 30:
                end = ysplit if ysplit else F['r'].y1
                lead_end = prev+2 if ysplit else F['r'].y1
                if F['kind']!=S['kind'] or True:
                    S['r'] = pymupdf.Rect(min(S['r'].x0,F['r'].x0), S['r'].y0, max(S['r'].x1,F['r'].x1), lead_end)
                    if ysplit: F['r'].y0 = ysplit
                    else: ss.remove(F)
    _SEC2[pn]=ss
    return ss
_sections2 = sections
_SEC3={}
def sections(pn):
    if pn in _SEC3: return _SEC3[pn]
    ss=_sections2(pn)
    for s in ss:
        if s['r'].y1>733: s['r'].y1=733
    ss=[s for s in ss if s['r'].height>4]
    _SEC3[pn]=ss; return ss
_sections3 = sections
_SEC4={}
def sections(pn):
    if pn in _SEC4: return _SEC4[pn]
    ss=_sections3(pn); bc = 1 if pn%2==0 else 2
    strip=[s for s in ss if s['col']==0]
    if strip and strip[-1]['kind']=='panel':
        S=strip[-1]
        for F in ss:
            if F['col']==bc and F['head'].endswith('(계속)') and F['r'].y0-S['r'].y1<30 and abs(F['r'].x0-S['r'].x0)<15:
                F['kind']='panel'
    _SEC4[pn]=ss; return ss
# odd page: first bottom-left section without its own heading continues the previous page's last section
_sections4 = sections
_SEC5={}
def sections(pn):
    if pn in _SEC5: return _SEC5[pn]
    ss=_sections4(pn)
    if pn%2==1 and tbrect(pn-1) is not None:
        c1=[s for s in ss if s['col']==1]
        if c1 and (c1[0]['head']=='' or c1[0]['head'].startswith('(계속)') or (c1[0]['head'].endswith('(계속)') and (c1[0]['kind']=='purple' or c1[0]['kind']==sections(pn-1)[-1]['kind'] if sections(pn-1) else False))):
            prev=sections(pn-1)
            if prev:
                L=prev[-1]
                if L['kind']!='panel':
                    c1[0]['kind']=L['kind']; c1[0]['head']=re.sub(r'(\(계속\))+$','',L['head'])+'(계속)'; c1[0]['inh']=True
    _SEC5[pn]=ss; return ss
# drop 배운 내용 풀이 tails mislabeled as notes, and near-empty continuation fragments
_sections5 = sections
_SEC6={}
def sections(pn):
    if pn in _SEC6: return _SEC6[pn]
    ss=_sections5(pn); L=_lines(SRC[pn-1])
    prev=_sections5(pn-1) if tbrect(pn-1) is not None else []
    for s in ss:
        if s['kind'] in ('skip','panel'): continue
        t=''.join(l['t'] for l in L if s['r'].contains(l['bb'].tl+(1,1))).replace(' ','')
        cont = s['head']=='' or '(계속)' in s['head']
        if '자료집을활용' in t or '교수·학습자료집' in t: s['kind']='skip'
        elif cont and s['col']==1 and pn%2==1 and prev and prev[-1]['kind']=='skip': s['kind']='skip'
        elif cont and len(t)<15: s['kind']='skip'
    _SEC6[pn]=ss; return ss
