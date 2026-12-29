from PIL import Image, ImageDraw
import math, os

GOLD_TOP=(246,215,122); GOLD_BOT=(201,150,46)
NAVY_TOP=(22,35,61); NAVY_BOT=(8,14,26)
RED=(217,72,72); GREEN=(47,174,106); GOLD=(212,166,58)

def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))

def rounded_mask(size, radius):
    m=Image.new('L',(size,size),0)
    d=ImageDraw.Draw(m)
    d.rounded_rectangle([0,0,size-1,size-1], radius=radius, fill=255)
    return m

def draw_mark(d, S, scale=1.0, cx=None, cy=None):
    """Draw crown + J mark in a box of side S, centered."""
    cx = S/2 if cx is None else cx
    cy = S/2 if cy is None else cy
    s = S*scale/64.0
    def X(x): return cx + (x-32)*s
    def Y(y): return cy + (y-32)*s
    def P(pts): return [(X(x),Y(y)) for x,y in pts]
    # crown triangles
    d.polygon(P([(19,30),(17.5,17.5),(26.5,23.5)]), fill=RED)
    d.polygon(P([(32,26.5),(32,13.5),(39,23.5)]), fill=GREEN)
    d.polygon(P([(45,30),(46.5,17.5),(37.5,23.5)]), fill=GOLD)
    for (x,y) in [(18,17),(32,13),(46,17)]:
        r=2.4*s
        d.ellipse([X(x)-r,Y(y)-r,X(x)+r,Y(y)+r], fill=GOLD_TOP)
    # band (gold)
    band=[X(18),Y(29),X(46),Y(37)]
    d.rounded_rectangle(band, radius=4*s, fill=GOLD)
    # J stroke: path M34 37 h6 v10.5 a6 6 0 0 1 -12 0 v-1.5 (stroke width 5, round cap)
    w=max(2,int(round(5*s)))
    pts=[(34,37),(40,37),(40,47.5)]
    d.line(P(pts), fill=GOLD, width=w, joint='curve')
    # arc from (40,47.5) to (28,47.5) bottom via semicircle radius 6 center (34,47.5)
    arc_pts=[]
    for i in range(0,37):
        a=math.radians(i*5)
        arc_pts.append((34+6*math.cos(a), 47.5+6*math.sin(a)))
    d.line([(X(40),Y(47.5))]+P(arc_pts)+[(X(28),Y(46.0))], fill=GOLD, width=w, joint='curve')
    for (x,y) in [(40,37),(40,47.5)]:
        r=w/2
        d.ellipse([X(x)-r,Y(y)-r,X(x)+r,Y(y)+r], fill=GOLD)
    r=w/2
    d.ellipse([X(28)-r,Y(46)-r,X(28)+r,Y(46)+r], fill=GOLD)

def make_icon(out, size, maskable=False):
    SS=4
    S=size*SS
    # gradient bg
    img=Image.new('RGB',(S,S),NAVY_BOT)
    px=img.load()
    for y in range(S):
        t=y/(S-1)
        c=lerp(NAVY_TOP,NAVY_BOT,t)
        for x in range(S):
            # slight radial highlight top-left
            dx=(x/S-0.35); dy=(y/S-0.3)
            k=max(0.0, 0.18 - (dx*dx+dy*dy)*0.35)
            px[x,y]=tuple(min(255,int(c[i]+k*90)) for i in range(3))
    # rounded corners for non-maskable
    if not maskable:
        mask=rounded_mask(S, int(S*14/64))
        bg=Image.new('RGBA',(S,S),(0,0,0,0))
        bg.paste(img,(0,0),mask)
        img=bg.convert('RGBA')
        d=ImageDraw.Draw(img)
        inset=S*3.5/64
        d.rounded_rectangle([inset,inset,S-inset,S-inset], radius=S*11.5/64, outline=GOLD, width=max(1,int(round(S*2.5/64))))
        draw_mark(d,S,scale=1.0)
    else:
        img=img.convert('RGBA')
        d=ImageDraw.Draw(img)
        # maskable: keep inside safe zone (center ~78%), no outer ring
        draw_mark(d,S,scale=0.78, cx=S/2, cy=S/2)
    img=img.resize((size,size), Image.LANCZOS)
    img.save(out)
    print('wrote', out, img.size)

outdir='client/public/icons'
os.makedirs(outdir, exist_ok=True)
make_icon(f'{outdir}/icon-512.png', 512)
make_icon(f'{outdir}/icon-192.png', 192)
make_icon(f'{outdir}/icon-maskable-512.png', 512, maskable=True)
make_icon(f'{outdir}/apple-touch-icon.png', 180, maskable=True)
