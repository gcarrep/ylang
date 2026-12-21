"""Filter diffuse noise in object space, before WebP compression."""
import numpy as np
from pathlib import Path
import json, sys, subprocess
folder=Path('tests/local')
settings=json.loads((folder/'layout.json').read_text())
w,h=settings['width'],settings['height']
rgb=np.fromfile(folder/f'pass-{int(sys.argv[1])}.rgb',np.uint8).reshape(h,w,3).astype('float32')
charts=np.fromfile(folder/'charts.bin',np.float32).reshape(-1,19)
flat=charts[:,2]>1
# Preserve the higher-frequency contact pass while smoothing low-frequency bounce.
for chart in charts[flat]:
    x,y,a,b=chart[:4].astype(int)
    data=rgb[y:y+b,x:x+a]
    smooth=data.copy()
    for k in (1,2,3,4):
        for axis in range(2):
            pad=[(0,0)]*3
            pad[axis]=(k,k)
            q=np.pad(smooth,pad,mode='symmetric')
            smooth=.5*smooth+.25*(q[:-2*k]+q[k*2:] if axis==0 else q[:,:-2*k]+q[:,k*2:])
    strength=np.clip(.9-np.abs(smooth-data).mean(axis=2,keepdims=True)/25,.25,.9)
    data+=strength*(smooth-data)
    rgb[y-2:y+b+2,x-2:x+a+2]=np.pad(data,((2,2),(2,2),(0,0)),mode='edge')
# Curved surfaces are sampled per vertex. Average nearby, similarly oriented
# samples in a sparse 3D grid, independently of the order of the mesh indices.
v=charts[~flat]
p,n=v[:,4:7],v[:,16:19]
c=rgb[settings['vertexRow']:].reshape(-1,3)[:len(v)]
accum=np.zeros_like(c)
weight=np.zeros((len(v),1))
for size in (.046,.083):
    for shift in (0,.5):
        keys=np.floor(p/size+shift).astype(int)@[1,1024,1048576]
        keys+=np.argmax(np.abs(n),axis=1)*2**30+np.sign(n[np.arange(len(v)),np.argmax(np.abs(n),axis=1)]).astype(int)*2**33
        _,idx=np.unique(keys,return_inverse=True)
        totals=np.bincount(idx)[idx,None]
        sums=np.stack([np.bincount(idx,channel)[idx] for channel in c.T],axis=1)
        factor=1 if size<.05 else .35
        accum+=sums*factor
        weight+=totals*factor
c[:]=.17*c+.83*accum/weight
# Prevent chroma ringing on packed tiny charts and retain bounce colour.
rgb[:]=rgb*.64+.36*rgb.mean(axis=2,keepdims=True)
subprocess.run(['magick','-size',f'{w}x{h}','-depth','8','rgb:-','-strip','png:tests/local/light.png'],
               input=np.clip(rgb,0,255).astype('uint8').tobytes(),check=True)
