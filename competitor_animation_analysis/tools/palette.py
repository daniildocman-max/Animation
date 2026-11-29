import cv2,sys,numpy as np
cap=cv2.VideoCapture(sys.argv[1]);px=[];i=0
while True:
    ok,f=cap.read()
    if not ok:break
    if i%15==0:
        s=cv2.resize(f,(36,64)); s[int(64*.62):int(64*.76)]=0  # drop subtitle band
        p=s.reshape(-1,3); p=p[p.sum(1)>0]; px.append(p)
    i+=1
X=np.vstack(px).astype(np.float32)
_,lab,C=cv2.kmeans(X,10,None,(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,50,0.5),4,cv2.KMEANS_PP_CENTERS)
cnt=np.bincount(lab.flatten(),minlength=10)/len(lab)
o=np.argsort(-cnt)
print(sys.argv[1].split('/')[-2]," ".join("#%02X%02X%02X(%d%%)"%(int(C[k][2]),int(C[k][1]),int(C[k][0]),round(cnt[k]*100)) for k in o))
