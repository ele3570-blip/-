import pymupdf, re, sys
def mats(path, pno):
    p=pymupdf.open(path)[pno-1]
    labs=[(r.y0) for r in []]
    labs=[]
    for i in range(1,7):
        rs=p.search_for(f'[자료{i}]')
        if rs: labs.append(rs[0])
    # content bottom: max y of text/drawings/images above footer
    H=p.rect.height
    ys=[b[3] for b in p.get_text('blocks') if b[3]<H-60 and 'G스쿨' not in b[4] and 'mina-home' not in b[4]]
    ys+= [pymupdf.Rect(i['bbox']).y1 for i in p.get_image_info() if pymupdf.Rect(i['bbox']).y1<H-50]
    ys+= [d['rect'].y1 for d in p.get_drawings() if d['rect'].y1<H-60 and d['rect'].height<H/2]
    bottom=max(ys)
    out=[]
    for k,r in enumerate(labs):
        y1=(labs[k+1].y0-3) if k+1<len(labs) else bottom+3
        # x extent
        xs=[pymupdf.Rect(i['bbox']) for i in p.get_image_info()]+[pymupdf.Rect(b[:4]) for b in p.get_text('blocks')]+[d['rect'] for d in p.get_drawings()]
        xs=[x for x in xs if x.y0>=r.y0-2 and x.y1<=y1+2 and x.width<p.rect.width-20]
        x1=max([x.x1 for x in xs]+[r.x1])
        out.append((round(r.x0-3),round(r.y0-3),round(min(x1+4,p.rect.width-20)),round(y1)))
    return out
if __name__=='__main__':
    for a in sys.argv[2:]: print(a, mats(sys.argv[1], int(a)))
