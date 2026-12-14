#!/usr/bin/env python3
"""Build CAT KART single-file HTML: embeds the cover, icon and face crop as data URIs."""
import base64, io, os, re
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
def datauri(img, fmt="JPEG", q=82):
    b = io.BytesIO(); img.convert("RGB").save(b, fmt, quality=q, optimize=True)
    return "data:image/%s;base64,%s" % ("jpeg" if fmt == "JPEG" else "png", base64.b64encode(b.getvalue()).decode())
cover = Image.open(os.path.join(ROOT, "cover", "cat-kart-cover.jpg"))
cov = cover.resize((720, int(cover.height * 720 / cover.width)), Image.LANCZOS)
art = Image.open(os.path.join(ROOT, "cover", "cat-kart-cover-art.jpg"))
# face crop of Cat from the cover art (864x1152 art)
face = art.crop((200, 280, 420, 500)).resize((220, 220), Image.LANCZOS)
icon = art.crop((190, 270, 430, 510)).resize((180, 180), Image.LANCZOS)
og = cover.resize((600, int(cover.height * 600 / cover.width)), Image.LANCZOS)
shell = open(os.path.join(HERE, "shell.html")).read()
js = "\n".join(open(os.path.join(HERE, f)).read() for f in ["g1_core.js", "g2_tracks.js", "g3_race.js", "g4_render.js", "g5_app.js"])
out = shell.replace("/*__GAME_JS__*/", js)
out = out.replace("__COVER__", datauri(cov, q=84)).replace("__FACE__", datauri(face, q=86)).replace("__ICON__", datauri(icon, q=86)).replace("__OG__", datauri(og, q=72))
open(os.path.join(ROOT, "cat-kart.html"), "w").write(out)
os.makedirs(os.path.join(ROOT, "site"), exist_ok=True)
open(os.path.join(ROOT, "site", "index.html"), "w").write(out)
open("/tmp/catkart_game.js", "w").write(js)
face.save("/tmp/ck_face.png"); icon.save("/tmp/ck_icon.png")
print("built", len(out), "bytes")
