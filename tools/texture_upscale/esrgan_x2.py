# Real-ESRGAN x2plus (RRDBNet) без зависимостей basicsr — апскейл текстуры вдвое: python esrgan_x2.py weights.pth in.png out.png (альфа — Lanczos)
import sys, torch, torch.nn as nn, torch.nn.functional as F, numpy as np
from PIL import Image
class RDB(nn.Module):
    def __init__(s, nf=64, gc=32):
        super().__init__(); s.conv1=nn.Conv2d(nf,gc,3,1,1); s.conv2=nn.Conv2d(nf+gc,gc,3,1,1); s.conv3=nn.Conv2d(nf+2*gc,gc,3,1,1); s.conv4=nn.Conv2d(nf+3*gc,gc,3,1,1); s.conv5=nn.Conv2d(nf+4*gc,nf,3,1,1); s.l=nn.LeakyReLU(0.2,True)
    def forward(s,x):
        x1=s.l(s.conv1(x)); x2=s.l(s.conv2(torch.cat((x,x1),1))); x3=s.l(s.conv3(torch.cat((x,x1,x2),1))); x4=s.l(s.conv4(torch.cat((x,x1,x2,x3),1))); x5=s.conv5(torch.cat((x,x1,x2,x3,x4),1)); return x5*0.2+x
class RRDB(nn.Module):
    def __init__(s,nf,gc): super().__init__(); s.rdb1=RDB(nf,gc); s.rdb2=RDB(nf,gc); s.rdb3=RDB(nf,gc)
    def forward(s,x): return s.rdb3(s.rdb2(s.rdb1(x)))*0.2+x
class Net(nn.Module):
    def __init__(s, scale=2, nf=64, nb=23, gc=32):
        super().__init__(); s.scale=scale; inc=3*(4 if scale==2 else 1)
        s.conv_first=nn.Conv2d(inc,nf,3,1,1); s.body=nn.Sequential(*[RRDB(nf,gc) for _ in range(nb)]); s.conv_body=nn.Conv2d(nf,nf,3,1,1)
        s.conv_up1=nn.Conv2d(nf,nf,3,1,1); s.conv_up2=nn.Conv2d(nf,nf,3,1,1); s.conv_hr=nn.Conv2d(nf,nf,3,1,1); s.conv_last=nn.Conv2d(nf,3,3,1,1); s.l=nn.LeakyReLU(0.2,True)
    def forward(s,x):
        if s.scale==2: x=F.pixel_unshuffle(x,2)
        f=s.conv_first(x); f=f+s.conv_body(s.body(f))
        f=s.l(s.conv_up1(F.interpolate(f,scale_factor=2,mode='nearest'))); f=s.l(s.conv_up2(F.interpolate(f,scale_factor=2,mode='nearest')))
        return s.conv_last(s.l(s.conv_hr(f)))
torch.set_num_threads(4)
net=Net(2); sd=torch.load(sys.argv[1],map_location='cpu'); sd=sd.get('params_ema',sd.get('params',sd)); net.load_state_dict(sd,strict=True); net.eval()
im=Image.open(sys.argv[2]); alpha=im.getchannel('A') if 'A' in im.mode else None; rgb=np.asarray(im.convert('RGB')).astype(np.float32)/255
x=torch.from_numpy(rgb).permute(2,0,1)[None]; H,W=rgb.shape[:2]; T=256; P=16; out=torch.zeros(1,3,H*2,W*2)
with torch.no_grad():
  for y in range(0,H,T):
    for xx in range(0,W,T):
      y0=max(0,y-P); x0=max(0,xx-P); y1=min(H,y+T+P); x1=min(W,xx+T+P)
      # заворот по краям не нужен: атлас; паддинг отражением внутри тайла
      o=net(x[:,:,y0:y1,x0:x1]).clamp(0,1)
      oy=(y-y0)*2; ox=(xx-x0)*2; th=min(T,H-y)*2; tw=min(T,W-xx)*2
      out[:,:,y*2:y*2+th,xx*2:xx*2+tw]=o[:,:,oy:oy+th,ox:ox+tw]
res=Image.fromarray((out[0].permute(1,2,0).numpy()*255+0.5).astype(np.uint8))
if alpha is not None: res.putalpha(alpha.resize(res.size, Image.LANCZOS)); 
res.save(sys.argv[3])
