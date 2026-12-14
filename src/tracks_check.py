import math
from PIL import Image, ImageDraw
T = {
 "t1": [(200,820),(190,520),(250,320),(420,200),(620,230),(800,180),(890,300),(840,460),(690,520),(700,680),(860,760),(820,890),(600,900),(400,880)],
 "t2": [(170,860),(140,600),(230,400),(160,220),(320,120),(470,200),(540,400),(680,300),(820,150),(910,320),(830,520),(890,720),(770,890),(540,820),(370,900)],
 "t3": [(512,900),(270,870),(140,720),(240,560),(140,390),(220,180),(400,130),(520,330),(650,140),(830,180),(910,380),(770,520),(890,700),(770,890)],
}
def cr(p0,p1,p2,p3,t):
    t2=t*t;t3=t2*t
    return tuple(0.5*((2*p1[i])+(-p0[i]+p2[i])*t+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*t2+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*t3) for i in range(2))
def dense(pts, sub=24, step=8):
    n=len(pts); raw=[]
    for i in range(n):
        p0,p1,p2,p3=pts[(i-1)%n],pts[i],pts[(i+1)%n],pts[(i+2)%n]
        for k in range(sub): raw.append(cr(p0,p1,p2,p3,k/sub))
    # resample equal spacing
    out=[raw[0]]; acc=0
    raw2=raw+[raw[0]]
    for i in range(1,len(raw2)):
        a=out[-1]; b=raw2[i]
        d=math.dist(a,b)
        while d>=step:
            t=step/d; a=(a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t); out.append(a); d=math.dist(a,b)
    return out
for name,pts in T.items():
    P=dense(pts); n=len(P)
    # min separation between points far apart along track
    minsep=1e9; where=None
    for i in range(0,n,2):
        for j in range(i+30,n,2):
            if (n-(j-i))<30: continue
            dd=math.dist(P[i],P[j])
            if dd<minsep: minsep=dd; where=(i,j,P[i],P[j])
    # curvature: min radius over 3 points spaced 3
    minr=1e9
    for i in range(n):
        a,b,c=P[i-3],P[i],P[(i+3)%n]
        A=math.dist(b,c);B=math.dist(a,c);C=math.dist(a,b)
        area=abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2
        if area>1e-6: r=A*B*C/(4*area); minr=min(minr,r)
    xs=[p[0] for p in P]; ys=[p[1] for p in P]
    print(name,"n",n,"len",n*8,"minsep",round(minsep),where[:2],"minR",round(minr),"bbox",round(min(xs)),round(min(ys)),round(max(xs)),round(max(ys)))
    im=Image.new("RGB",(1024,1024),(40,120,40)); d=ImageDraw.Draw(im)
    d.line(P+[P[0]],fill=(90,90,100),width=56,joint="curve")
    d.line([P[0],P[1]],fill=(255,255,255),width=4)
    im.resize((256,256)).save(f"/tmp/{name}.png")
