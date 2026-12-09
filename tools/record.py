# Records every placed piece (element) so the layout can be edited by hand and re-rendered.
import json, os, contextlib
LAYOUT_DIR=os.environ.get('LAYOUT_DIR','/home/user/-/tools/layout')
GROUPS=[]; _stack=[]; _rec_on=[True]; _seq=[0]; _keys={}
def _norm(v):
    if isinstance(v,(pymupdf.Rect,pymupdf.Point)): return [float(x) for x in v]
    if isinstance(v,(list,tuple)): return [_norm(x) for x in v]
    return v
def _rec(op, page, **kw):
    if not _rec_on[0]: return
    _seq[0]+=1
    g=_stack[-1] if _stack else None
    if g is None:
        g=dict(kind='misc', key='misc|'+op+'|'+str(kw.get('text',''))[:30], ops=[], seq=_seq[0]); GROUPS.append(g)
    if 'seq' not in g: g['seq']=_seq[0]
    g['ops'].append(dict(op=op, page=page.number, **{k:_norm(v) for k,v in kw.items()}))
_P=pymupdf.Page
_o_spp=_P.show_pdf_page; _o_dr=_P.draw_rect; _o_dl=_P.draw_line; _o_do=_P.draw_oval; _o_dp=_P.draw_polyline; _o_it=_P.insert_text
def _spp(self, rect, src, pno=0, clip=None, **k):
    _rec('spp', self, rect=pymupdf.Rect(rect), pno=pno, clip=pymupdf.Rect(clip) if clip is not None else None); return _o_spp(self, rect, src, pno, clip=clip, **k)
def _dr(self, rect, color=None, fill=None, width=1, radius=None, fill_opacity=1, **k):
    _rec('rect', self, rect=pymupdf.Rect(rect), color=color, fill=fill, width=width, radius=radius, fill_opacity=fill_opacity); return _o_dr(self, rect, color=color, fill=fill, width=width, radius=radius, fill_opacity=fill_opacity, **k)
def _dl(self, p1, p2, color=None, width=1, **k):
    _rec('line', self, p1=pymupdf.Point(p1), p2=pymupdf.Point(p2), color=color, width=width); return _o_dl(self, p1, p2, color=color, width=width, **k)
def _do(self, rect, color=None, fill=None, width=1, **k):
    _rec('oval', self, rect=pymupdf.Rect(rect), color=color, fill=fill, width=width); return _o_do(self, rect, color=color, fill=fill, width=width, **k)
def _dp(self, points, color=None, fill=None, width=1, **k):
    _rec('poly', self, points=[list(p) for p in points], color=color, fill=fill, width=width); return _o_dp(self, points, color=color, fill=fill, width=width, **k)
def _it(self, point, text, fontname='helv', fontsize=11, color=None, render_mode=0, border_width=0.05, rotate=0, **k):
    _rec('text', self, point=pymupdf.Point(point), text=text, fontname=fontname, fontsize=fontsize, color=color, render_mode=render_mode, border_width=border_width, rotate=rotate)
    return _o_it(self, point, text, fontname=fontname, fontsize=fontsize, color=color, render_mode=render_mode, border_width=border_width, rotate=rotate, **k)
_P.show_pdf_page=_spp; _P.draw_rect=_dr; _P.draw_line=_dl; _P.draw_oval=_do; _P.draw_polyline=_dp; _P.insert_text=_it
@contextlib.contextmanager
def GROUP(kind, key):
    if _stack:  # nested inside another piece: keep with it unless it is a note/textbook of its own
        pass
    g=dict(kind=kind, key=f'{kind}|{key}', ops=[]); _stack.append(g)
    try: yield g
    finally:
        _stack.pop()
        if g['ops']: GROUPS.append(g)
def _wrap(fname, kind, keyf, top_only=False):
    f=globals()[fname]
    def w(*a, **k):
        if top_only and _stack: return f(*a, **k)
        with GROUP(kind, keyf(*a, **k)): return f(*a, **k)
    globals()[fname]=w
_r=lambda r: ','.join(str(round(v)) for v in r)
_wrap('_row0','tb', lambda pno, clip, *a, **k: f'{pno}|{_r(clip)}')
_wrap('place_note','note', lambda pg,x,y,n,*a,**k: f"{n['src'][0]}|{_r(n['src'][1])}")
_wrap('place_compact','note', lambda pg,x,y,n,*a,**k: f"{n['src'][0]}|{_r(n['src'][1])}")
_wrap('heading','heading', lambda t,*a,**k: t)
_wrap('memo','memo', lambda lines,*a,**k: lines[0][1])
_wrap('header','header', lambda title,*a,**k: title)
_wrap('text','text', lambda pg,x,y,s,*a,**k: s, top_only=True)
_newpage0=newpage
def newpage():
    _rec_on[0]=False
    try: return _newpage0()
    finally: _rec_on[0]=True
_FF={'pen':'Nanum_Pen_Script.ttf','nr':'Noto_Sans_KR_wght_400.ttf','nb':'Noto_Sans_KR_wght_700.ttf','gg':'Gaegu_wght_700.ttf'}
_FONTS={}
def _font(n):
    if n not in _FONTS: _FONTS[n]=pymupdf.Font(fontfile=F+_FF[n]) if n in _FF else pymupdf.Font('helv')
    return _FONTS[n]
