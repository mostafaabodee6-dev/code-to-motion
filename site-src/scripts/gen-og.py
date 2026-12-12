# Skilo share images (1200x630) for the site and each section.
import json, pathlib
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1200, 630
F = "/tmp/fonts/"
def _fonts():
    from fontTools.ttLib import TTFont
    from fontTools import merge
    pathlib.Path(F).mkdir(exist_ok=True)
    fs = "node_modules/@fontsource/"
    for src, dst in [("space-grotesk/files/space-grotesk-latin-700-normal.woff", "SG-700.ttf"),
                     ("jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff", "JB-500.ttf")]:
        f = TTFont(fs + src); f.flavor = None; f.save(F + dst)
    parts = []
    for sub in ("arabic", "latin"):
        f = TTFont(f"{fs}ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-{sub}-700-normal.woff"); f.flavor = None
        f.save(F + f"PA-{sub}.ttf"); parts.append(F + f"PA-{sub}.ttf")
    merge.Merger().merge(parts).save(F + "PA-700.ttf")
_fonts()
def font(n, s): return ImageFont.truetype(F + n, s, layout_engine=ImageFont.Layout.RAQM)
ROWS = ["......PP......", ".......P......", "...########...", "..##########..", ".###CC##CC###.", ".###CC##CC###.",
        "..##########..", "..###WWWW###..", "...########...", "....##..##....", "...###..###..."]
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
VIO, PINK, PEACH = (123, 44, 255), (255, 46, 154), (255, 179, 107)
def grad(t): return lerp(VIO, PINK, t / 0.6) if t < 0.6 else lerp(PINK, PEACH, (t - 0.6) / 0.4)
def background():
    img = Image.new("RGB", (W, H), (11, 7, 32))
    glow = Image.new("RGB", (W, H), (0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse((700, -260, 1400, 380), fill=(120, 20, 90)); g.ellipse((-260, 330, 420, 900), fill=(30, 50, 150))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.blend(img, Image.composite(glow, img, Image.new("L", (W, H), 255)), 0.55)
    d = ImageDraw.Draw(img)
    for x in range(60, W - 60, 24):  # timeline ruler
        d.line((x, H - 70, x, H - 70 + (14 if (x - 60) % 120 == 0 else 7)), fill=(70, 55, 130))
    d.line((60, H - 56, 60 + int((W - 120) * 0.42), H - 56), fill=PINK, width=3)
    return img
def mascot(img, x, y, px):
    d = ImageDraw.Draw(img); w = len(ROWS[0]) * px; h = len(ROWS) * px
    for r, row in enumerate(ROWS):
        for c, ch in enumerate(row):
            if ch == '.': continue
            t = (c / len(row) + r / len(ROWS)) / 2
            col = {'#': grad(t * 0.65), 'P': PINK, 'C': (79, 240, 255), 'W': (244, 240, 255)}[ch]
            d.rectangle((x + c * px, y + r * px, x + (c + 1) * px - 1, y + (r + 1) * px - 1), fill=col)
def grad_text(img, xy, text, f):
    mask = Image.new("L", img.size, 0); ImageDraw.Draw(mask).text(xy, text, font=f, fill=255)
    bbox = mask.getbbox(); gr = Image.new("RGB", img.size)
    gd = ImageDraw.Draw(gr)
    for x in range(bbox[0], bbox[2] + 1):
        gd.line((x, bbox[1], x, bbox[3]), fill=grad((x - bbox[0]) / max(1, bbox[2] - bbox[0])))
    img.paste(gr, (0, 0), mask)
def make(path, en, ar, kicker):
    img = background(); d = ImageDraw.Draw(img)
    grad_text(img, (70, 60), "Skilo", font("SG-700.ttf", 120))
    d.text((74, 200), kicker, font=font("JB-500.ttf", 26), fill=(169, 158, 214))
    d.text((70, 262), en, font=font("SG-700.ttf", 52), fill=(244, 240, 255))
    d.text((1130, 345), ar, font=font("PA-700.ttf", 46), fill=(207, 196, 255), anchor="ra", direction="rtl")
    d.text((70, H - 120), "skilo.site  ·  CODE TO MOTION", font=font("JB-500.ttf", 24), fill=(169, 158, 214))
    mascot(img, 880, 60, 18)
    pathlib.Path(path).parent.mkdir(parents=True, exist_ok=True); img.save(path, optimize=True)
out = pathlib.Path("public/og")
make(out / "site.png", "Claude Code skills & agents", "سكلز وإيجنتس لـ Claude Code", "THE CLAUDE CODE LIBRARY")
counts = json.load(open("public/counts.json"))
sections = {"skills": ("Skills", "السكلز"), "agents": ("Agents", "الإيجنتس"), "commands": ("Commands", "الأوامر"),
            "mcps": ("MCP connections", "توصيلات MCP"), "hooks": ("Hooks", "الهوكس"), "settings": ("Settings", "الإعدادات"),
            "mods": ("Mods", "المودز"), "plugins": ("Plugins", "البلقنز"), "loops": ("Loops", "اللوبس")}
for k, (en, ar) in sections.items():
    n = counts.get(k)
    make(out / f"{k}.png", f"{n} {en} for Claude Code" if n else f"{en} for Claude Code", ar + " لـ Claude Code", "SKILO / " + k.upper())
make(out / "mine.png", "Made by Abdulrahman", "من صنع عبدالرحمن: سكلز وإيجنتس الموشن", "CODE TO MOTION WORKSHOP")
make(out / "start.png", "New to Claude Code? Start here", "جديد على Claude Code؟ ابدأ من هنا", "SKILO / START")
# one image per item type, for item pages (/i/<id>/); no counts, so they never go stale
item_types = {"skill": ("Skill for AI tools", "سكل جاهز لأدوات الذكاء الاصطناعي"), "agent": ("Agent for Claude Code", "إيجنت جاهز لـ Claude Code"),
              "mcp": ("MCP server", "خادم MCP يربط أداتك بالتطبيقات"), "command": ("Slash command", "أمر جاهز لـ Claude Code"),
              "hook": ("Hook for Claude Code", "هوك لـ Claude Code"), "prompt": ("Ready prompt", "برومبت جاهز"),
              "plugin": ("Plugin", "بلقن لأداتك"), "workflow": ("Ready workflow", "سير عمل جاهز"),
              "instruction": ("Rules & instructions", "ملف تعليمات وقواعد"), "mod": ("Mod for Claude Code", "مود لـ Claude Code"),
              "setting": ("Setting for Claude Code", "إعداد لـ Claude Code"), "template": ("Project template", "قالب مشروع جاهز")}
for k, (en, ar) in item_types.items():
    make(out / f"t-{k}.png", en, ar, "SKILO / " + k.upper())
print("og images:", len(list(out.glob("*.png"))))
