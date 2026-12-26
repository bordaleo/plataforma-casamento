import sys,numpy as np,onnxruntime as ort
from PIL import Image,ImageFilter
o=ort.SessionOptions();o.intra_op_num_threads=2;o.enable_cpu_mem_arena=False
s=ort.InferenceSession('.local/recorte/isnet.onnx',o,providers=['CPUExecutionProvider'])
def mask(im):
    x=np.asarray(im.resize((1024,1024),Image.LANCZOS),np.float32)/255-.5
    m=s.run(None,{s.get_inputs()[0].name:x.transpose(2,0,1)[None]})[0][0,0]
    m=(m-m.min())/(m.max()-m.min()); return Image.fromarray((m*255).astype('uint8')).resize(im.size,Image.LANCZOS)
for a in sys.argv[1:]:
    n,*c=a.split(':'); im=Image.open(f'web/fotos/originais/{n}.jpg').convert('RGB')
    if c: w,h=im.size; f=list(map(float,c[0].split(','))); im=im.crop((int(f[0]*w),int(f[1]*h),int(f[2]*w),int(f[3]*h)))
    m=mask(im); r=im.convert('RGBA'); r.putalpha(m); r.save(f'web/fotos/recortes/{n}.png')
    p=Image.new('RGB',im.size,(226,58,60)); p.paste(im,mask=m); p.thumbnail((900,1000)); p.save(f'.local/rascunho/r-{n}.jpg',quality=88); print(n,im.size)
