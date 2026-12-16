# Draws the طب app icons: the word in Ruqaa script, with the dot of ب as the end of an orange heartbeat line.
# Run from the project folder: python3 tools/make_icons.py
from PIL import Image, ImageDraw, ImageFont, ImageChops
import os
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
S=1024; NAVY=(29,41,80); NAVY2=(44,59,114); ACC=(255,106,61)
def word(size, txt='طٮ'):
    f=ImageFont.truetype('' + HERE + 'ArefRuqaa-Bold.ttf',size,layout_engine=ImageFont.Layout.RAQM)
    m=Image.new('L',(S*2,S*2),0); ImageDraw.Draw(m).text((S,S),txt,font=f,fill=255,anchor='mm',direction='rtl',language='ar')
    return m.crop(m.getbbox())
def icon(variant, safe=1.0):
    im=Image.new('RGB',(S,S),NAVY)
    # soft diagonal glow
    g=Image.new('L',(S,S),0); gd=ImageDraw.Draw(g)
    for r in range(700,0,-10): gd.ellipse((S*0.75-r,S*0.15-r,S*0.75+r,S*0.15+r),fill=int(60*(1-r/700)))
    im=Image.composite(Image.new('RGB',(S,S),NAVY2),im,g)
    d=ImageDraw.Draw(im)
    w=word(int(640*safe)); W,H=w.size
    x=(S-W)//2+int(20*safe); y=int(S*0.47-H*0.62)
    im.paste((255,255,255),(x,y),w)
    # the dot of ب: an orange drop/dot under the left tooth
    cx=x+int(W*0.20); cy=y+H+int(72*safe); r=int(48*safe)
    if variant in ('dot','pulse'):
        d.ellipse((cx-r,cy-r,cx+r,cy+r),fill=ACC)
    if variant=='pulse':
        # heartbeat line running along under the word, ending in the dot
        k=safe; y0=cy; x1=x+W-int(10*k); m=(x1+cx)//2+int(40*k)
        pts=[(x1,y0),(m+int(70*k),y0),(m+int(40*k),y0-int(95*k)),(m-int(5*k),y0+int(85*k)),(m-int(40*k),y0-int(40*k)),(m-int(65*k),y0),(cx+r,y0)]
        d.line(pts,fill=ACC,width=int(22*k),joint='curve')
    return im

out = 'docs/icons/'
full, safe = icon('pulse'), icon('pulse', safe=0.78)
for name, sz, im in [('icon-512.png', 512, full), ('icon-192.png', 192, full), ('apple-touch-icon.png', 180, full), ('favicon-64.png', 64, full), ('maskable-512.png', 512, safe)]:
    im.resize((sz, sz), Image.LANCZOS).save(out + name, optimize=True)
