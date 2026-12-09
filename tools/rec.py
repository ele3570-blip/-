import sys, json
REC=[]; LAST=[None]
def _inject(src):
    lines=src.split('\n'); out=[]
    for l in lines:
        out.append(l)
        if "exec(open(" in l and "lib.py" in l:
            out.append("""_rr=row
def row(pno, clip, *a, **k):
    LAST[0]=(pno, clip[1])
    for m in k.get('marks',()) or ():
        if m[0]=='side': REC.append(dict(pn=pno, y=clip[1], text=m[1], color=m[2] if len(m)>2 else 'red', size=m[3] if len(m)>3 else 11))
    return _rr(pno, clip, *a, **k)
_mm=memo
def memo(lines, *a, **k):
    if LAST[0]: REC.append(dict(pn=LAST[0][0], y=LAST[0][1]+1, text='\\n'.join(t for f,t in lines), color=k.get('color','purple') if k.get('color','purple')!='chg' else 'red', size=10, memo=True))
    return _mm(lines,*a,**k)""")
    return '\n'.join(out)
for f,lo,hi in (('unit1.py',86,93),('sec2.py',94,98),('sec3.py',99,106)):
    REC.clear(); src=_inject(open(f).read())
    g={'REC':REC,'LAST':LAST,'__name__':'x'}
    try: exec(src,g)
    except Exception as e: print(f,'ERR',e)
    keep=[r for r in REC if lo<=r['pn']<=hi]
    json.dump(keep, open(f'hand_{f[:-3]}.json','w'), ensure_ascii=False)
    print(f, len(keep)); [print('  ',r['pn'],round(r['y']),r['text'][:30].replace('\n','/')) for r in keep]