def _obox(o):
    k=o['op']
    if k in ('spp','oval'): return pymupdf.Rect(o['rect'])
    if k=='rect': w=(o['width'] or 0)/2; return pymupdf.Rect(o['rect'])+(-w,-w,w,w)
    if k=='line': return pymupdf.Rect(pymupdf.Point(o['p1']),pymupdf.Point(o['p1']))|pymupdf.Point(o['p2'])
    if k=='poly':
        r=pymupdf.Rect(o['points'][0],o['points'][0])
        for p in o['points']: r|=p
        return r
    if k=='text':
        x,y=o['point']; s=o['fontsize']; w=_font(o['fontname']).text_length(o['text'], s)
        return pymupdf.Rect(x, y-s*0.95, x+w, y+s*0.3)
def elements():
    els=[]; seen={}
    for g in sorted(GROUPS, key=lambda g:g.get('seq',0)):
        bb=None
        for o in g['ops']:
            b=_obox(o); bb=b if bb is None else bb|b
        k=g['key']; seen[k]=seen.get(k,0)+1
        eid=k if seen[k]==1 else f'{k}#{seen[k]}'
        els.append(dict(id=eid, kind=g['kind'], p=g['ops'][0]['page'], bbox=[round(v,2) for v in bb], ops=g['ops']))
    return els
def _setup_page(doc):
    pg=doc.new_page(width=PW, height=PH); fonts(pg)
    sh=pg.new_shape()
    for x in range(0, PW, 14): sh.draw_line((x,0),(x,PH))
    for y in range(0, PH, 14): sh.draw_line((0,y),(PW,y))
    sh.finish(color=(0.88,0.88,0.9), width=0.4); sh.commit()
    _o_dl(pg, (PW/2, 0), (PW/2, PH), color=(0.2,0.2,0.2), width=0.8)
    return pg
def _replay(pg, ops, T=lambda p:p, s=1.0):
    TR=lambda r: pymupdf.Rect(T(pymupdf.Point(r[0],r[1])), T(pymupdf.Point(r[2],r[3])))
    for o in ops:
        k=o['op']
        if k=='spp': _o_spp(pg, TR(o['rect']), SRC, o['pno'], clip=pymupdf.Rect(o['clip']) if o['clip'] else None)
        elif k=='rect': _o_dr(pg, TR(o['rect']), color=o['color'], fill=o['fill'], width=(o['width'] or 0)*s, radius=o['radius'], fill_opacity=o['fill_opacity'])
        elif k=='line': _o_dl(pg, T(pymupdf.Point(o['p1'])), T(pymupdf.Point(o['p2'])), color=o['color'], width=(o['width'] or 1)*s)
        elif k=='oval': _o_do(pg, TR(o['rect']), color=o['color'], fill=o['fill'], width=(o['width'] or 1)*s)
        elif k=='poly': _o_dp(pg, [T(pymupdf.Point(p)) for p in o['points']], color=o['color'], fill=o['fill'], width=(o['width'] or 1)*s)
        elif k=='text': _o_it(pg, T(pymupdf.Point(o['point'])), o['text'], fontname=o['fontname'], fontsize=o['fontsize']*s, color=o['color'], render_mode=o['render_mode'], border_width=o['border_width'], rotate=o['rotate'])
def finalize(dst, ukey, preview_dir=None):
    _rec_on[0]=False
    els=elements()
    ov={}
    fp=os.path.join(LAYOUT_DIR, ukey+'.json')
    if os.path.exists(fp): ov=json.load(open(fp))
    npages=max([e['p'] for e in els]+[o.get('p',0) for o in ov.get('items',{}).values()]+[ov.get('pages',0)-1])+1
    doc=pymupdf.open()
    for _ in range(npages): _setup_page(doc)
    pages=[doc[i] for i in range(npages)]
    for e in els:
        o=ov.get('items',{}).get(e['id'])
        if o and o.get('del'): continue
        if o:
            b=pymupdf.Rect(e['bbox']); s=o['w']/b.width if b.width>0 else 1
            sy=o['h']/b.height if b.height>0 else s
            T=lambda p,b=b,o=o,s=s,sy=sy: pymupdf.Point(o['x']+(p.x-b.x0)*s, o['y']+(p.y-b.y0)*sy)
            _replay(pages[o['p']], e['ops'], T, s)
        else: _replay(pages[e['p']], e['ops'])
    for i,pg in enumerate(pages): pass
    doc.save(dst, garbage=4, deflate=True)
    json.dump(dict(unit=ukey, pages=npages, elements=[dict(id=e['id'],kind=e['kind'],p=e['p'],bbox=e['bbox']) for e in els]), open(dst+'.layout.json','w'), ensure_ascii=False)
    if preview_dir:
        os.makedirs(preview_dir, exist_ok=True)
        for i,e in enumerate(els):
            d=pymupdf.open(); pg=d.new_page(width=PW, height=PH); fonts(pg); _replay(pg, e['ops'])
            r=pymupdf.Rect(e['bbox'])+(-1,-1,1,1)
            pg.get_pixmap(dpi=int(os.environ.get('PDPI','110')), clip=r, alpha=True).save(os.path.join(preview_dir, f'{i}.png'))
    return doc
