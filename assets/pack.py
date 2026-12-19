"""Repack team visual triangles as indexed geometry. Run with source assets/robot folder as argument."""
import numpy as np, sys, pathlib, json
out = pathlib.Path(__file__).parent
meta=[]
with (out/'iisy.bin').open('wb') as f:
 for p in sorted(pathlib.Path(sys.argv[1]).glob('*.bin')):
  pts=np.fromfile(p,dtype='<f4').reshape(2,-1,3)
  data,idx=np.unique(np.concatenate([pts[0]*10000,pts[1]*10000],axis=1).round().astype('<i2'),axis=0,return_inverse=True)
  meta.append([p.stem,len(data),idx.size])
  f.write(data.tobytes());f.write(idx.astype('<u4').tobytes())
(out/'mesh.json').write_text(json.dumps(meta))
