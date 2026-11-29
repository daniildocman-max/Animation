import csv,sys,statistics as st
p=sys.argv[1]
R=[{k:(float(v) if v not in('',None) else 0) for k,v in r.items()} for r in csv.DictReader(open(p))]
n=len(R)
# hard cuts: histcorr low & diff high, single frame spike
cuts=[]; diss=[]
for i in range(1,n):
    r=R[i]
    if r['histcorr']<0.6 and r['diff']>18: cuts.append(i)
# dissolve detection: windows where histcorr moderately reduced several frames in row and flow incoherent
print("frames",n)
print("HARD CUTS (frame,t,diff,hc):",[(c,round(c/30,2),R[c]['diff'],R[c]['histcorr']) for c in cuts])
# duplicates
dup=[i for i in range(1,n) if R[i]['diff']<0.15]
print("near-duplicate frames:",len(dup), "(%.1f%%)"%(100*len(dup)/n))
# runs of duplicates
runs=[];s=None
for i in range(1,n):
    d=R[i]['diff']<0.15
    if d and s is None:s=i
    if not d and s is not None: runs.append((s,i-1)); s=None
print("dup runs >=3:",[(a,b,round(a/30,2)) for a,b in runs if b-a>=2][:40])
# global stats
for k in ['luma','contrast','sat','warm','dark_pct','bright_pct','flow_mean','local_motion','cam_dx','cam_dy','zoom']:
    v=[r[k] for r in R]; print(k,"mean %.2f med %.2f min %.2f max %.2f"%(st.mean(v),st.median(v),min(v),max(v)))
# per-second table
print("sec | luma | sat | warm | diffavg | cam_dx | cam_dy | zoom | local | hcmin")
for s in range(0,n//30+1):
    W=R[s*30:(s+1)*30]
    if not W: break
    a=lambda k: st.mean([w[k] for w in W])
    print("%3d | %5.1f | %5.1f | %5.1f | %5.2f | %6.2f | %6.2f | %6.3f | %5.2f | %.2f"%(s,a('luma'),a('sat'),a('warm'),a('diff'),a('cam_dx'),a('cam_dy'),a('zoom'),a('local_motion'),min(w['histcorr'] for w in W)))
