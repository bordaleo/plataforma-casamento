import numpy as np
from PIL import Image,ImageDraw,ImageFilter
im=Image.open('web/fotos/originais/salto.jpg').convert('RGB');W,H=im.size
old=Image.open('web/fotos/recortes/salto.png');bb=(40,780)
M=np.zeros((H,W),np.float32);a=np.asarray(old.split()[3],np.float32)/255;M[bb[1]:bb[1]+a.shape[0],bb[0]:bb[0]+a.shape[1]]=a
Y=1450
P=[(150,185),(180,145),(230,140),(275,156),(300,200),(322,245),(350,256),(385,300),(430,308),(443,350),(430,400),(395,447),(362,470),(362,510),(332,575),(300,607),(262,602),(232,650),(257,700),(242,757),(185,757),(174,702),(125,682),(118,640),(66,652),(14,650),(6,612),(30,580),(72,562),(60,522),(18,512),(8,462),(45,440),(38,392),(60,368),(24,345),(42,272),(90,240),(140,232)]
p=Image.new('L',(W,H),0);ImageDraw.Draw(p).polygon([(x,y+Y) for x,y in P],fill=255)
p=np.asarray(p.filter(ImageFilter.GaussianBlur(5)),np.float32)/255
y,x=np.mgrid[0:H,0:W]
lixo=((x<392)&(y>Y+245)&(y<Y+800))|((x<272)&(y>Y-30))
M=np.where(lixo,0,M);corpo=M.copy();M=np.maximum(M,p)
rgb=np.asarray(im,np.float32).copy()
# halo verde so na borda do corpo
m8=Image.fromarray((corpo*255).astype('uint8'));dentro=np.asarray(m8.filter(ImageFilter.MinFilter(21)).filter(ImageFilter.GaussianBlur(4)),np.float32)/255
cab=(y<1200);faixa=np.clip((1-dentro)+cab*.8,0,1)*(p<.05)
g=np.minimum(rgb[...,1],np.maximum(rgb[...,0],rgb[...,2]*.97)); g2=np.minimum(g,(rgb[...,0]+rgb[...,2])/2+4)
rgb[...,1]=rgb[...,1]*(1-faixa)+g2*faixa
b=np.minimum(rgb[...,2],rgb[...,0]*1.04+4);rgb[...,2]=rgb[...,2]*(1-faixa*.7)+b*faixa*.7
o=Image.fromarray(np.dstack([rgb,M*255]).clip(0,255).astype('uint8'),'RGBA');b=Image.fromarray((M>.06).astype('uint8')*255).getbbox();o=o.crop(b);o.save('web/fotos/recortes/salto.png');print(o.size)
for w in (720,1100,1700): o.resize((w,round(o.height*w/o.width)),Image.LANCZOS).save(f'web/public/fotos/salto-recorte-{w}.webp',quality=82,method=6)
c=Image.open('web/fotos/recortes/capa.png');c=c.crop(c.split()[3].point(lambda v:255*(v>12)).getbbox());print(c.size)
for w in (720,1100,1700): c.resize((w,round(c.height*w/c.width)),Image.LANCZOS).save(f'web/public/fotos/capa-recorte-{w}.webp',quality=82,method=6)
q=Image.new('RGB',o.size,(217,199,222));q.paste(o,mask=o.split()[3]);q.thumbnail((1000,1000));q.save('.local/rascunho/r-salto.jpg',quality=90)
