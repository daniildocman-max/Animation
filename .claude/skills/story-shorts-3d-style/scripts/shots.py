import cv2,sys,numpy as np
cap=cv2.VideoCapture(sys.argv[1]); H=[];
while True:
    ok,f=cap.read()
    if not ok:break
    hsv=cv2.cvtColor(cv2.resize(f,(90,160)),cv2.COLOR_BGR2HSV)
    # mask subtitle zone (y 62%-76%)
    hsv[int(160*.62):int(160*.76),:]=0
    h=cv2.calcHist([hsv],[0,1,2],None,[16,8,8],[0,180,0,256,0,256]);cv2.normalize(h,h);H.append(h)
n=len(H);K=12
d=np.ones(n)
for i in range(K,n): d[i]=cv2.compareHist(H[i-K],H[i],cv2.HISTCMP_CORREL)
# events: local minima of d below thr, separated by >=20 frames
ev=[];i=K
thr=float(sys.argv[2]) if len(sys.argv)>2 else 0.55
while i<n:
    if d[i]<thr:
        j=i
        while j<n and d[j]<thr: j+=1
        m=i+int(np.argmin(d[i:j])); ev.append(m-K//2); i=j+20
    else:i+=1
seg=np.diff([0]+ev+[n])/30
print(sys.argv[1].split('/')[-2],"events",len(ev),"segments",len(seg),"mean %.2fs median %.2fs min %.2f max %.2f"%(seg.mean(),np.median(seg),seg.min(),seg.max()))
print(" at(s):",[round(e/30,1) for e in ev])
