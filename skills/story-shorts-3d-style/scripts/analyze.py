import cv2, numpy as np, sys, csv, json
path, out = sys.argv[1], sys.argv[2]
cap = cv2.VideoCapture(path)
prev_g = None; prev_h = None; rows=[]
i=0
while True:
    ok, f = cap.read()
    if not ok: break
    small = cv2.resize(f,(180,320))
    g = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    h = cv2.calcHist([hsv],[0,1],None,[30,16],[0,180,0,256]); cv2.normalize(h,h)
    b,gch,r = [small[:,:,k].astype(np.float32).mean() for k in range(3)]
    row = dict(frame=i, t=round(i/30,3), luma=round(g.mean(),2), contrast=round(g.std(),2),
               sat=round(hsv[:,:,1].mean(),2), R=round(r,1), G=round(gch,1), B=round(b,1),
               warm=round(r-b,1), dark_pct=round((g<40).mean()*100,1), bright_pct=round((g>220).mean()*100,1))
    if prev_g is not None:
        row['diff']=round(cv2.absdiff(g,prev_g).mean(),2)
        row['histcorr']=round(cv2.compareHist(prev_h,h,cv2.HISTCMP_CORREL),3)
        fl = cv2.calcOpticalFlowFarneback(prev_g,g,None,0.5,3,15,3,5,1.2,0)
        mag = np.linalg.norm(fl,axis=2)
        # global (camera) motion = median; local = residual
        mdx, mdy = np.median(fl[...,0]), np.median(fl[...,1])
        res = np.linalg.norm(fl-np.array([mdx,mdy]),axis=2)
        # zoom estimate: divergence around center
        ys,xs = np.mgrid[0:320,0:180]; cx,cy=90,160
        rx,ry = xs-cx, ys-cy; rn=np.sqrt(rx**2+ry**2)+1e-6
        radial = ((fl[...,0]-mdx)*rx+(fl[...,1]-mdy)*ry)/rn
        row.update(cam_dx=round(float(mdx)*4,2), cam_dy=round(float(mdy)*4,2), flow_mean=round(float(mag.mean())*4,2),
                   local_motion=round(float(res.mean())*4,2), local_p95=round(float(np.percentile(res,95))*4,2), zoom=round(float(radial.mean())*4,3))
    else:
        row.update(diff=0,histcorr=1,cam_dx=0,cam_dy=0,flow_mean=0,local_motion=0,local_p95=0,zoom=0)
    rows.append(row); prev_g=g; prev_h=h; i+=1
with open(out,'w',newline='') as fh:
    w=csv.DictWriter(fh,fieldnames=list(rows[-1].keys())); w.writeheader(); [w.writerow({k:r.get(k,'') for k in rows[-1].keys()}) for r in rows]
print(path, i)
