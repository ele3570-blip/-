import pymupdf
F='/tmp/claude-0/s/770877730003/scratchpad/s2/'
names=['정수와 유리수','정수와 유리수의 대소 관계','정수와 유리수의 덧셈','정수와 유리수의 뺄셈','정수와 유리수의 곱셈','정수와 유리수의 나눗셈']
out=pymupdf.open(); toc=[[1,'Ⅱ. 정수와 유리수',1]]
for i,n in enumerate(names):
    d=pymupdf.open(F+f'ii{i+1}.pdf'); toc.append([2,f'Ⅱ. {i+1}. {n}',len(out)+1]); out.insert_pdf(d)
fn='/tmp/claude-0/s/770877730003/scratchpad/fonts/'
for k,p in enumerate(out):
    p.insert_text((p.rect.width/2-6, 789), f'{k+1}', fontsize=6, color=(0.4,0.4,0.4))
out.set_toc(toc); out.save('/home/user/-/중1/중1_Ⅱ_정수와_유리수_단권화.pdf', garbage=4, deflate=True)
print(len(out), [t[2] for t in toc])
