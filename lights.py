"""Estimate viewer-visible red obstacle lights. Input axes east,north,up in metres."""
import numpy as np,json,math
from pathlib import Path
folder=Path('asset/region/R000001')
data=json.load(open('asset/region/R000001/index/plateau.json'))
raw=np.vstack([np.fromfile(folder/f,dtype=dt).reshape(-1,11) for f,dt in [('city.bin','<i2'),('extra.bin','<i4')]])/8
T=raw[:,:9].reshape(-1,3,3)
# Bucket the triangles by azimuth and test against the exact geometry, including self-occlusion.
N=1440
angle=lambda p:np.arctan2(p[...,0],p[...,1])
v=angle(T)*N/(2*np.pi)
v=(v-v[:,0,None]+N/2)%N-N/2+v[:,0,None]
bins=[[] for _ in range(N)]
for i,(a,b) in enumerate(zip(np.floor(v.min(1)).astype(int),np.floor(v.max(1)).astype(int))):
 for k in range(a,b+1):bins[k%N].append(i)
bins=[np.array(b,dtype=int) for b in bins]
A=T[:,0];B=T[:,1]-A;C=T[:,2]-A;S=np.cross(-A,B);R=(C*S).sum(1)
def visible(p):
 j=bins[int(np.floor(angle(p)*N/(2*np.pi)))%N]
 h=np.cross(p,C[j]);det=(B[j]*h).sum(1)
 with np.errstate(divide='ignore',invalid='ignore'):
  u=(-A[j]*h).sum(1)/det;v=(S[j]*p).sum(1)/det;t=R[j]/det
  return not ((u>=0)&(v>=0)&(u+v<=1)&(t>0)&(t<1-.25/np.linalg.norm(p))).any()
coords=np.array([d[3:6] for d in data]);result=[];ids=set();archive=[]
for block in np.split(raw,np.where(np.any(np.diff(raw[:,9:],axis=0),axis=1))[0]+1):
 base,top=block[0,9:];height=top-base
 if height<59.85:continue
 tri=block[:,:9].reshape(-1,3,3);P=np.unique(tri.reshape(-1,3),axis=0)
 xy=(P[:,:2].max(0)+P[:,:2].min(0))/2
 j=np.argmin(np.linalg.norm(coords-[*xy,height],axis=1))
 code,gid,name,x,y,h,_=data[j]
 if h<60 or code=='13101-bldg-7695':continue
 assert gid not in ids and math.hypot(x-xy[0],y-xy[1])<3,(code,xy)
 ids.add(gid)
 radial=xy/np.linalg.norm(xy);side=np.array([radial[1],-radial[0]])
 lamps=[];all_lamps=[]
 def put(q,kind):
  show=bool(visible(q));point=[*np.round(q,2).tolist(),kind]
  all_lamps.append(point+[show])
  if show:lamps.append(point)
 # Find the outer roof profile below narrow plant enclosures.
 roof=P[P[:,2]>=top-min(11,height*.08)]
 along=roof[:,:2]@side
 width=np.ptp(along)
 peaks=P[P[:,2]>=top-.25]
 peak=peaks[np.argmin(peaks[:,:2]@radial)].copy();peak[2]+=.85
 if width<=45 or h>=150 or np.ptp(peaks[:,:2]@side)<width*.6:put(peak,'red' if h>=150 else 'low')
 if width>45:
  for a in np.linspace(along.min(),along.max(),math.ceil(width/90)+1):
   q=roof[np.argmin(abs(along-a)+.25*(top-roof[:,2]))].copy();q[2]+=.75
   if all(np.linalg.norm(q-t[:3])>12 for t in all_lamps):put(q,'low')
 if h>=150:
  # Upper intermediate tiers down through the first level under 150 m.
  gap=height/math.ceil(height/52.5);level=top
  while level-base>=150:
   level-=gap
   E=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]])
   E=E[(E[:,:,2].min(1)<=level)&(E[:,:,2].max(1)>level)]
   if not len(E):continue
   e=E[:,1]-E[:,0];Q=E[:,0]+e*((level-E[:,0,2])/e[:,2])[:,None]
   a=Q[:,:2]@side
   for m in ([a.min(),a.max()] if np.ptp(a)>45 else [a.mean()]):
    q=Q[np.argmin(abs(a-m)+.18*(Q[:,:2]@radial))].copy()
    q[:2]-=radial*.85;put(q,'low')
 archive.append([code,gid,h,all_lamps])
 result.append([code,h,lamps])
print(len(ids),sum(bool(k[2]) for k in result),sum(len(k[2]) for k in result))
print([k for k in result if k[0]=='13101-bldg-3475'])
json.dump(result,open(Path('asset/landscape/JP/13101/L000001/lights.json'),'w'),separators=(',',':'))

json.dump(archive,open(folder/'placements.json','w'),separators=(',',':'))
