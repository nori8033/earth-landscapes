"""Rasterize PLATEAU roof triangles for the optional shadow approximation."""
import os
os.chdir("asset/region/R000001")
import numpy as np
from PIL import Image,ImageDraw
t=np.fromfile('city.bin','<i2').reshape(-1,11)[:,:9].reshape(-1,3,3).astype(float)/8
n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
t=t[n[:,2]>0.12]
# Store average roof height in meters relative to eye, biased and quantized.
h=t[:,:,2].mean(1)
r=Image.new('L',(2048,2048))
d=ImageDraw.Draw(r)
for i in h.argsort():
 xy=t[i,:,:2]*[.25,-.25]+1024
 d.polygon([tuple(p) for p in xy],fill=max(1,min(255,round((h[i]+53)/1.2))))
open('height.bin','wb').write(r.tobytes())
print(len(t),np.count_nonzero(r))
