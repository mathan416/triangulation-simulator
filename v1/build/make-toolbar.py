"""Make res/Toolbar.bmp for the final source from the March build's toolbar.

The six images the final toolbar shares with the March build (New, Open, Save, Print, About,
Triangulate) are copied pixel for pixel, in the final order; the Spanning Ratio image, which
was never recovered, is drawn in the same style: the path along edges (black) as a detour
between two points, and the straight line between them (red). 16 colours, like the original.

  python3 make-toolbar.py ../Triang-March1998.exe res/Toolbar.bmp preview.png   (needs pefile, Pillow)
"""
import struct, io, pefile, sys
from PIL import Image
march_exe, out, preview = sys.argv[1:4]
pe=pefile.PE(march_exe)
for t in pe.DIRECTORY_ENTRY_RESOURCE.entries:
    if t.id==2:
        for e in t.directory.entries:
            if e.id==128: d=e.directory.entries[0].data.struct; dib=pe.get_data(d.OffsetToData,d.Size)
hsz,=struct.unpack_from('<I',dib,0); pal=dib[hsz:hsz+64]
march=Image.open(io.BytesIO(b'BM'+struct.pack('<IHHI',14+len(dib),0,0,14+hsz+64)+dib))
cols=[tuple(pal[i*4+2-k] for k in range(3)) for i in range(16)]
I={c:i for i,c in enumerate(cols)}
BLACK,RED,GREY=I[(0,0,0)],I[(255,0,0)],I[(192,192,192)]
src=[[march.getpixel((x,y)) for y in range(15) for x in range(16*k,16*k+16)] for k in range(9)]
tiles=[src[k] for k in (0,1,2,6,7,8)]          # New, Open, Save, Print, About, Triangulate
sr=[[GREY]*16 for _ in range(15)]
def line(x0,y0,x1,y1,c):
    n=max(abs(x1-x0),abs(y1-y0))
    for i in range(n+1): sr[round(y0+(y1-y0)*i/n)][round(x0+(x1-x0)*i/n)]=c
def tick(x,y):
    for d in (-2,-1,1,2):
        if 0<=x+d<16: sr[y][x+d]=BLACK
        if 0<=y+d<15: sr[y+d][x]=BLACK
A,B,C=(2,11),(13,11),(7,3)
line(*A,*C,BLACK); line(*C,*B,BLACK)                 # the path along edges: a detour
line(A[0]+1,A[1],B[0]-1,B[1],RED); line(A[0]+1,A[1]-1,B[0]-1,B[1]-1,RED)   # the straight line
tick(*A); tick(*B)
tiles.append([v for row in sr for v in row])
W=16*len(tiles); H=15; rows=[]
for y in range(H-1,-1,-1):
    px=[tiles[x//16][y*16+x%16] for x in range(W)]
    b=bytes((px[i]<<4)|px[i+1] for i in range(0,W,2)); rows.append(b+b'\0'*((-len(b))%4))
bits=b''.join(rows); off=14+40+64
open(out,'wb').write(b'BM'+struct.pack('<IHHI',off+len(bits),0,0,off)+struct.pack('<IiiHHIIiiII',40,W,H,1,4,0,len(bits),0,0,16,0)+pal+bits)
s=8; o=march.convert('RGB'); n=Image.open(out).convert('RGB')
sheet=Image.new('RGB',(o.width*s,(15*2)*s+30),'white'); sheet.paste(o.resize((o.width*s,15*s),Image.NEAREST),(0,0)); sheet.paste(n.resize((n.width*s,15*s),Image.NEAREST),(0,15*s+30)); sheet.save(preview)
