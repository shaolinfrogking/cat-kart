from PIL import Image, ImageDraw, ImageFont
G='/usr/share/fonts/truetype/sand-box/google/'
BUN=G+'Bungee/Bungee-Regular.ttf'; PS=G+'Press Start 2P/PressStart2P-Regular.ttf'
W,H=1080,1500
GOLD=(232,180,60); PINK=(255,70,150)
im=Image.new('RGB',(W,H),(8,8,10)); d=ImageDraw.Draw(im)
art=Image.open('cat-kart-cover-art.jpg').convert('RGB')
art=art.resize((W,int(art.height*W/art.width)),Image.LANCZOS)   # 1080x1440
im.paste(art,(0,H-art.height))
# header band
d.rectangle((0,0,W,96),fill=(10,10,12)); d.rectangle((0,96,W,108),fill=GOLD)
d.text((36,48),'16-BIT',font=ImageFont.truetype(PS,30),fill=(240,240,240),anchor='lm')
d.text((W-36,48),'KART RACING',font=ImageFont.truetype(PS,22),fill=PINK,anchor='rm')
# title: CAT KART, gold->pink gradient, chunky black outline
tf=ImageFont.truetype(BUN,190); LH=300
L=Image.new('RGBA',(W,LH),(0,0,0,0)); ld=ImageDraw.Draw(L)
ty=150
ld.text((W/2+10,ty+12),'CAT KART',font=tf,fill=(0,0,0,255),anchor='mm',stroke_width=18,stroke_fill=(0,0,0,255))
ld.text((W/2,ty),'CAT KART',font=tf,fill=(0,0,0,255),anchor='mm',stroke_width=16,stroke_fill=(0,0,0,255))
mask=Image.new('L',(W,LH),0); ImageDraw.Draw(mask).text((W/2,ty),'CAT KART',font=tf,fill=255,anchor='mm')
grad=Image.new('RGB',(W,LH)); gd=ImageDraw.Draw(grad)
top=(255,240,150); bot=(240,150,40)
for y in range(LH):
    t=min(1,max(0,(y-60)/180)); t=round(t*6)/6   # banded, 16-bit style
    gd.line((0,y,W,y),fill=tuple(int(top[k]*(1-t)+bot[k]*t) for k in range(3)))
L.paste(grad,(0,0),mask)
im.paste(L,(0,110),L)
# subtitle bar
sf=ImageFont.truetype(PS,26); st='BIRTHDAY EDITION'
d.rectangle((W/2-260,392,W/2+260,442),fill=(10,10,12),outline=PINK,width=4)
d.text((W/2,418),st,font=sf,fill=(255,120,190),anchor='mm')
# bottom badge
d.rectangle((24,H-84,300,H-24),fill=(10,10,12),outline=(240,240,240),width=4)
d.text((162,H-54),'1 PLAYER',font=ImageFont.truetype(PS,24),fill=(240,240,240),anchor='mm')
d.rectangle((0,0,W-1,H-1),outline=GOLD,width=10)
im.save('cat-kart-cover.jpg',quality=93)
print('ok')
