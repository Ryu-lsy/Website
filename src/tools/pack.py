import json,sys,numpy as np,base64,io,os
from PIL import Image,ImageFilter
J='work/raw/';O='./room/';os.makedirs(O,exist_ok=True);out={}
only=sys.argv[1:] or ['d','m']
for k in only:
    info=json.load(open(J+f'info-{k}.json'));F=info['full'];S=F['scale'];ids=list(info['crops']);sizes={i:Image.open(J+f'{k}01-{i}.png').size for i in ids}
    x=y=row=0;W=max(1200,max(s[0] for s in sizes.values())+2);pos={}
    for i in sorted(ids,key=lambda i:-sizes[i][1]):
        w,h=sizes[i]
        if x+w+2>W: x=0;y+=row+2;row=0
        pos[i]=(x,y);x+=w+2;row=max(row,h)
    H=y+row
    for n in '01':
        for l in '10':
            if not os.path.exists(J+f'{k}{n}{l}-guard-mask.png'): continue
            A=Image.open(J+f'{k}{n}{l}-plate.png').convert('RGB');name=f"{k}-{'night' if n=='1' else 'day'}-{'on' if l=='1' else 'off'}";at=Image.new('RGBA',(W,H))
            a=np.asarray(A).astype(float)
            for i in ids:
                cx,cy,cw,ch=info['crops'][i];px=round((cx-F['x'])*S);py=round((cy-F['y'])*S);w,h=sizes[i]
                B=np.asarray(Image.open(J+f'{k}{n}{l}-{i}.png').convert('RGB')).astype(float);M=np.asarray(Image.open(J+f'{k}{n}{l}-{i}-mask.png').convert('L')).astype(float)/255;P=a[py:py+h,px:px+w]
                lum=lambda q:q@np.array([.3,.59,.11]);sh=np.clip(1-lum(B)/np.maximum(lum(P),6),0,1);sh[sh<.035]=0
                if i.startswith(('fan','guard','valve','gear','ball')): sh[:]=0
                # Shadow next to an edge, carried under it
                free=(M<.01).astype(float);bl=lambda q:np.asarray(Image.fromarray((q*255).astype('uint8')).filter(ImageFilter.GaussianBlur(2))).astype(float)/255
                sh=np.where(M<.01,sh,np.clip(bl(sh*free)/np.maximum(bl(free),.02),0,1)*(bl(free)>.02));al=M+(1-M)*sh
                C=np.where(al[...,None]>.004,(B-(1-al[...,None])*P)/np.maximum(al[...,None],.004),0);C=np.clip(C,0,255)
                back=C*al[...,None]+P*(1-al[...,None]);err=np.abs(back-B).mean()
                if n=='0' and l=='1': print(k,i,'rebuild error',round(err,2),'of 255')
                at.paste(Image.fromarray(np.dstack([C,al*255]).round().astype('uint8'),'RGBA'),pos[i])
            at.save(O+name+'-parts.webp',quality=84,method=6);A.save(O+name+'.webp',quality=68,method=6)
            if k=='d': A.resize((2160,round(2160*A.height/A.width)),Image.LANCZOS).save(O+name+'-s.webp',quality=66,method=6)
            else: A.resize((1300,round(1300*A.height/A.width)),Image.LANCZOS).save(O+name+'-s.webp',quality=66,method=6)
            if n=='0' and l=='1':
                b=io.BytesIO();A.resize((28,round(28*A.height/A.width)),Image.LANCZOS).save(b,'webp',quality=40);out[k+'blur']=base64.b64encode(b.getvalue()).decode()
    q={i:info[i] for i in('w','h','items','extras','quads')};q['full']=[F['x'],F['y'],F['w'],F['h']];q['sheet']=[round(W/S,3),round(H/S,3)]
    q['parts']={i:{'at':info['crops'][i],'from':[round(pos[i][0]/S,3),round(pos[i][1]/S,3)],**{z:info['movers'][i][z] for z in('pin','step') if info['movers'][i].get(z)}} for i in ids};out[k]=q
old={};p=J+'layout.json'
if os.path.exists(p): old=json.load(open(p))
old.update(out);json.dump(old,open(p,'w'),separators=(',',':'))
