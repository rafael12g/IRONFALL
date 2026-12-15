"""Offline authoring tool for tileable PBR maps. Requires numpy, scipy and Pillow."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image, ImageDraw

out=Path('assets')
out.mkdir(exist_ok=True)
rng=np.random.default_rng(413)
n=1024
y,x=np.indices((n,n),dtype=np.float32)/n
clip=lambda a:np.clip(a,0,1)

def noise(h,w=None,X=x,Y=y):
    w=w or h
    return map_coordinates(rng.normal(size=(h,w)).astype('f'),[Y*h,X*w],order=3,mode='grid-wrap')

def fb(start=4,end=n,decay=.72,X=x,Y=y):
    a=0
    while end>=start:
        a=noise(end,X=X,Y=Y)+decay*a
        end//=2
    return a

def mix(base,color,amount):
    return base*(1-amount[...,None])+np.array(color)*amount[...,None]

def jpg(name,a):
    Image.fromarray(np.uint8(np.clip(a,0,255))).save(out/(name+'.jpg'),quality=92,subsampling=0,optimize=True)

def pbr(name,rgb,height,rough,metal,strength):
    h=height*strength
    dx=np.roll(h,1,1)-np.roll(h,-1,1)
    dy=np.roll(h,-1,0)-np.roll(h,1,0)
    v=np.stack([dx,dy,np.ones_like(h)],axis=-1)
    ao=clip(1+(h-gaussian_filter(h,4,mode='wrap'))*.24)
    jpg(name,rgb*ao[...,None]**.45)
    jpg(name+'-n',127.5+127.5*v/np.linalg.norm(v,axis=-1,keepdims=True))
    jpg(name+'-orm',255*np.stack([ao,clip(rough),clip(metal+0*x)],axis=-1))

# Distorted stone courses, chiselled edges and lichen.
fine=fb(64)
crust=fb(16)
cloud=fb()
X=x+.0035*cloud+.001*crust
Y=y+.002*fb()+.0015*fine
row=np.floor(Y*9).astype('i')%9
u=(X*4+rng.random(9)[row])
v=(Y*9)
vari=rng.normal(size=(9,4))[row,np.floor(u).astype('i')%4]
edge=np.minimum((.5-abs(u%1-.5))*.25,(.5-abs(v%1-.5))/9)
shape=clip((edge-.001+fine*.0007)/.009)
moss=clip((fb()+.55*crust-2)*.7)
val=103+vari*13+cloud*9+crust*6+fine*6
stone=np.stack([val*1.04+vari*4,val*1.015,val*.94],-1)
stone=mix(stone,[64,68,42],moss*.65)
pbr('wall',mix(stone,[66,61,51],(1-shape)*.6),shape+.08*cloud+.065*crust+.05*fine,.85+crust*.06,0,2.4)

# Mud, gravel, straw and compressed wagon ruts.
stones=Image.new('L',(n,n))
draw=ImageDraw.Draw(stones)
for _ in range(5100):
    a,b=rng.integers(0,n,2)
    r=1+rng.exponential(2.1)
    f=int(rng.integers(40,255))
    if r<1.28:draw.line([a,b,a+rng.integers(-20,21),b+rng.integers(-20,21)],f,1)
    else:draw.ellipse((a-r,b-r*.7,a+r,b+r*.7),f)
grit=gaussian_filter(np.array(stones,dtype='f')/255,.85)
ruts=np.exp(-(np.sin((x+.005*cloud)*np.pi*3)*6)**2)
wet=clip((-cloud+.75*ruts-.45)*.87)
val=89+11*cloud+8*fine+6*crust+grit*90-wet*14
pbr('mud',np.stack([val*1.08,val*.94,val*.78],-1),(.34*cloud+.15*crust+.075*fine-ruts*.45)*(1-wet*.8)+grit*.64,.91-.68*wet+grit*.45+.05*fine,0,2)

grain=fb(64,512,.8,x+.007*cloud,y*.125)
rings=np.sin(2*np.pi*(x*85+cloud*.95+grain*.19))
split=clip(-noise(7,380)-1)
val=91+grain*12+rings*7+cloud*15+fine*5-split*38
pbr('oak',np.stack([val*1.14,val*.82,val*.58],-1),.18*grain+.07*rings+.07*fine-split,.83+grain*.05,0,1)

scr=Image.new('L',(n,n))
draw=ImageDraw.Draw(scr)
for _ in range(1850):
    a,b=rng.integers(0,n,2)
    length=rng.exponential(22)
    angle=rng.normal()*1.7
    draw.line([a,b,a+np.sin(angle)*length,b+np.cos(angle)*length],int(rng.integers(30,230)),1)
scar=gaussian_filter(np.array(scr,dtype='f')/255,.4)
rust=clip((cloud+crust*.55+fine*.35-2)*1.3)
brush=noise(n,12)
val=168+10*cloud+10*fine+6*brush+scar*95
pbr('plate',mix(np.stack([val*.94,val*.967,val],-1),[98,53,28],rust*.84),.07*cloud+.035*fine+.013*brush-.44*scar-.18*rust,.38+.065*cloud+.044*fine+.28*rust-.21*scar,1-.75*rust,.97)

weave=np.sin(x*256*np.pi)*np.cos(y*256*np.pi)
val=182+weave*23+14*cloud+fine*9
pbr('linen',np.stack([val,val,val],-1),weave*.2+.18*fine,.93+.03*cloud,0,.4)
# Overlapping chain links
link=np.zeros_like(x)
for i in [0,.5]:
    a=(x*24+i)%1-.5
    b=(y*20+i)%1-.5
    link=np.maximum(link,clip(1-abs(np.hypot(a+b*.44,b*1.22)-.34)*10))
val=40+link*117+cloud*6
pbr('links',np.stack([val,val,val],-1),link,.49+cloud*.045,.89,4)
# Analytic cloud layers for the equirectangular reflection map.
Y,X=np.indices((1024,2048),dtype='f')
Y/=1024
X/=2048
sun=np.exp(-((X-.68)**2*3+(Y-.422)**2)*92)
fog=clip(1-(.5-Y)*4)
fog= fog*fog
clouds=clip(.52+.28*fb(8,1024,.67,X,Y))
sky=mix(np.array([40,53,71]),[172,181,185],fog)
sky=mix(sky,[52,61,76],clouds*.87)
sky+=sun[...,None]*(1.1-clouds[...,None]*.82)*[253,179,93]
sky=mix(sky,[60,55,50],clip((Y-.49)*31))
jpg('storm',sky)
