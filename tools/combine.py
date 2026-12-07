import pymupdf, os
F=os.path.expanduser('~/.fonts/')
names=['Ⅰ. 소인수분해','Ⅱ. 정수와 유리수','Ⅲ. 문자와 식','Ⅳ. 좌표평면과 그래프','Ⅴ. 기본 도형과 작도','Ⅵ. 평면도형의 성질','Ⅶ. 입체도형의 성질','Ⅷ. 자료의 정리와 해석']
files=['/home/user/-/중1/중1_Ⅰ_소인수분해_단권화.pdf']+[f'u{u}.pdf' for u in range(2,9)]
kims={1:'1번',2:'2·3번',3:'4번',4:'5번',5:'6번',6:'—',7:'—',8:'7·8번'}
out=pymupdf.open(); toc=[]; rows=[]
out.new_page(width=612,height=792)
start=2
for i,(n,f) in enumerate(zip(names,files)):
    d=pymupdf.open(f); toc.append([1,n,start]); seen=set()
    for k,p in enumerate(d):
        for b in p.get_text('dict')['blocks']:
            if b['type'] or k in seen or not b['lines']: continue
            l=b['lines'][0]
            if l['bbox'][1]<50 and l['bbox'][0]<60 and l['spans'][0]['size']>20:
                seen.add(k); toc.append([2,' '.join(s['text'] for ll in b['lines'] for s in ll['spans']).strip(),start+k])
    rows.append((n,start,kims[i+1])); out.insert_pdf(d); start+=len(d)
c=out[0]
for nm,ff in (('pen','Nanum_Pen_Script.ttf'),('nr','Noto_Sans_KR_wght_400.ttf'),('nb','Noto_Sans_KR_wght_700.ttf')): c.insert_font(fontname=nm,fontfile=F+ff)
c.insert_text((60,120),'중1 지도서 단권화',fontname='pen',fontsize=54,color=(0.1,0.48,1))
c.insert_text((62,150),'22개정 미래엔 중학교 수학1 지도서 · 초록샘 단권화 구성',fontname='nr',fontsize=11,color=(0.3,0.3,0.3))
y=210
for n,s,k in rows:
    c.insert_text((70,y),n,fontname='nb',fontsize=14,color=(0,0,0))
    c.insert_text((330,y),f'p.{s}',fontname='nr',fontsize=12,color=(0.3,0.3,0.3))
    c.insert_text((400,y),f'김민아 {k}',fontname='nr',fontsize=10,color=(0.8,0.15,0.15)); y+=34
c.insert_text((70,y+30),'※ 녹색 "발문 초안"은 김민아 조건에 맞춰 작성한 초안입니다. 수업실연 AtoZ 내용은 자료를 받으면 추가합니다.',fontname='nr',fontsize=8,color=(0.4,0.4,0.4))
for i in range(1,len(out)):
    p=out[i]; p.insert_font(fontname='nr',fontfile=F+'Noto_Sans_KR_wght_400.ttf')
    p.insert_text((p.rect.width/2-6,789),str(i+1),fontname='nr',fontsize=6,color=(0.4,0.4,0.4))
out.set_toc(toc)
dst='/home/user/-/중1/중1_전체_단권화_22개정.pdf'
out.save(dst,garbage=3,deflate=True)
print(len(out), round(os.path.getsize(dst)/1e6,1),'MB'); [print(t) for t in toc]
