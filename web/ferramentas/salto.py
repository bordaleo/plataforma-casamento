import sys;sys.argv=['x']
exec(open('.local/recorte/recorta.py').read())
im=Image.open('web/fotos/originais/salto.jpg').convert('RGB');W,H=im.size
base=Image.open('web/fotos/recortes/salto.png');ox,oy=0,int(.15*H)
M=np.zeros((H,W),np.float32);a=np.asarray(base.split()[3],np.float32)/255;M[oy:oy+a.shape[0],:a.shape[1]]=a
for box in [(0,.38,.22,.60),(0,.30,.36,.62)]:
    b=(int(box[0]*W),int(box[1]*H),int(box[2]*W),int(box[3]*H));m=np.asarray(mask(im.crop(b)),np.float32)/255
    h,w=m.shape; lim=int(.165*W)-b[0]; m=m.copy(); m[:,lim:]=0
    M[b[1]:b[3],b[0]:b[2]]=np.maximum(M[b[1]:b[3],b[0]:b[2]],m)
rgb=np.asarray(im,np.float32)
# folha atras da cabeca dele: verde acima do cabelo
y0,y1,x0,x1=int(.235*H),int(.275*H),int(.58*W),int(.72*W)
r=rgb[y0:y1,x0:x1];verde=(r[...,1]>r[...,0]*1.06)&(r[...,1]>r[...,2]*1.15)
z=np.asarray(Image.fromarray((verde*255).astype('uint8')).filter(ImageFilter.MaxFilter(15)),np.float32)/255
s1=M[y0:y1,x0:x1];M[y0:y1,x0:x1]=s1*(1-z)
M=np.clip((M-.08)/.84,0,1)
out=np.dstack([rgb,M*255]).astype('uint8');o=Image.fromarray(out,'RGBA');bb=Image.fromarray((M>.1).astype('uint8')*255).getbbox();o=o.crop(bb);o.save('web/fotos/recortes/salto.png');print(o.size,bb)
p=Image.new('RGB',o.size,(200,180,212));p.paste(o,mask=o.split()[3]);p.thumbnail((1400,1100));p.save('.local/rascunho/r-salto.jpg',quality=90)
