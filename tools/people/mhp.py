import gzip, struct, json, numpy as np
def load(p):
    b=gzip.decompress(open(p,'rb').read()); assert b[:4]==b'MHP1'
    n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); base=8+n
    base=(base+3)&~3
    T={'Uint8Array':np.uint8,'Int8Array':np.int8,'Uint16Array':np.uint16,'Int16Array':np.int16,'Uint32Array':np.uint32,'Int32Array':np.int32,'Float32Array':np.float32}
    out={}
    for a in h['arrays']:
        t=T[a['type']]; out[a['name']]=np.frombuffer(b,t,a['length'],base+a['offset']).copy()
    return h['meta'],out
