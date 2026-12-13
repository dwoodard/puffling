"""Procedural pixel-art sprite sheets for an original pet ("Puffling").
Each frame is 32x32. Rows = animations, columns = frames.
"""
from PIL import Image
import json, base64, io

W = H = 32

BASE = {
    "outline": (66, 38, 58),
    "eye": (40, 28, 44),
    "white": (255, 255, 255),
    "cheek": (255, 118, 140),
    "mouth": (190, 62, 88),
    "heart": (240, 66, 98),
    "tear": (110, 182, 255),
    "z": (150, 160, 235),
    "berry": (214, 52, 92),
    "berry_hi": (255, 150, 170),
    "leaf": (90, 180, 90),
    "egg": (248, 242, 228),
    "egg_shade": (218, 206, 186),
    "egg_spot": (130, 205, 195),
    "sparkle": (255, 214, 72),
    "ball": (90, 150, 255),
    "ball_dk": (58, 100, 200),
    "dirt": (118, 82, 58),
    "stink": (150, 196, 92),
    "dust": (214, 204, 190),
}

VARIANTS = {
    "coral":    {"body": (255, 168, 128), "shade": (226, 124, 102), "hi": (255, 214, 186), "belly": (255, 226, 202)},
    "mint":     {"body": (132, 214, 186), "shade": (88, 170, 150),  "hi": (196, 240, 222), "belly": (224, 248, 236)},
    "lavender": {"body": (182, 160, 236), "shade": (136, 114, 200), "hi": (222, 210, 252), "belly": (238, 232, 255)},
}

STAGES = {
    "baby":  dict(rx=7.0, ry=6.0, ground=28, ear_h=2.0, foot_rx=1.6, eye_dx=4, eye_h=3, tail=False),
    "teen": dict(rx=8.5, ry=7.0, ground=29, ear_h=3.0, foot_rx=1.9, eye_dx=4, eye_h=3, tail=True),
    "adult": dict(rx=10.0, ry=8.0, ground=29, ear_h=4.0, foot_rx=2.2, eye_dx=5, eye_h=3, tail=True),
    # neglected-branch adult: droopy ears, messy tuft, tired eyes, faded fur
    "scruffy": dict(rx=10.0, ry=8.0, ground=29, ear_h=4.0, foot_rx=2.2, eye_dx=5, eye_h=3, tail=True, scruffy=True),
}


def faded(pal, amt=0.38):
    out = dict(pal)
    for k in ("body", "shade", "hi", "belly"):
        r, g, b = pal[k]
        grey = (r * 0.3 + g * 0.59 + b * 0.11) * 0.92
        out[k] = tuple(int(c + (grey - c) * amt) for c in (r, g, b))
    return out


class Frame:
    def __init__(self):
        self.px = [[None] * W for _ in range(H)]

    def put(self, x, y, c):
        if 0 <= x < W and 0 <= y < H and c is not None:
            self.px[y][x] = c

    def layer(self, mask, color_fn, outline):
        """Paint an outlined layer: outline ring first, then fill."""
        for y in range(H):
            for x in range(W):
                if mask[y][x]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and mask[ny][nx]:
                        self.put(x, y, outline)
                        break
        for y in range(H):
            for x in range(W):
                if mask[y][x]:
                    self.put(x, y, color_fn(x, y))

    def glyph(self, x0, y0, rows, c):
        cmap = {"o": "outline", "w": "white", "h": "berry_hi", "g": "leaf", "r": "berry",
                "y": "sparkle", "b": "ball", "B": "ball_dk", "d": "dirt", "s": "stink",
                "f": "dust", "k": "eye", "p": "cheek", "t": "tear"}
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch == "#":
                    self.put(x0 + i, y0 + j, c)
                elif ch in cmap:
                    self.put(x0 + i, y0 + j, BASE[cmap[ch]])

    def image(self, scale=1):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        p = im.load()
        for y in range(H):
            for x in range(W):
                c = self.px[y][x]
                if c is not None:
                    p[x, y] = (*c, 255)
        if scale != 1:
            im = im.resize((W * scale, H * scale), Image.NEAREST)
        return im


def in_ell(x, y, cx, cy, rx, ry):
    return ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1.0


def in_tri(x, y, a, b, c):
    px, py = x + 0.5, y + 0.5
    def s(p1, p2):
        return (px - p2[0]) * (p1[1] - p2[1]) - (p1[0] - p2[0]) * (py - p2[1])
    d1, d2, d3 = s(a, b), s(b, c), s(c, a)
    neg = d1 < 0 or d2 < 0 or d3 < 0
    pos = d1 > 0 or d2 > 0 or d3 > 0
    return not (neg and pos)


HEART = [".#.#.", "#####", "#####", ".###.", "..#.."]
Z_BIG = ["####", "..#.", ".#..", "####"]
Z_SM = ["###", ".#.", "###"]
TEAR = [".#.", "###", "###", ".#."]
BERRY = ["..g..", ".o#o.", "o#h#o", "o###o", ".ooo."]
BERRY_BIT = ["..g..", ".o#o.", "o#h..", "o##..", ".oo.."]
CRUMBS = ["#...", "..#.", ".#.."]
BUBBLE = [".ooooo.", "owwwwwo", "owwwwwo", "owwwwwo", "owwwwwo", "owwwwwo", ".ooooo."]
SPARKLE = ["..y..", "..y..", "yyyyy", "..y..", "..y.."]
SPARK_SM = [".y.", "yyy", ".y."]
BALL = [".ooo.", "obbBo", "obwbo", "oBbbo", ".ooo."]
STINK_A = ["s.", ".s", "s.", ".s"]
STINK_B = [".s", "s.", ".s", "s."]
FLY = ["w.w", ".k."]
GROWL = ["k.k.", ".k.k"]
DUST = [".f.", "fff"]
DROOL = ["t", "t", "t"]
SUDS = [".tt.", "tw.t", "t..t", ".tt."]
FOAM = [".ww.w", "wwwww", ".w.w."]


import colorsys

def _hls(h, l, s):
    return tuple(int(round(v * 255)) for v in colorsys.hls_to_rgb(h % 1, max(0, min(1, l)), max(0, min(1, s))))


def mkpal(body, belly=None, **extra):
    r, g, b = [v / 255 for v in body]
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    pal = {"body": tuple(body),
           "shade": _hls(h + 0.012, l * 0.8, min(1, s * 1.05)),
           "hi": _hls(h, l + (1 - l) * 0.45, s),
           "belly": tuple(belly) if belly else _hls(h, l + (1 - l) * 0.6, s * 0.9)}
    pal.update(extra)
    return pal


def mix(a, b, t):
    return tuple(int(round(x + (y - x) * t)) for x, y in zip(a, b))


def tint(pal, target, amt=0.78):
    extra = {k: v for k, v in pal.items() if k not in ("body", "shade", "hi", "belly")}
    for k in ("ear", "wing"):
        if k in extra:
            extra[k] = mix(extra[k], target, amt * 0.8)
    return mkpal(mix(pal["body"], target, amt), mix(pal["belly"], target, amt * 0.35), **extra)


INNER = (255, 172, 188)
NOSE_PINK = (246, 120, 150)

SPECIES = {
    "puffling": dict(name="Puffling", ears="tri", tail="nub", egg=(130, 205, 195), special="starfruit",
                     coats={"coral": ("Coral", mkpal((255, 168, 128))), "mint": ("Mint", mkpal((132, 214, 186))),
                            "lavender": ("Lavender", mkpal((182, 160, 236)))},
                     signature=("starry", "Starry Night", mkpal((62, 66, 134), belly=(104, 110, 186)), "stars")),
    "doodle": dict(name="Dog", ears="flop", tail="fluffy", nose="dog", curly=True, egg=(200, 156, 112), special="cookie",
                   coats={"cream": ("Cream", mkpal((242, 218, 176), ear=(214, 176, 130))),
                          "apricot": ("Apricot", mkpal((238, 172, 112), ear=(204, 134, 82))),
                          "chocolate": ("Chocolate", mkpal((152, 102, 74), belly=(214, 178, 150), ear=(116, 74, 54)))},
                   signature=("cookies", "Cookies & Cream", mkpal((250, 246, 238), ear=(96, 66, 54)), "spots")),
    "cat": dict(name="Cat", ears="cat", tail="cat", nose="cat", egg=(250, 176, 110), special="fish",
                coats={"ginger": ("Ginger", mkpal((250, 170, 92))), "grey": ("Smoky", mkpal((168, 174, 190))),
                       "midnight": ("Midnight", mkpal((88, 82, 104), belly=(232, 226, 238)))},
                signature=("calico", "Calico", mkpal((252, 248, 242), belly=(255, 255, 255)), "patches")),
    "bunny": dict(name="Bunny", ears="long", tail="puff", nose="bunny", egg=(255, 186, 208), special="flower",
                  coats={"snow": ("Snow", mkpal((246, 242, 240), belly=(255, 255, 255))),
                         "cocoa": ("Cocoa", mkpal((198, 152, 122))), "silver": ("Silver", mkpal((188, 190, 204)))},
                  signature=("blossom", "Blossom", mkpal((255, 198, 222)), "flowers")),
    "dragon": dict(name="Dragon", ears="horns", tail="dragon", wings="dragon", crest=True, egg=(118, 196, 120), special="chili",
                   coats={"forest": ("Forest", mkpal((122, 196, 120), belly=(244, 232, 172), wing=(84, 150, 96))),
                          "royal": ("Royal", mkpal((152, 122, 222), belly=(250, 222, 172), wing=(110, 84, 180))),
                          "sea": ("Sea", mkpal((92, 190, 200), belly=(236, 242, 204), wing=(60, 140, 166)))},
                   signature=("ember", "Ember", mkpal((196, 56, 56), belly=(255, 194, 84), wing=(116, 30, 44), horn=(70, 34, 34)), "ember")),
    "panda": dict(name="Panda", ears="round", tail="tiny", panda=True, egg=(84, 82, 94), special="bamboo",
                  coats={"classic": ("Classic", mkpal((246, 244, 240), belly=(255, 255, 255), dark=(66, 62, 74))),
                         "cocoa": ("Cocoa", mkpal((246, 238, 228), belly=(255, 250, 244), dark=(122, 88, 68))),
                         "misty": ("Misty", mkpal((240, 242, 248), belly=(255, 255, 255), dark=(128, 134, 156)))},
                  signature=("jade", "Jade", mkpal((242, 250, 244), belly=(255, 255, 255), dark=(52, 150, 108)), "jade")),
    "fairy": dict(name="Fairy", ears="antenna", tail=None, wings="fairy", egg=(246, 170, 230), special="honey",
                  coats={"blossom": ("Petal", mkpal((255, 192, 216), wing=(196, 236, 255))),
                         "sky": ("Sky", mkpal((172, 214, 255), wing=(255, 218, 248))),
                         "lilac": ("Lilac", mkpal((206, 178, 250), wing=(214, 255, 228)))},
                  signature=("rainbow", "Rainbow", mkpal((255, 216, 232), wing=(255, 255, 255)), "rainbow")),
}

SPECIES.update({
    "cloudlet": dict(name="Cloudlet", ears=None, tail=None, feet=False, cloud=True, egg=(170, 206, 250), special="snowcone",
                     coats={"fluffy": ("Fluffy", mkpal((244, 247, 255), belly=(255, 255, 255))),
                            "stormy": ("Stormy", mkpal((150, 160, 192), belly=(202, 208, 226))),
                            "sunset": ("Sunset", mkpal((255, 198, 182), belly=(255, 232, 214)))},
                     signature=("aurora", "Aurora", mkpal((150, 220, 220), belly=(220, 250, 244)), "aurora")),
    "lanternmoth": dict(name="Lanternmoth", ears="feather", tail=None, wings="moth", curly=True, egg=(236, 214, 130), special="melon",
                        coats={"moonlight": ("Moonlight", mkpal((248, 236, 192), wing=(206, 190, 240), spot=(140, 112, 196))),
                               "dusk": ("Dusk", mkpal((202, 182, 236), wing=(255, 202, 172), spot=(214, 128, 100))),
                               "moss": ("Moss", mkpal((192, 214, 170), wing=(240, 232, 190), spot=(140, 164, 100)))},
                        signature=("glowbug", "Glowbug", mkpal((66, 70, 116), belly=(255, 236, 140), wing=(96, 102, 158), spot=(255, 226, 110)), "glow")),
    "pebblepup": dict(name="Pebblepup", ears="nubs", tail="nub", moss=True, speckle=True, egg=(150, 150, 142), special="mushroom",
                      coats={"granite": ("Granite", mkpal((178, 178, 184))),
                             "sandstone": ("Sandstone", mkpal((216, 188, 152))),
                             "slate": ("Slate", mkpal((132, 148, 172)))},
                      signature=("geode", "Geode", mkpal((196, 170, 240), crystal=True), "crystal")),
})

SPECIES.update({
    "penguin": dict(name="Penguin", ears=None, tail=None, wings="flipper", nose="beak", mask=True, bigbelly=True,
                    feet_color=(246, 150, 60), egg=(196, 220, 236), special="shrimp",
                    coats={"tuxedo": ("Tuxedo", mkpal((52, 56, 74), belly=(250, 250, 252))),
                           "littleblue": ("Little Blue", mkpal((92, 128, 182), belly=(244, 248, 252))),
                           "snowball": ("Snowball", mkpal((156, 150, 146), belly=(236, 234, 232)))},
                    signature=("iceberg", "Iceberg", mkpal((178, 220, 242), belly=(250, 254, 255)), "frost")),
    "hummingbird": dict(name="Hummingbird", ears=None, tail=None, wings="blur", nose="needle", feet=False, gorget=True,
                        scale=(0.88, 0.9), egg=(168, 220, 176), special="hibiscus",
                        coats={"ruby": ("Ruby", mkpal((96, 190, 120), belly=(236, 246, 232), gorget=(226, 48, 84))),
                               "violet": ("Violet", mkpal((112, 150, 214), belly=(236, 240, 250), gorget=(150, 80, 210))),
                               "rufous": ("Rufous", mkpal((226, 140, 76), belly=(250, 236, 220), gorget=(240, 100, 40)))},
                        signature=("jewel", "Jewel", mkpal((96, 196, 176), belly=(236, 250, 246), gorget=(240, 70, 160)), "shimmer")),
    "guineapig": dict(name="Guinea Pig", ears="petal", tail=None, nose="bunny", scale=(1.14, 0.84), egg=(232, 190, 140), special="lettuce",
                      coats={"dutch": ("Dutch", mkpal((222, 140, 74), belly=(252, 246, 236)), "band"),
                             "cocoa": ("Cocoa", mkpal((150, 104, 80))),
                             "cream": ("Cream", mkpal((242, 224, 190)))},
                      signature=("tricolor", "Tricolor", mkpal((252, 248, 242), belly=(255, 255, 255)), "patches")),
})

SPECIES.update({
    # Seasonal pets (winter, year 1)
    "snowfox": dict(name="Snow Fox", ears="cat", tail="fluffy", nose="dog", egg=(214, 232, 246), special="peppermint",
                    coats={"arctic": ("Arctic", mkpal((246, 248, 252), belly=(255, 255, 255))),
                           "silver": ("Silver", mkpal((198, 206, 220), belly=(244, 246, 250))),
                           "ember": ("Red Fox", mkpal((232, 128, 70), belly=(252, 244, 236)))},
                    signature=("candycane", "Candy Cane", mkpal((252, 246, 246), belly=(255, 255, 255)), "candy")),
    "snowyowl": dict(name="Snowy Owl", ears="nubs", tail=None, wings="flipper", nose="owlbeak", mask=True, egg=(232, 236, 242), special="mooncake",
                     coats={"snowy": ("Snowy", mkpal((244, 244, 248), belly=(255, 255, 255)), "owlspots"),
                            "barn": ("Barn", mkpal((214, 168, 112), belly=(252, 244, 230))),
                            "dusk": ("Dusk", mkpal((150, 158, 186), belly=(226, 230, 240)))},
                     signature=("moonlit", "Moonlit", mkpal((64, 70, 128), belly=(196, 204, 240)), "stars")),
})

SPECIES.update({
    # ---------- everyday pets, batch 4 ----------
    "minipig": dict(name="Mini Pig", ears="flop", tail="tiny", nose="pig", egg=(255, 200, 210), special="truffle",
                    coats={"pink": ("Pink", mkpal((255, 196, 206), belly=(255, 230, 236), ear=(240, 160, 176))),
                           "spotted": ("Spotted", mkpal((250, 226, 220), belly=(255, 244, 240), ear=(230, 190, 180), spot=(90, 70, 70)), "spots"),
                           "black": ("Black", mkpal((90, 80, 90), belly=(150, 140, 150), ear=(70, 62, 70), snout=(200, 150, 160)))},
                    signature=("mudpuddle", "Mud Puddle", mkpal((200, 150, 110), belly=(240, 210, 180), ear=(170, 120, 86)), "patches")),
    "canary": dict(name="Canary", ears=None, tail=None, wings="flipper", nose="beak", feet_color=(246, 170, 90), scale=(0.92, 0.92), egg=(255, 240, 150), special="birdseed",
                   coats={"yellow": ("Sunshine", mkpal((255, 222, 70), belly=(255, 244, 170), wing=(240, 190, 40))),
                          "orange": ("Tangerine", mkpal((255, 170, 70), belly=(255, 226, 170), wing=(236, 140, 50))),
                          "white": ("Snow", mkpal((250, 250, 244), belly=(255, 255, 255), wing=(226, 226, 214), shade=(226, 224, 210)))},
                   signature=("songbird", "Songbird", mkpal((150, 220, 250), belly=(230, 248, 255), wing=(250, 220, 90)), "stars")),
    "redpanda": dict(name="Red Panda", ears="cat", tail="fluffy", nose="dog", mask=True, egg=(220, 110, 60), special="bambooshoot",
                     coats={"red": ("Red", mkpal((210, 100, 50), belly=(250, 236, 220), shade=(160, 70, 36))),
                            "auburn": ("Auburn", mkpal((170, 80, 50), belly=(240, 220, 200), shade=(120, 56, 36))),
                            "golden": ("Golden", mkpal((230, 160, 70), belly=(255, 240, 214), shade=(190, 120, 50)))},
                     signature=("autumnleaf", "Autumn Leaf", mkpal((240, 130, 60), belly=(255, 236, 200), shade=(200, 90, 40)), "flowers")),
    "hippo": dict(name="Hippo", ears="nubs", tail="tiny", nose="pig", scale=(1.2, 0.94), egg=(190, 170, 200), special="lilypad",
                  coats={"lavender": ("Lavender", mkpal((180, 160, 210), belly=(226, 214, 240), snout=(230, 190, 210))),
                         "grey": ("Grey", mkpal((160, 150, 160), belly=(214, 206, 214), snout=(220, 180, 190))),
                         "pink": ("Pink", mkpal((240, 170, 180), belly=(255, 220, 226), snout=(255, 200, 210)))},
                  signature=("riverbloom", "River Bloom", mkpal((150, 200, 200), belly=(220, 244, 240), snout=(255, 190, 210)), "flowers")),
    "pegasus": dict(name="Pegasus", ears="horse", tail="fluffy", nose="dog", mane=True, wings="fairy", egg=(236, 240, 255), special="starlightoats",
                    coats={"cloud": ("Cloud", mkpal((248, 250, 255), belly=(255, 255, 255), shade=(214, 220, 236), wing=(255, 255, 255), mane=((180, 210, 250), (220, 236, 255), (150, 190, 240)))),
                           "dawn": ("Dawn", mkpal((255, 220, 214), belly=(255, 240, 236), wing=(255, 246, 240), mane=((255, 180, 150), (255, 220, 160), (250, 150, 170)))),
                           "storm": ("Storm", mkpal((150, 160, 190), belly=(210, 216, 236), wing=(214, 220, 240), mane=((80, 90, 130), (110, 120, 170), (60, 70, 110))))},
                    signature=("starwing", "Star Wing", mkpal((70, 80, 150), belly=(150, 160, 230), wing=(255, 236, 150), mane=((255, 230, 140), (255, 250, 220), (200, 220, 255))), "stars")),
    "mushling": dict(name="Mushling", ears=None, tail=None, nose=None, cap=True, scale=(0.96, 1.04), egg=(240, 200, 200), special="dewdrop",
                     coats={"red": ("Red Cap", mkpal((250, 236, 214), belly=(255, 248, 236), cap=(226, 60, 60))),
                            "brown": ("Brown Cap", mkpal((246, 230, 206), belly=(255, 246, 232), cap=(160, 110, 70))),
                            "purple": ("Purple Cap", mkpal((246, 234, 246), belly=(255, 248, 255), cap=(150, 90, 200)))},
                     signature=("glowcap", "Glow Cap", mkpal((220, 250, 236), belly=(240, 255, 248), cap=(80, 220, 180)), "glow")),
    # ---------- everyday pets, batch 3 ----------
    "pony": dict(name="Pony", ears="horse", tail="fluffy", nose="dog", mane=True, egg=(220, 180, 140), special="hay",
                 coats={"chestnut": ("Chestnut", mkpal((180, 110, 70), belly=(236, 200, 170), mane=((90, 56, 40), (120, 76, 52), (70, 44, 30)))),
                        "palomino": ("Palomino", mkpal((240, 200, 130), belly=(255, 240, 210), mane=((255, 250, 236), (240, 232, 214), (255, 255, 255)))),
                        "dapple": ("Dapple Grey", mkpal((196, 196, 204), belly=(240, 240, 244), spot=(236, 236, 242), mane=((110, 110, 124), (140, 140, 152), (90, 90, 100))), "spots")},
                 signature=("carousel", "Carousel", mkpal((255, 226, 236), belly=(255, 246, 250), mane=((255, 170, 200), (255, 230, 140), (160, 220, 250), (200, 170, 255))), "stars")),
    "tortoise": dict(name="Tortoise", ears=None, tail="tiny", nose=None, snailshell=False, scale=(1.14, 0.86), egg=(170, 180, 120), special="clovers",
                     coats={"olive": ("Olive", mkpal((150, 170, 100), belly=(226, 230, 180), shell=(120, 120, 70), plate=(80, 80, 44)), "shell"),
                            "desert": ("Desert", mkpal((200, 170, 120), belly=(246, 230, 196), shell=(170, 120, 70), plate=(110, 76, 44)), "shell"),
                            "star": ("Star", mkpal((140, 150, 110), belly=(220, 224, 190), shell=(80, 70, 50), plate=(230, 200, 100)), "shell")},
                     signature=("gemshell", "Gem Shell", mkpal((160, 200, 180), belly=(230, 246, 236), shell=(170, 120, 220), plate=(110, 70, 170)), "shell")),
    "lioncub": dict(name="Lion Cub", ears="round", tail="cat", nose="cat", lionmane=True, egg=(240, 190, 110), special="steak",
                    coats={"golden": ("Golden", mkpal((236, 186, 100), belly=(255, 236, 196), lionmane=(190, 120, 60), dark=(210, 150, 80))),
                           "sandy": ("Sandy", mkpal((230, 200, 150), belly=(255, 244, 222), lionmane=(170, 130, 90), dark=(200, 170, 120))),
                           "white": ("White Lion", mkpal((250, 244, 230), belly=(255, 255, 250), lionmane=(236, 220, 190), dark=(236, 226, 206), shade=(226, 216, 196)))},
                    signature=("sunking", "Sun King", mkpal((255, 210, 90), belly=(255, 246, 210), lionmane=(240, 120, 50), dark=(250, 170, 70)), "ember")),
    "elephant": dict(name="Elephant", ears="flop", tail="tiny", nose="trunk", scale=(1.08, 1.0), egg=(180, 186, 200), special="peanutbutter",
                     coats={"grey": ("Grey", mkpal((170, 176, 190), belly=(214, 218, 228), ear=(150, 156, 172))),
                            "pink": ("Pink", mkpal((240, 190, 210), belly=(255, 226, 236), ear=(226, 166, 190))),
                            "blue": ("Baby Blue", mkpal((170, 200, 236), belly=(220, 236, 252), ear=(140, 176, 220)))},
                     signature=("circus", "Circus", mkpal((200, 186, 240), belly=(240, 232, 255), ear=(250, 120, 140)), "stars")),
    "kirin": dict(name="Kirin", ears="horse", tail="fluffy", nose="dog", unihorn=True, mane=True, egg=(170, 220, 200), special="peaches",
                  coats={"jade": ("Jade", mkpal((140, 210, 170), belly=(226, 250, 232), mane=((250, 210, 100), (255, 240, 170), (240, 170, 80))), "crystal"),
                         "cloud": ("Cloud", mkpal((236, 240, 250), belly=(255, 255, 255), shade=(206, 214, 232), mane=((150, 200, 250), (200, 230, 255), (120, 170, 230))), "crystal"),
                         "coral": ("Coral", mkpal((250, 170, 150), belly=(255, 230, 220), mane=((255, 230, 140), (255, 250, 210), (250, 190, 90))), "crystal")},
                  signature=("celestial", "Celestial", mkpal((90, 90, 160), belly=(180, 186, 240), mane=((255, 230, 140), (255, 250, 220), (200, 220, 255))), "stars")),
    "moonjelly": dict(name="Moon Jelly", ears=None, tail=None, nose=None, feet=False, tentacles=True, scale=(1.05, 0.88), egg=(220, 220, 250), special="plankton",
                      coats={"moon": ("Moonlight", mkpal((226, 226, 252), belly=(246, 246, 255), wing=(200, 200, 246), shade=(196, 196, 232)), "glow"),
                             "pink": ("Pink Bloom", mkpal((255, 200, 226), belly=(255, 232, 242), wing=(250, 170, 206)), "glow"),
                             "aqua": ("Aqua", mkpal((170, 236, 236), belly=(226, 252, 252), wing=(130, 210, 220)), "glow")},
                      signature=("deepsea", "Deep Sea Glow", mkpal((60, 70, 140), belly=(120, 140, 220), wing=(120, 230, 230)), "stars")),
    # ---------- everyday pets, batch 2 ----------
    "hamster": dict(name="Hamster", ears="round", tail=None, nose="bunny", scale=(1.08, 0.92), egg=(240, 200, 150), special="dumpling",
                    coats={"golden": ("Golden", mkpal((236, 180, 110), belly=(255, 240, 220), dark=(246, 176, 170))),
                           "panda": ("Panda", mkpal((250, 248, 244), belly=(255, 255, 255), dark=(80, 72, 80), shade=(220, 214, 206)), "patches"),
                           "cocoa": ("Cocoa", mkpal((150, 110, 90), belly=(230, 210, 196), dark=(230, 160, 160)))},
                    signature=("goldfluff", "Golden Fluff", mkpal((255, 214, 120), belly=(255, 246, 214), dark=(255, 190, 170)), "shimmer")),
    "parrot": dict(name="Parrot", ears="feather", tail=None, wings="flipper", nose="beak", egg=(150, 220, 120), special="mango",
                   coats={"green": ("Jungle Green", mkpal((90, 196, 100), belly=(250, 220, 90), wing=(60, 140, 220))),
                          "scarlet": ("Scarlet", mkpal((230, 70, 60), belly=(250, 200, 80), wing=(60, 120, 220))),
                          "sky": ("Sky Blue", mkpal((90, 170, 240), belly=(250, 230, 110), wing=(60, 110, 200)))},
                   signature=("tropical", "Tropical", mkpal((250, 180, 60), belly=(255, 240, 150), wing=(80, 200, 160)), "rainbow")),
    "goldfish": dict(name="Goldfish", ears="feather", tail="dragon", wings="fairy", nose=None, feet=False, scale=(1.04, 0.9), egg=(255, 180, 110), special="ricecracker",
                     coats={"orange": ("Classic", mkpal((255, 140, 60), belly=(255, 210, 160), wing=(255, 226, 200))),
                            "koi": ("Koi", mkpal((252, 248, 244), belly=(255, 255, 255), wing=(255, 220, 200), spot=(240, 90, 60), shade=(226, 222, 216)), "spots"),
                            "black": ("Black Moor", mkpal((70, 66, 80), belly=(130, 126, 140), wing=(140, 136, 160)))},
                     signature=("koiprince", "Koi Prince", mkpal((255, 236, 200), belly=(255, 250, 236), wing=(255, 240, 220), spot=(220, 60, 40)), "shimmer")),
    "fox": dict(name="Fox", ears="cat", tail="fluffy", nose="dog", mask=True, egg=(240, 140, 70), special="grapes",
                coats={"red": ("Red", mkpal((232, 120, 56), belly=(255, 240, 224))),
                       "silver": ("Silver", mkpal((140, 140, 150), belly=(236, 236, 240))),
                       "fennec": ("Fennec", mkpal((240, 210, 160), belly=(255, 246, 232)))},
                signature=("ember", "Ember Tail", mkpal((250, 150, 60), belly=(255, 236, 200)), "ember")),
    "koala": dict(name="Koala", ears="round", ear_r=1.45, tail=None, nose="dog", scale=(1.02, 1.0), egg=(180, 180, 190), special="eucalyptus",
                  coats={"grey": ("Grey", mkpal((170, 170, 180), belly=(232, 232, 236), dark=(150, 150, 162))),
                         "smoky": ("Smoky", mkpal((120, 118, 130), belly=(200, 198, 206), dark=(100, 98, 110))),
                         "cream": ("Cream", mkpal((222, 214, 200), belly=(250, 246, 238), dark=(200, 190, 176)))},
                  signature=("silvermist", "Silver Mist", mkpal((214, 226, 240), belly=(246, 250, 255), dark=(190, 206, 230)), "frost")),
    "otter": dict(name="Otter", ears="nubs", tail="cat", nose="dog", mask=True, egg=(170, 120, 90), special="oyster",
                  coats={"river": ("River", mkpal((150, 104, 74), belly=(236, 210, 180))),
                         "sea": ("Sea", mkpal((120, 96, 84), belly=(226, 214, 200))),
                         "golden": ("Golden", mkpal((200, 150, 96), belly=(250, 232, 200)))},
                  signature=("rivergem", "River Gem", mkpal((110, 190, 200), belly=(220, 246, 250)), "shimmer")),
    "sloth": dict(name="Sloth", ears=None, tail=None, nose="dog", mask=True, bandit=True, scale=(1.0, 1.04), egg=(170, 150, 120), special="banana",
                  coats={"brown": ("Brown", mkpal((170, 140, 110), belly=(236, 222, 200), bandit=(110, 84, 64))),
                         "grey": ("Grey", mkpal((166, 160, 150), belly=(230, 226, 218), bandit=(100, 94, 88))),
                         "cream": ("Cream", mkpal((216, 200, 170), belly=(250, 244, 230), bandit=(150, 126, 96)))},
                  signature=("mossy", "Mossy", mkpal((140, 170, 110), belly=(220, 236, 200), bandit=(90, 110, 60)), "spots")),
    "griffin": dict(name="Griffin", ears="feather", tail="cat", wings="dragon", nose="beak", egg=(240, 200, 120), special="drumstick",
                    coats={"golden": ("Golden", mkpal((230, 180, 90), belly=(255, 240, 210), wing=(150, 110, 70))),
                           "storm": ("Storm", mkpal((150, 150, 170), belly=(236, 236, 244), wing=(90, 90, 120))),
                           "dusk": ("Dusk", mkpal((180, 120, 90), belly=(246, 220, 200), wing=(110, 70, 60)))},
                    signature=("goldensun", "Golden Sun", mkpal((255, 210, 90), belly=(255, 250, 220), wing=(255, 160, 60)), "ember")),
    "kitsune": dict(name="Kitsune", ears="cat", tail="ninetails", nose="cat", mask=True, egg=(250, 236, 240), special="oden",
                    coats={"snow": ("Snow", mkpal((250, 246, 246), belly=(255, 255, 255), shade=(226, 214, 222)), "glow"),
                           "sunset": ("Sunset", mkpal((250, 170, 110), belly=(255, 236, 214)), "glow"),
                           "night": ("Night", mkpal((80, 76, 120), belly=(170, 166, 210)), "glow")},
                    signature=("spiritflame", "Spirit Flame", mkpal((200, 220, 255), belly=(246, 250, 255)), "aurora")),
    # ---------- year 2 (2028) seasonal pets ----------
    "arctichare": dict(name="Arctic Hare", ears="long", tail="puff", nose="bunny", egg=(236, 240, 246), special="pear",
                       coats={"snowshoe": ("Snowshoe", mkpal((248, 250, 252), belly=(255, 255, 255), shade=(214, 222, 234))),
                              "silver": ("Silver", mkpal((206, 210, 222), belly=(240, 242, 248))),
                              "tundra": ("Tundra", mkpal((176, 160, 146), belly=(236, 228, 220)))},
                       signature=("northernlights", "Northern Lights", mkpal((214, 240, 236), belly=(246, 255, 252), shade=(170, 210, 214)), "aurora")),
    "frostsprite": dict(name="Frost Sprite", ears="petal", tail=None, wings="fairy", egg=(200, 230, 250), special="frosttea",
                        coats={"icicle": ("Icicle", mkpal((200, 232, 252), wing=(240, 252, 255)), "frost"),
                               "snowdrop": ("Snowdrop", mkpal((240, 244, 255), wing=(214, 236, 255), shade=(206, 214, 238)), "frost"),
                               "glacier": ("Glacier", mkpal((140, 200, 230), wing=(220, 246, 255)), "frost")},
                        signature=("diamonddust", "Diamond Dust", mkpal((226, 236, 255), wing=(255, 255, 255)), "crystal")),
    "honeybear": dict(name="Honey Bear", ears="round", tail="tiny", nose="dog", egg=(230, 180, 90), special="waffle",
                      coats={"honey": ("Honey", mkpal((226, 168, 80), belly=(250, 222, 160), dark=(190, 130, 60))),
                             "cinnamon": ("Cinnamon", mkpal((176, 110, 70), belly=(236, 200, 160), dark=(140, 84, 50))),
                             "cream": ("Cream", mkpal((246, 226, 190), belly=(255, 246, 226), dark=(214, 186, 140)))},
                      signature=("sweetheart", "Sweetheart Honey", mkpal((250, 200, 120), belly=(255, 236, 190), dark=(226, 150, 90)), "hearts")),
    "lovebug": dict(name="Lovebug", ears="antenna", antenna_tip=(236, 70, 110), tail=None, nose=None, scale=(1.08, 0.9), egg=(255, 170, 190), special="cake",
                    coats={"pink": ("Pink", mkpal((255, 150, 180), belly=(255, 200, 216)), "hearts"),
                           "lavender": ("Lavender", mkpal((206, 170, 240), belly=(230, 210, 250)), "hearts"),
                           "cherry": ("Cherry", mkpal((230, 70, 90), belly=(250, 140, 150), spot=(255, 220, 230)), "hearts")},
                    signature=("cupid", "Cupid", mkpal((255, 236, 244), belly=(255, 250, 252)), "shimmer")),
    "luckycat": dict(name="Lucky Cat", ears="cat", tail="cat", nose="cat", egg=(250, 240, 220), special="onigiri",
                     coats={"fortune": ("Fortune", mkpal((252, 248, 240), belly=(255, 255, 255), shade=(226, 220, 210)), "patches"),
                            "golden": ("Golden", mkpal((246, 206, 90), belly=(255, 236, 170))),
                            "lucky": ("Lucky Black", mkpal((70, 64, 76), belly=(130, 120, 136)))},
                     signature=("luckygold", "Lucky Gold", mkpal((250, 220, 120), belly=(255, 246, 200)), "shimmer")),
    "cloversnail": dict(name="Clover Snail", ears="antenna", antenna_tip=(80, 160, 90), tail=None, nose=None, feet=False, snailshell=True, scale=(1.15, 0.78), egg=(170, 220, 150), special="sprout",
                        coats={"garden": ("Garden", mkpal((176, 222, 150), belly=(220, 244, 200), shell=(110, 180, 100))),
                               "mossy": ("Mossy", mkpal((150, 186, 120), belly=(206, 226, 180), shell=(160, 120, 80))),
                               "sunny": ("Sunny", mkpal((240, 226, 150), belly=(255, 246, 210), shell=(90, 170, 110)))},
                        signature=("fourleafshell", "Four-Leaf Shell", mkpal((200, 236, 180), belly=(236, 252, 226), shell=(250, 200, 80)), "flowers")),
    "duckling": dict(name="Duckling", ears=None, tail=None, wings="flipper", nose="beak", feet_color=(246, 150, 60), scale=(0.96, 0.92), egg=(240, 246, 220), special="bread",
                     coats={"sunny": ("Sunny", mkpal((255, 226, 100), belly=(255, 244, 180))),
                            "mallard": ("Mallard", mkpal((150, 120, 90), belly=(226, 206, 170))),
                            "snowy": ("Snowy", mkpal((250, 250, 246), belly=(255, 255, 255), shade=(224, 224, 214)))},
                     signature=("puddle", "Puddle Splash", mkpal((255, 236, 120), belly=(255, 250, 200), spot=(120, 190, 250)), "spots")),
    "fawn": dict(name="Spring Fawn", ears="tri", tail="puff", nose="dog", egg=(214, 170, 120), special="leaves",
                 coats={"spotted": ("Spotted", mkpal((200, 140, 90), belly=(246, 226, 200), spot=(252, 240, 224)), "spots"),
                        "dapple": ("Dapple", mkpal((176, 166, 156), belly=(236, 232, 226), spot=(244, 240, 236)), "spots"),
                        "golden": ("Golden", mkpal((230, 180, 100), belly=(255, 236, 200), spot=(255, 246, 226)), "spots")},
                 signature=("blossom", "Cherry Blossom", mkpal((250, 210, 220), belly=(255, 240, 244)), "flowers")),
    "dragonfly": dict(name="Dragonfly", ears="antenna", antenna_tip=(40, 90, 100), tail=None, wings="fairy", nose=None, scale=(0.9, 0.9), egg=(150, 220, 220), special="kiwi",
                      coats={"emerald": ("Emerald", mkpal((80, 196, 150), wing=(220, 250, 240))),
                             "sapphire": ("Sapphire", mkpal((90, 150, 230), wing=(220, 236, 255))),
                             "ruby": ("Ruby", mkpal((230, 90, 100), wing=(255, 226, 230)))},
                      signature=("rainbowwing", "Rainbow Wing", mkpal((200, 240, 240), wing=(255, 255, 255)), "rainbow")),
    "frog": dict(name="Pond Frog", ears="nubs", tail=None, nose=None, scale=(1.18, 0.84), egg=(150, 210, 120), special="watermelon",
                 coats={"green": ("Green", mkpal((120, 196, 100), belly=(214, 240, 190), spot=(80, 150, 70)), "spots"),
                        "treefrog": ("Tree Frog", mkpal((150, 220, 90), belly=(240, 250, 220), spot=(240, 120, 60))),
                        "blue": ("Blue Dart", mkpal((90, 150, 230), belly=(200, 226, 255), spot=(40, 50, 70)), "spots")},
                 signature=("pondgem", "Pond Gem", mkpal((140, 220, 210), belly=(230, 252, 250)), "shimmer")),
    "dolphin": dict(name="Dolphin", ears=None, tail="dragon", wings="flipper", crest=True, nose=None, scale=(1.08, 0.9), egg=(170, 200, 230), special="sushi",
                    coats={"ocean": ("Ocean", mkpal((110, 160, 210), belly=(226, 238, 250), wing=(90, 136, 186))),
                           "pink": ("River Pink", mkpal((240, 170, 190), belly=(255, 226, 234), wing=(214, 140, 164))),
                           "grey": ("Grey", mkpal((160, 168, 180), belly=(232, 236, 240), wing=(134, 142, 156)))},
                    signature=("starlight", "Starlight", mkpal((60, 80, 140), belly=(170, 196, 240), wing=(44, 60, 110)), "stars")),
    "crab": dict(name="Crab", ears="antenna", antenna_tip=(40, 30, 40), tail=None, wings="flipper", nose=None, scale=(1.25, 0.78), egg=(250, 160, 130), special="shrimptempura",
                 coats={"red": ("Red", mkpal((230, 90, 70), belly=(250, 170, 150))),
                        "hermit": ("Hermit", mkpal((246, 150, 80), belly=(255, 210, 170))),
                        "blue": ("Blue Crab", mkpal((90, 140, 210), belly=(200, 220, 250)))},
                 signature=("pearl", "Pearl", mkpal((250, 236, 240), belly=(255, 250, 252), shade=(226, 210, 222)), "shimmer")),
    "raccoon": dict(name="Raccoon", ears="cat", tail="fluffy", nose="dog", bandit=True, egg=(150, 146, 150), special="taco",
                    coats={"classic": ("Classic", mkpal((150, 146, 152), belly=(226, 222, 226), bandit=(60, 56, 64))),
                           "cinnamon": ("Cinnamon", mkpal((186, 136, 100), belly=(240, 214, 190), bandit=(96, 66, 50))),
                           "silver": ("Silver", mkpal((206, 206, 214), belly=(246, 246, 250), bandit=(110, 110, 124)))},
                    signature=("midnight", "Midnight Bandit", mkpal((70, 70, 110), belly=(140, 140, 190), bandit=(30, 30, 50)), "stars")),
    "chipmunk": dict(name="Chipmunk", ears="round", tail="fluffy", nose="bunny", scale=(0.92, 0.94), egg=(210, 150, 100), special="pretzel",
                     coats={"classic": ("Classic", mkpal((206, 140, 86), belly=(250, 232, 206), dark=(170, 110, 66)), "chipstripe"),
                            "golden": ("Golden", mkpal((230, 180, 100), belly=(255, 240, 214), dark=(196, 146, 80)), "chipstripe"),
                            "grey": ("Grey", mkpal((170, 160, 156), belly=(240, 236, 232), dark=(136, 126, 122)), "chipstripe")},
                     signature=("autumngold", "Autumn Gold", mkpal((240, 170, 70), belly=(255, 236, 190), dark=(214, 120, 50), stripe=(170, 70, 40)), "chipstripe")),
    "ghostpup": dict(name="Ghost Pup", ears="flop", tail="fluffy", nose="dog", egg=(236, 236, 250), special="swirlcake",
                     coats={"ghostly": ("Ghostly", mkpal((244, 244, 252), belly=(255, 255, 255), shade=(214, 216, 236), ear=(220, 222, 240))),
                            "misty": ("Misty Blue", mkpal((214, 230, 250), belly=(240, 248, 255), ear=(190, 210, 240))),
                            "lavender": ("Lavender Mist", mkpal((226, 214, 250), belly=(246, 240, 255), ear=(206, 190, 240)))},
                     signature=("glowdark", "Glow-in-the-Dark", mkpal((200, 250, 200), belly=(236, 255, 236), ear=(160, 236, 160)), "glow")),
    "cornlet": dict(name="Cornlet", ears="feather", tail=None, nose=None, crest=True, scale=(0.92, 1.08), egg=(250, 220, 110), special="butter",
                    coats={"sweet": ("Sweet Corn", mkpal((250, 214, 90), belly=(255, 236, 160), wing=(120, 180, 80)), "kernels"),
                           "popcorn": ("Popcorn", mkpal((252, 246, 226), belly=(255, 255, 246), wing=(150, 196, 110), shade=(230, 220, 190)), "kernels"),
                           "blue": ("Blue Corn", mkpal((110, 120, 200), belly=(180, 186, 240), wing=(120, 170, 90)), "kernels")},
                    signature=("candycorn", "Candy Corn", mkpal((255, 220, 90), belly=(255, 255, 255), wing=(120, 180, 80), stripe=(250, 140, 50)), "stripes")),
    "harvestmouse": dict(name="Harvest Mouse", ears="round", tail="cat", nose="bunny", scale=(0.88, 0.88), egg=(230, 190, 130), special="cheese",
                         coats={"wheat": ("Wheat", mkpal((222, 170, 100), belly=(252, 236, 210), dark=(236, 170, 170))),
                                "cocoa": ("Cocoa", mkpal((150, 110, 86), belly=(226, 206, 190), dark=(220, 160, 160))),
                                "snow": ("Snow", mkpal((246, 244, 240), belly=(255, 255, 255), dark=(250, 190, 200), shade=(222, 218, 212)))},
                         signature=("harvestmoon", "Harvest Moon", mkpal((250, 210, 120), belly=(255, 240, 200), dark=(255, 190, 170)), "glow")),
    "moosecalf": dict(name="Moose Calf", ears="flop", tail="tiny", nose="dog", scale=(1.04, 1.04), egg=(170, 130, 100), special="potato",
                      coats={"brown": ("Brown", mkpal((150, 104, 74), belly=(214, 180, 150))),
                             "chocolate": ("Dark Chocolate", mkpal((110, 76, 60), belly=(180, 150, 130))),
                             "tawny": ("Tawny", mkpal((196, 150, 100), belly=(240, 214, 180)))},
                      signature=("maple", "Maple Leaf", mkpal((214, 120, 70), belly=(250, 210, 170)), "flowers")),
    # Magical (everyday) pet with an iridescent signature coat
    "unicorn": dict(name="Unicorn", ears="horse", tail="fluffy", nose="bunny", unihorn=True, egg=(250, 220, 240), special="mochi",
                    coats={"snow": ("Snow", mkpal((252, 250, 255), belly=(255, 255, 255), shade=(226, 228, 238), hi=(255, 255, 255), mane=((255, 170, 200), (190, 170, 255), (160, 220, 250)))),
                           "lilac": ("Lilac", mkpal((226, 206, 250), belly=(246, 238, 255), shade=(196, 176, 228), mane=((255, 230, 140), (255, 180, 210), (255, 255, 255)))),
                           "peach": ("Peach", mkpal((255, 220, 200), belly=(255, 242, 232), shade=(236, 190, 170), mane=((170, 220, 190), (150, 200, 250), (255, 250, 240))))},
                    signature=("iridescent", "Iridescent", mkpal((246, 244, 255), belly=(255, 255, 255), shade=(214, 220, 236), hi=(255, 255, 255), mane=((180, 240, 255), (255, 190, 240), (210, 190, 255), (255, 240, 190))), "iridescent")),
    # September 2027: Back to School
    "bookworm": dict(name="Bookworm", ears=None, tail=None, nose=None, glasses=True, feet=False, scale=(1.18, 0.82), egg=(150, 210, 120), special="greenapple",
                     coats={"apple": ("Apple Green", mkpal((150, 214, 110), belly=(226, 244, 190))),
                            "bubblegum": ("Bubblegum", mkpal((250, 170, 200), belly=(255, 226, 236))),
                            "sky": ("Sky Blue", mkpal((140, 196, 240), belly=(220, 238, 252)))},
                     signature=("library", "Library Stars", mkpal((96, 80, 150), belly=(200, 190, 236)), "stars")),
    # Classroom pets: only with the Classroom membership
    "ferret": dict(name="Ferret", ears="round", tail="cat", nose="dog", bandit=True, scale=(1.2, 0.84), egg=(200, 170, 140), special="sandwich",
                   coats={"sable": ("Sable", mkpal((176, 136, 104), belly=(244, 226, 200), bandit=(140, 104, 80))),
                          "champagne": ("Champagne", mkpal((226, 200, 164), belly=(252, 242, 226), bandit=(200, 170, 136))),
                          "snow": ("Snow", mkpal((246, 244, 238), belly=(255, 255, 255), shade=(222, 218, 210), bandit=(230, 218, 214)))},
                   signature=("starstripe", "Starry Stripe", mkpal((120, 100, 160), belly=(210, 200, 240), bandit=(98, 80, 138)), "stars")),
    "owlet": dict(name="Professor Owlet", ears="tri", tail=None, wings="flipper", nose="owlbeak", glasses=True, glass_col=(52, 36, 56), beak=((240, 176, 60), (200, 130, 40)), egg=(176, 140, 104), special="juicebox",
                  coats={"tawny": ("Tawny", mkpal((196, 150, 104), belly=(250, 236, 214)), "owlspots"),
                         "slate": ("Slate", mkpal((140, 150, 176), belly=(226, 232, 244)), "owlspots"),
                         "cocoa": ("Cocoa", mkpal((150, 110, 90), belly=(232, 214, 196)))},
                  signature=("chalkdust", "Chalk Dust", mkpal((82, 124, 98), belly=(222, 240, 228)), "stars")),
    "crayonsaur": dict(name="Crayonsaur", ears="nubs", tail="dragon", nose=None, spikes=True, egg=(250, 160, 90), special="pizza",
                       coats={"red": ("Red Crayon", mkpal((236, 96, 90), belly=(255, 222, 204), spike=(250, 200, 80))),
                              "blue": ("Blue Crayon", mkpal((96, 150, 236), belly=(222, 234, 255), spike=(255, 210, 90))),
                              "green": ("Green Crayon", mkpal((110, 196, 110), belly=(230, 248, 214), spike=(250, 150, 70)))},
                       signature=("rainbowbox", "Rainbow Box", mkpal((250, 240, 230), belly=(255, 255, 255), spike=(240, 120, 160)), "rainbow")),
    "hedgehog": dict(name="Hedgehog", ears="nubs", tail=None, nose="dog", spikes=True, mask=True, egg=(170, 130, 100), special="sweetpotato",
                     coats={"chestnut": ("Chestnut", mkpal((214, 176, 140), belly=(246, 226, 200), spike=(120, 86, 64))),
                            "cream": ("Cream", mkpal((244, 226, 200), belly=(255, 246, 232), spike=(210, 186, 156))),
                            "saltpepper": ("Salt & Pepper", mkpal((210, 200, 196), belly=(244, 240, 236), spike=(90, 86, 92)))},
                     signature=("autumn", "Autumn Leaves", mkpal((240, 200, 150), belly=(255, 236, 206), spike=(220, 90, 50)), "flowers")),
    # October 2027: Halloween
    "batling": dict(name="Batling", ears="cat", tail=None, wings="dragon", nose=None, egg=(110, 90, 130), special="peach",
                    coats={"midnight": ("Midnight", mkpal((110, 96, 150), belly=(176, 164, 206), wing=(80, 66, 118))),
                           "cocoa": ("Cocoa", mkpal((150, 110, 90), belly=(214, 184, 160), wing=(110, 76, 60))),
                           "ghost": ("Ghost", mkpal((236, 234, 246), belly=(255, 255, 255), wing=(200, 196, 220)))},
                    signature=("starry", "Starry Night", mkpal((50, 46, 90), belly=(110, 104, 170), wing=(36, 32, 70)), "stars")),
    "pumpkit": dict(name="Pumpkit", ears="cat", tail="cat", nose="cat", crest=True, egg=(250, 150, 60), special="pumpkinpie",
                    coats={"pumpkin": ("Pumpkin", mkpal((250, 150, 56), belly=(255, 206, 140), wing=(90, 160, 70)), "ribs"),
                           "ghostgourd": ("Ghost Gourd", mkpal((246, 240, 226), belly=(255, 255, 250), wing=(110, 150, 90)), "ribs"),
                           "greengourd": ("Green Gourd", mkpal((150, 190, 100), belly=(214, 236, 170), wing=(100, 120, 60)), "ribs")},
                    signature=("lantern", "Jack-o'-Lantern", mkpal((250, 120, 40), belly=(255, 220, 120), wing=(70, 120, 60)), "glow")),
    # November 2027: Harvest
    "turkeychick": dict(name="Turkey Chick", ears=None, tail=None, wings="flipper", nose="beak", fan=True, feet_color=(246, 150, 60), egg=(200, 160, 120), special="grain",
                        coats={"bronze": ("Bronze", mkpal((176, 120, 80), belly=(236, 206, 170))),
                               "heritage": ("Heritage", mkpal((150, 110, 100), belly=(226, 204, 196), fan=((120, 80, 70), (236, 230, 220), (90, 60, 56)))),
                               "snowy": ("Snowy", mkpal((244, 240, 236), belly=(255, 255, 255), fan=((236, 232, 226), (210, 200, 190), (255, 255, 255))))},
                        signature=("harvestrainbow", "Harvest Rainbow", mkpal((236, 200, 150), belly=(255, 236, 210), fan=((240, 90, 70), (250, 190, 60), (90, 170, 90), (90, 140, 230), (170, 110, 220))), "spots")),
    "redsquirrel": dict(name="Red Squirrel", ears="tri", tail="fluffy", nose="bunny", egg=(210, 120, 70), special="peanuts",
                        coats={"red": ("Red", mkpal((214, 110, 60), belly=(250, 226, 200))),
                               "grey": ("Grey", mkpal((160, 156, 160), belly=(236, 234, 236))),
                               "black": ("Black", mkpal((76, 70, 76), belly=(150, 140, 146)))},
                        signature=("acorn", "Acorn Gold", mkpal((236, 186, 80), belly=(255, 240, 200), spot=(170, 110, 50)), "spots")),
    # December 2027: Holiday, year 2
    "polarbear": dict(name="Polar Bear", ears="round", tail="tiny", nose="dog", egg=(230, 240, 248), special="icecubes",
                      coats={"snowy": ("Snowy", mkpal((246, 248, 252), belly=(255, 255, 255), dark=(206, 214, 226))),
                             "cream": ("Cream", mkpal((246, 236, 214), belly=(255, 250, 238), dark=(220, 204, 176))),
                             "iceblue": ("Ice Blue", mkpal((214, 234, 250), belly=(246, 252, 255), dark=(170, 200, 230)))},
                      signature=("aurora", "Aurora", mkpal((200, 236, 230), belly=(240, 252, 250), dark=(150, 200, 210)), "aurora")),
    "gingerpup": dict(name="Gingerbread Pup", ears="flop", tail="fluffy", nose="dog", egg=(200, 130, 80), special="cupcake",
                      coats={"ginger": ("Gingerbread", mkpal((196, 124, 74), ear=(160, 96, 56)), "icing"),
                             "sugar": ("Sugar Cookie", mkpal((244, 216, 170), ear=(214, 180, 130), gum=(120, 190, 240)), "icing"),
                             "choc": ("Chocolate Chip", mkpal((140, 92, 66), ear=(106, 66, 46), gum=(120, 200, 120)), "icing")},
                      signature=("candycane", "Candy Cane", mkpal((250, 240, 240), ear=(230, 70, 80)), "candy")),
    # Spring, year 1 (third pet)
    "phoenix": dict(name="Phoenix", ears="feather", tail="dragon", wings="dragon", nose="beak", egg=(250, 140, 60), special="fireberry",
                    coats={"ember": ("Ember", mkpal((240, 96, 56), belly=(255, 214, 110), wing=(250, 160, 60)), "ember"),
                           "sunfire": ("Sunfire", mkpal((252, 190, 60), belly=(255, 240, 170), wing=(250, 120, 50)), "ember"),
                           "bluefire": ("Blue Flame", mkpal((80, 150, 240), belly=(200, 236, 255), wing=(140, 210, 255)), "ember")},
                    signature=("starfire", "Starfire", mkpal((120, 60, 160), belly=(255, 210, 120), wing=(255, 150, 80)), "stars")),
    # Summer, year 1 (third pet)
    "nessie": dict(name="Nessie", ears="nubs", tail="dragon", wings="flipper", crest=True, nose=None, scale=(1.1, 0.95), egg=(110, 180, 170), special="minnows",
                   coats={"loch": ("Loch", mkpal((92, 170, 160), belly=(214, 236, 214), wing=(70, 140, 130), spot=(150, 214, 196)), "spots"),
                          "heather": ("Heather", mkpal((170, 140, 200), belly=(236, 226, 246), wing=(130, 100, 170), spot=(210, 190, 236)), "spots"),
                          "peat": ("Peat", mkpal((140, 120, 96), belly=(226, 212, 186), wing=(110, 90, 70), spot=(186, 166, 140)), "spots")},
                   signature=("misty", "Misty Moonlight", mkpal((60, 80, 130), belly=(170, 200, 230), wing=(46, 60, 104)), "stars")),
    # Harvest, year 1 (third pet)
    "sasquatch": dict(name="Sasquatch", ears="round", tail=None, nose="dog", curly=True, mask=True, scale=(1.0, 1.08), egg=(150, 110, 80), special="chestnut",
                      coats={"forest": ("Forest", mkpal((140, 96, 66), belly=(214, 180, 150), dark=(110, 72, 50))),
                             "silver": ("Silverback", mkpal((150, 146, 150), belly=(214, 210, 210), dark=(110, 106, 112))),
                             "rusty": ("Rusty", mkpal((186, 104, 60), belly=(236, 190, 150), dark=(140, 76, 44)))},
                      signature=("mossy", "Mossback", mkpal((120, 150, 90), belly=(206, 220, 170), dark=(86, 110, 60), spot=(80, 140, 70)), "spots")),
    # March 1-19, year 1: Lucky Days
    "ladybug": dict(name="Lucky Ladybug", ears="antenna", antenna_tip=(52, 40, 48), tail=None, nose=None, scale=(1.08, 0.9), egg=(236, 90, 80), special="clover",
                    coats={"ruby": ("Ruby", mkpal((228, 64, 60), belly=(244, 110, 100)), "ladybug"),
                           "sunny": ("Sunny", mkpal((250, 196, 60), belly=(255, 222, 120)), "ladybug"),
                           "coral": ("Coral", mkpal((250, 140, 110), belly=(255, 186, 160)), "ladybug")},
                    signature=("fourleaf", "Four-Leaf", mkpal((96, 196, 110), belly=(170, 230, 170), spot=(34, 110, 60)), "ladybug")),
    "cloversprite": dict(name="Clover Sprite", ears="petal", tail=None, wings="fairy", egg=(150, 220, 140), special="lollipop",
                         coats={"meadow": ("Meadow", mkpal((150, 214, 130), wing=(220, 250, 210))),
                                "mint": ("Mint", mkpal((150, 226, 200), wing=(230, 255, 245))),
                                "moss": ("Mossy", mkpal((118, 170, 96), wing=(214, 236, 180)))},
                         signature=("potofgold", "Pot of Gold", mkpal((250, 214, 90), belly=(255, 240, 170), wing=(255, 255, 255)), "rainbow")),
    # March 20 - April, year 1: Spring
    "lamb": dict(name="Lamb", ears="flop", tail="puff", nose="bunny", curly=True, egg=(240, 236, 228), special="dandelion",
                 coats={"cream": ("Cream", mkpal((248, 242, 230), ear=(232, 196, 180))),
                        "blackface": ("Black Face", mkpal((244, 240, 234), ear=(70, 62, 70))),
                        "cocoa": ("Cocoa", mkpal((196, 156, 128), ear=(140, 100, 80)))},
                 signature=("cottoncandy", "Cotton Candy", mkpal((250, 206, 232), belly=(214, 236, 255), ear=(180, 214, 255)), "shimmer")),
    "chick": dict(name="Chick", ears=None, tail=None, wings="flipper", nose="beak", feet_color=(246, 150, 60), scale=(0.94, 0.94), egg=(255, 236, 150), special="corn",
                  coats={"sunny": ("Sunny", mkpal((255, 222, 92), belly=(255, 240, 170))),
                         "brownie": ("Brownie", mkpal((200, 150, 96), belly=(240, 214, 170))),
                         "silkie": ("Silkie", mkpal((250, 248, 244), belly=(255, 255, 255)))},
                  signature=("easter", "Easter Egg", mkpal((190, 226, 250), belly=(255, 236, 248), spot=(255, 170, 210)), "spots")),
    # May - mid June, year 1: Garden
    "bumblebee": dict(name="Bumblebee", ears="antenna", antenna_tip=(60, 46, 52), tail=None, wings="fairy", nose=None, egg=(250, 210, 80), special="sunflower",
                      coats={"buzzy": ("Buzzy", mkpal((252, 206, 64), wing=(230, 246, 255)), "stripes"),
                             "honey": ("Honey", mkpal((244, 160, 60), wing=(240, 248, 255)), "stripes"),
                             "fuzzy": ("Fuzzy", mkpal((252, 234, 170), wing=(236, 246, 255), stripe=(150, 110, 80)), "stripes")},
                      signature=("royal", "Royal Bee", mkpal((176, 130, 232), wing=(255, 246, 200), stripe=(250, 210, 90)), "stripes")),
    "butterfly": dict(name="Butterfly", ears="antenna", antenna_tip=(66, 50, 60), tail=None, wings="moth", nose=None, scale=(0.86, 0.92), egg=(250, 180, 120), special="tulip",
                      coats={"monarch": ("Monarch", mkpal((255, 206, 150), belly=(255, 234, 204), wing=(250, 150, 50), spot=(70, 50, 60))),
                             "morpho": ("Morpho", mkpal((190, 214, 250), belly=(230, 240, 255), wing=(70, 150, 250), spot=(30, 60, 140))),
                             "sulphur": ("Sulphur", mkpal((255, 240, 180), belly=(255, 250, 226), wing=(250, 222, 80), spot=(230, 140, 60)))},
                      signature=("prism", "Prism", mkpal((240, 220, 250), wing=(255, 180, 220), spot=(120, 200, 255)), "rainbow")),
    # mid June - August, year 1: Summer
    "seaturtle": dict(name="Sea Turtle", ears=None, tail="tiny", wings="flipper", nose=None, scale=(1.1, 0.86), egg=(220, 226, 190), special="seaweed",
                      coats={"green": ("Green", mkpal((130, 186, 120), belly=(236, 230, 180), shell=(110, 150, 90), plate=(70, 104, 64)), "shell"),
                             "hawksbill": ("Hawksbill", mkpal((200, 160, 110), belly=(246, 232, 200), shell=(176, 116, 64), plate=(110, 70, 44)), "shell"),
                             "olive": ("Olive", mkpal((160, 170, 110), belly=(236, 232, 196), shell=(126, 140, 84), plate=(84, 96, 56)), "shell")},
                      signature=("reef", "Coral Reef", mkpal((120, 210, 220), belly=(246, 240, 214), shell=(250, 140, 150), plate=(200, 80, 110)), "shell")),
    "axolotl": dict(name="Axolotl", ears="gills", tail="dragon", nose=None, egg=(255, 200, 214), special="worms",
                    coats={"leucistic": ("Pink", mkpal((255, 206, 220), belly=(255, 232, 238), gill=(240, 100, 140))),
                           "wild": ("Wild", mkpal((120, 128, 100), belly=(170, 176, 140), gill=(90, 60, 80))),
                           "golden": ("Golden", mkpal((250, 214, 120), belly=(255, 236, 180), gill=(250, 150, 110)))},
                    signature=("galaxy", "Galaxy", mkpal((70, 60, 120), belly=(120, 110, 180), gill=(150, 220, 255)), "stars")),
    # February, year 1
    "lovebird": dict(name="Lovebird", ears=None, tail=None, wings="flipper", nose="beak", mask=True, egg=(170, 220, 150), special="rosepetal",
                     feet_color=(150, 150, 170),
                     coats={"peachface": ("Peach-faced", mkpal((120, 196, 104), belly=(255, 172, 140))),
                            "sky": ("Sky", mkpal((104, 170, 220), belly=(246, 240, 236))),
                            "sunrise": ("Sunrise", mkpal((248, 200, 80), belly=(255, 150, 110)))},
                     signature=("sweetheart", "Sweetheart", mkpal((250, 170, 196), belly=(255, 236, 240)), "hearts")),
    "heartbun": dict(name="Heart Bunny", ears="long", tail="puff", nose="bunny", egg=(255, 200, 214), special="chocolate",
                     coats={"cupid": ("Cupid", mkpal((255, 214, 226), belly=(255, 246, 248)), "hearts"),
                            "cocoa": ("Cocoa Heart", mkpal((176, 124, 98), belly=(244, 222, 204)), "hearts"),
                            "cloud": ("Cloud", mkpal((244, 240, 250), belly=(255, 255, 255)), "hearts")},
                     signature=("valentine", "Valentine", mkpal((226, 70, 104), belly=(255, 214, 224)), "stars")),
    # December, year 1
    "reindeer": dict(name="Reindeer", ears="antlers", tail="puff", nose="dog", egg=(196, 150, 110), special="carrot",
                     coats={"tundra": ("Tundra", mkpal((168, 118, 82), belly=(240, 226, 204), horn=(226, 196, 150))),
                            "frosted": ("Frosted", mkpal((206, 200, 196), belly=(250, 248, 244), horn=(236, 214, 178))),
                            "chestnut": ("Chestnut", mkpal((134, 86, 60), belly=(226, 204, 178), horn=(214, 182, 136)))},
                     signature=("snowflake", "Snowflake", mkpal((214, 228, 246), belly=(250, 252, 255), horn=(250, 240, 214)), "snowflakes")),
    # January, year 1 (an original snowman: scarf and carrot nose, no hat)
    "snowpal": dict(name="Franky", ears=None, tail=None, wings="sticks", nose="carrot", feet=False, scarf=True, buttons=True,
                    egg=(226, 236, 248), special="icecream",
                    coats={"classic": ("Red Scarf", mkpal((248, 250, 255), belly=(255, 255, 255), scarf=(220, 60, 70))),
                           "bluebell": ("Blue Scarf", mkpal((246, 249, 255), belly=(255, 255, 255), scarf=(70, 120, 220))),
                           "minty": ("Green Scarf", mkpal((246, 250, 248), belly=(255, 255, 255), scarf=(60, 160, 110)))},
                    signature=("glitter", "Glitter Snow", mkpal((236, 232, 255), belly=(250, 248, 255), scarf=(180, 120, 230)), "frost")),
})

RARE = {"blueberry": ("Blueberry", (88, 124, 238)), "strawberry": ("Rosy", (255, 108, 150)), "lemon": ("Sunny", (250, 204, 60))}

CUR = {"sp": SPECIES["puffling"], "pattern": None}

RAINBOW = [(255, 150, 150), (255, 196, 140), (255, 234, 146), (170, 228, 160), (160, 200, 255), (200, 170, 250)]
STAR = (255, 236, 150)
SPOT = (94, 64, 52)


def darker(c, k=0.85):
    return tuple(int(v * k) for v in c)


def seg_d(x, y, a, b):
    px, py = x + 0.5, y + 0.5
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1)))
    return ((px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2) ** 0.5


IRI_T = [0]   # frame counter for the iridescent shimmer


def creature(f, pal, stage, y_off=0, squash=0.0, eyes="open", mouth="smile",
             cheeks=True, extras=(), t=0, face_dx=0, dirt=False, lift=(0, 0)):
    sp, pat = CUR["sp"], CUR["pattern"]
    IRI_T[0] += 1
    st = STAGES[stage]
    scruffy = st.get("scruffy", False)
    if scruffy:
        pal = faded(pal)
    big = stage != "baby"
    scale = sp.get("scale", (1.0, 1.0))
    rx = st["rx"] * scale[0] + squash
    ry = st["ry"] * scale[1] - squash
    ground = st["ground"]
    cx = 16.0
    cy = ground - 1 - ry + y_off
    foot_y = ground - 0.5 + y_off
    ear_h = st["ear_h"]
    O = BASE["outline"]
    ears = sp.get("ears")

    # face geometry (needed early for panda patches and dog muzzle)
    eh = st["eye_h"]
    ey = int(round(cy - ry * 0.25)) - (1 if eh == 3 else 0)
    lx = int(cx) - st["eye_dx"] + face_dx
    rx_ = int(2 * cx - 1 - (lx - face_dx + 1)) + face_dx
    cy_row = ey + eh
    m = cy_row + (0 if eh == 2 else 1)
    c0, c1 = int(cx) - 1 + face_dx, int(cx) + face_dx

    # ---------- wings (behind the body) ----------
    wings = sp.get("wings")
    if wings:
        wm = [[False] * W for _ in range(H)]
        wp = [[None] * W for _ in range(H)]
        for y in range(H):
            for x in range(W):
                for s in (-1, 1):
                    X = x if s < 0 else 2 * cx - 1 - x   # mirror test into left-side coordinates
                    if wings == "dragon":
                        A = (cx - rx * 0.5, cy - ry * 0.55); B = (cx - rx - 4.0, cy - ry - 1.2)
                        C = (cx - rx - 3.2, cy + ry * 0.15); D = (cx - rx * 0.55, cy + ry * 0.15)
                        if in_tri(X, y, A, B, C) or in_tri(X, y, A, C, D):
                            wm[y][x] = True; wp[y][x] = "rib" if in_tri(X, y, (A[0], A[1] + 0.6), (B[0] + 0.6, B[1] + 1.4), (C[0] + 0.9, C[1] - 0.6)) and abs((X - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) < 4 else "wing"
                    elif wings == "sticks":
                        sh = (cx - rx + 1.0, cy + 0.5)
                        tip = (cx - rx - (3.0 if big else 2.5), cy - (3.5 if big else 3.0))
                        twig = ((sh[0] + tip[0]) / 2 - 0.5, (sh[1] + tip[1]) / 2 - 0.5)
                        if seg_d(X, y, sh, tip) < 0.75 or seg_d(X, y, twig, (twig[0] - 1.5, twig[1] - 2.5)) < 0.7:
                            wm[y][x] = True; wp[y][x] = "stick"
                    elif wings == "flipper":
                        if in_ell(X, y, cx - rx + 0.2, cy + ry * 0.12, 1.7 if big else 1.3, ry * 0.55):
                            wm[y][x] = True; wp[y][x] = "flip"
                    elif wings == "blur":
                        import math
                        a_ = math.radians(-38)
                        wx0, wy0 = cx - rx - (0.2 if big else 0.0), cy - ry * 1.0
                        A_, B_ = (4.4, 1.7) if big else (3.4, 1.4)
                        dx_, dy_ = X + 0.5 - wx0, y + 0.5 - wy0
                        u_ = dx_ * math.cos(a_) - dy_ * math.sin(a_)
                        v_ = dx_ * math.sin(a_) + dy_ * math.cos(a_)
                        if (u_ / A_) ** 2 + (v_ / B_) ** 2 <= 1:
                            wm[y][x] = True
                            wp[y][x] = "whi" if (x + 2 * y) % 4 == 0 else "blur"
                    elif wings == "moth":
                        ur = (4.0, 3.4) if big else (3.0, 2.6)
                        lr = (2.6, 2.2) if big else (2.0, 1.7)
                        ucx, ucy = cx - rx - 1.4, cy - ry * 0.45
                        if in_ell(X, y, ucx, ucy, *ur) or in_ell(X, y, cx - rx - 0.4, cy + ry * 0.3, *lr):
                            wm[y][x] = True
                            wp[y][x] = "eye" if in_ell(X, y, ucx - 0.3, ucy, 0.8, 0.8) else ("spot" if in_ell(X, y, ucx - 0.3, ucy, 1.7 if big else 1.2, 1.5 if big else 1.1) else "wing")
                    else:
                        ur = (3.4, 3.0) if big else (2.7, 2.4)
                        lr = (2.4, 2.0) if big else (2.0, 1.6)
                        if in_ell(X, y, cx - rx - 1.6, cy - ry * 0.55, *ur) or in_ell(X, y, cx - rx - 0.6, cy + ry * 0.2, *lr):
                            wm[y][x] = True
                            wp[y][x] = "whi" if in_ell(X, y, cx - rx - 2.4, cy - ry * 0.75, 1.0, 0.9) else "wing"
        wc = pal.get("wing", pal["shade"])
        wcol = {"whi": BASE["white"], "rib": darker(wc, 0.8), "flip": pal["shade"], "stick": (122, 86, 60), "blur": mix(pal["body"], (255, 255, 255), 0.55), "spot": pal.get("spot", darker(wc, 0.7)), "eye": mix(pal.get("spot", wc), (255, 255, 255), 0.55)}
        f.layer(wm, lambda x, y: wcol.get(wp[y][x], wc), O)

    # ---------- shapes ----------
    def tri_l(a, b, c):
        return (a, b, c), tuple((2 * cx - p[0], p[1]) for p in (a, b, c))

    front, back, inner = [], [], []   # (kind, predicate)
    if ears == "tri" or (scruffy and ears in ("tri", "cat")):
        if scruffy:
            lt = ((cx - rx * 0.75, cy - ry * 0.8), (cx - rx * 0.25, cy - ry * 1.0), (cx - rx - 3.0, cy - ry * 0.05))
        else:
            lt = ((cx - rx * 0.85, cy - ry * 0.35), (cx - rx * 0.2, cy - ry * 0.95), (cx - rx * 0.75, cy - ry - ear_h))
        for tt in tri_l(*lt):
            back.append(("ear", lambda x, y, tt=tt: in_tri(x, y, *tt)))
    elif ears == "horse":
        h_ = ear_h * (1.25 if big else 1.0)
        for s_ in (-1, 1):
            base_x = cx + s_ * rx * 0.42
            tt = ((base_x - s_ * 1.6, cy - ry * 0.78), (base_x + s_ * 1.2, cy - ry * 0.86), (base_x + s_ * 0.9, cy - ry - h_ - 1.0))
            ii = ((base_x - s_ * 0.6, cy - ry * 0.86), (base_x + s_ * 0.5, cy - ry * 0.9), (base_x + s_ * 0.6, cy - ry - h_ + 0.6))
            inner.append(lambda x, y, ii=ii: in_tri(x, y, *ii))
            back.append(("ear", lambda x, y, tt=tt: in_tri(x, y, *tt)))
    elif ears == "cat":
        lt = ((cx - rx * 0.88, cy - ry * 0.3), (cx - rx * 0.22, cy - ry * 0.92), (cx - rx * 0.72, cy - ry - ear_h * 1.35))
        g = ((lt[0][0] + lt[1][0] + lt[2][0]) / 3, (lt[0][1] + lt[1][1] + lt[2][1]) / 3 + 0.4)
        il = tuple((g[0] + (p[0] - g[0]) * 0.45, g[1] + (p[1] - g[1]) * 0.45) for p in lt)
        for tt, ii in zip(tri_l(*lt), tri_l(*il)):
            inner.append(lambda x, y, ii=ii: in_tri(x, y, *ii))
            back.append(("ear", lambda x, y, tt=tt: in_tri(x, y, *tt)))
    elif ears == "flop":
        er = (2.6, ry * 0.62) if big else (2.0, ry * 0.6)
        dy = 0.6 if scruffy else 0.0
        for s in (-1, 1):
            front.append(("earf", lambda x, y, s=s: in_ell(x, y, cx + s * (rx * 0.9), cy - ry * 0.12 + dy * ry, *er)))
    elif ears == "long":
        L = 5.0 if big else 4.0
        er = (1.8, L * 0.78) if big else (1.5, L * 0.78)
        for s in (-1, 1):
            ecx = cx + s * rx * 0.34 + (s * 1.5 if scruffy and s > 0 else 0)
            ecy = cy - ry - L * 0.5 + (2.5 if scruffy and s > 0 else 0)
            back.append(("ear", lambda x, y, a=ecx, b=ecy: in_ell(x, y, a, b, *er)))
            inner.append(lambda x, y, a=ecx, b=ecy: in_ell(x, y, a, b + 0.6, er[0] - 0.9, er[1] - 1.4))
    elif ears == "round":
        er_ = sp.get("ear_r", 1.0)
        r = (2.4 if big else 1.9) * er_
        ox = 0.68 + (er_ - 1) * 0.45
        for s in (-1, 1):
            back.append(("dark", lambda x, y, s=s: in_ell(x, y, cx + s * rx * ox, cy - ry * (0.78 - (er_ - 1) * 0.3), r, r)))
    elif ears == "horns":
        for tt in tri_l((cx - rx * 0.62, cy - ry * 0.62), (cx - rx * 0.3, cy - ry * 0.88), (cx - rx * 0.62, cy - ry - ear_h * 0.95)):
            back.append(("horn", lambda x, y, tt=tt: in_tri(x, y, *tt)))
    elif ears == "feather":
        for tt in tri_l((cx - 1.2, cy - ry * 0.85), (cx - rx * 0.8, cy - ry - ear_h * 1.05), (cx - rx * 0.3, cy - ry - ear_h * 1.5)):
            back.append(("feather", lambda x, y, tt=tt: in_tri(x, y, *tt)))
    elif ears == "antlers":
        h_ = ear_h * (1.7 if big else 1.4)
        for s_ in (-1, 1):
            base = (cx + s_ * rx * 0.42, cy - ry * 0.82)
            top = (cx + s_ * rx * 0.78, cy - ry - h_)
            mid = ((base[0] + top[0]) / 2, (base[1] + top[1]) / 2)
            tine1 = (mid[0] + s_ * 2.2, mid[1] - 1.2)
            tine2 = (mid[0] - s_ * 1.6, mid[1] - 2.4)
            back.append(("horn", lambda x, y, b=base, t=top, m_=mid, t1=tine1, t2=tine2:
                         seg_d(x, y, b, t) < 0.8 or seg_d(x, y, m_, t1) < 0.7 or seg_d(x, y, m_, t2) < 0.7))
            back.append(("ear", lambda x, y, s_=s_: in_ell(x, y, cx + s_ * rx * 0.9, cy - ry * 0.45, 1.8 if big else 1.4, 1.0)))
    elif ears == "gills":
        for s_ in (-1, 1):
            for k, (dx, dy) in enumerate(((2.6, -2.2), (3.2, 0.0), (2.6, 2.2))):
                a = (cx + s_ * rx * 0.85, cy - ry * 0.35 + (k - 1) * 1.6)
                b = (a[0] + s_ * dx * (1.0 if big else 0.75), a[1] + dy * (0.6 if big else 0.45) - 1.2)
                back.append(("gill", lambda x, y, a=a, b=b: seg_d(x, y, a, b) < 0.85))
    elif ears == "petal":
        er = (1.6, 1.2) if big else (1.3, 1.0)
        for s_ in (-1, 1):
            back.append(("inner", lambda x, y, s_=s_: in_ell(x, y, cx + s_ * rx * 0.55, cy - ry * 0.9, *er)))
    elif ears == "nubs":
        r = 1.6 if big else 1.25
        for s_ in (-1, 1):
            back.append(("ear", lambda x, y, s_=s_: in_ell(x, y, cx + s_ * rx * 0.62, cy - ry * 0.8, r, r)))
    if sp.get("moss"):
        if pal.get("crystal"):
            for (a, h) in ((-2.4, 2.6), (0.0, 3.8), (2.2, 2.2)):
                back.append(("moss", lambda x, y, a=a, h=h: in_tri(x, y, (cx + a - 1.3, cy - ry + 1.0), (cx + a + 1.3, cy - ry + 1.0), (cx + a, cy - ry - h))))
        else:
            for (a, b, r) in ((-2.5, 0.3, 1.6), (0.0, -0.3, 1.9), (2.3, 0.4, 1.5)):
                back.append(("moss", lambda x, y, a=a, b=b, r=r: in_ell(x, y, cx + a, cy - ry + b, r, r * 0.9)))
    if sp.get("crest"):
        back.append(("crest", lambda x, y: in_tri(x, y, (cx - 1.6, cy - ry + 0.8), (cx + 1.6, cy - ry + 0.8), (cx, cy - ry - 2.4))))

    if sp.get("cap"):
        front.append(("cap", lambda x, y: in_ell(x, y, cx, cy - ry * 0.62, rx * 1.18, ry * 0.62) and y + 0.5 < cy - ry * 0.32))
    if sp.get("lionmane"):
        back.append(("lionmane", lambda x, y: in_ell(x, y, cx, cy - ry * 0.2, rx + (2.6 if big else 1.8), ry + (1.6 if big else 1.1)) and y + 0.5 < cy + ry * 0.55))
    if sp.get("tentacles"):
        import math as _m
        for k_ in range(5):
            x0 = cx + (k_ - 2) * rx * 0.36
            back.append(("tentacle", lambda x, y, x0=x0, k_=k_: cy + ry * 0.5 < y + 0.5 < cy + ry + (6 if big else 4) and abs(x + 0.5 - (x0 + _m.sin((y + 0.5) * 0.9 + k_ * 1.7 + t * 1.3) * 0.9)) < 0.62))
    if sp.get("mane") and not sp.get("unihorn"):
        front.append(("mane", lambda x, y: in_ell(x, y, cx - rx * 0.2, cy - ry * 0.88, rx * 0.5, ry * 0.26)))
        front.append(("mane", lambda x, y: in_ell(x, y, cx - rx * 0.86, cy - ry * 0.42, 1.8 if big else 1.3, ry * 0.42)))
        back.append(("mane", lambda x, y: in_ell(x, y, cx - rx * 0.95, cy - ry * 0.1, 2.4 if big else 1.8, ry * 0.55)))
    if sp.get("unihorn"):
        hb = cy - ry * 0.86
        back.append(("unihorn", lambda x, y: in_tri(x, y, (cx - 2.0, hb + 1.5), (cx + 2.0, hb + 1.5), (cx + 0.4, hb - (8.0 if big else 5.5)))))
        # a striped fringe over the forehead and a lock down the side, drawn in front of the head
        front.append(("mane", lambda x, y: in_ell(x, y, cx - rx * 0.2, cy - ry * 0.88, rx * 0.5, ry * 0.26)))
        front.append(("mane", lambda x, y: in_ell(x, y, cx - rx * 0.86, cy - ry * 0.42, 1.8 if big else 1.3, ry * 0.42)))
        back.append(("mane", lambda x, y: in_ell(x, y, cx - rx * 0.95, cy - ry * 0.1, 2.4 if big else 1.8, ry * 0.55)))
    if sp.get("snailshell"):
        scx, scy, sr = cx + rx * 0.3, cy - ry * 0.95, ry * (1.05 if big else 0.95)
        front.append(("shell", lambda x, y: in_ell(x, y, scx, scy, sr * 1.05, sr) and y + 0.5 < cy - ry * 0.35))
    if sp.get("spikes"):
        import math as _m
        for k in range(9):
            a = _m.radians(-160 + k * 17.5)
            bx, by = cx + _m.cos(a) * rx * 0.92, cy + _m.sin(a) * ry * 0.92
            tx, ty = cx + _m.cos(a) * (rx + 3.0), cy + _m.sin(a) * (ry + 3.0)
            px_, py_ = -_m.sin(a) * 1.6, _m.cos(a) * 1.6
            back.append(("spike", lambda x, y, t=((bx - px_, by - py_), (bx + px_, by + py_), (tx, ty)): in_tri(x, y, *t)))
    if sp.get("fan"):
        for k in range(5):
            fxc, fyc = cx + (k - 2) * (3.4 if big else 2.6), cy - ry * 0.55 - (2 - abs(k - 2)) * (1.4 if big else 1.0)
            back.append(("fan", lambda x, y, fxc=fxc, fyc=fyc: in_ell(x, y, fxc, fyc, 2.2 if big else 1.7, 5.0 if big else 3.6)))
    tufts = []
    if scruffy:
        top_y = cy - ry + 0.6
        tufts = [((cx - 3.0, top_y), (cx - 0.5, top_y), (cx - 2.5, top_y - 3.2)),
                 ((cx - 1.0, top_y), (cx + 1.5, top_y), (cx + 0.6, top_y - 4.2)),
                 ((cx + 1.0, top_y + 0.4), (cx + 3.5, top_y + 0.8), (cx + 3.6, top_y - 2.2)),
                 ((cx - rx + 0.5, cy + 0.5), (cx - rx + 0.5, cy + 3.0), (cx - rx - 2.0, cy + 2.2)),
                 ((cx + rx - 0.8, cy - 2.5), (cx + rx - 0.8, cy + 0.2), (cx + rx + 1.6, cy - 2.2))]

    tail = sp.get("tail")
    tails = []
    if tail == "puff":
        tails.append(("puff", lambda x, y: in_ell(x, y, cx + rx + 0.1, cy + ry * 0.45, 2.1, 2.0)))
    elif big and tail == "nub":
        tails.append(("tail", lambda x, y: in_ell(x, y, cx + rx + 0.6, cy + ry * 0.35, 2.6, 2.0)))
    elif big and tail == "tiny":
        tails.append(("tail", lambda x, y: in_ell(x, y, cx + rx + 0.2, cy + ry * 0.5, 1.6, 1.5)))
    elif big and tail == "ninetails":
        # a fan of tails spreading out on both sides, with white tips
        for k_ in (-3, -2, -1, 1, 2, 3):
            side = 1 if k_ > 0 else -1
            tx_ = cx + side * (rx + 0.4 + abs(k_) * 0.9)
            ty_ = cy + ry * 0.35 - abs(k_) * 2.6
            tails.append(("tail9tip", lambda x, y, tx_=tx_, ty_=ty_, side=side: in_ell(x, y, tx_ + side * 1.2, ty_ - 1.6, 1.3, 1.3)))
            tails.append(("tail9", lambda x, y, tx_=tx_, ty_=ty_: in_ell(x, y, tx_, ty_, 1.9, 2.8)))
    elif big and tail == "fluffy":
        tails.append(("tail", lambda x, y: in_ell(x, y, cx + rx + 1.0, cy - ry * 0.05, 2.3, 3.0)))
    elif big and tail == "cat":
        path = [(cx + rx + 0.2, cy + ry * 0.55), (cx + rx + 2.2, cy + ry * 0.2), (cx + rx + 2.8, cy - ry * 0.25), (cx + rx + 2.0, cy - ry * 0.7)]
        pts = []
        for (a, b), (c, d) in zip(path, path[1:]):
            for k in range(4):
                pts.append((a + (c - a) * k / 4, b + (d - b) * k / 4))
        pts.append(path[-1])
        tails.append(("tail", lambda x, y: any(in_ell(x, y, px, py, 1.2, 1.2) for px, py in pts)))
    elif big and tail == "dragon":
        tails.append(("tail", lambda x, y: in_tri(x, y, (cx + rx - 1.5, cy + ry * 0.1), (cx + rx - 1.5, cy + ry * 0.8), (cx + rx + 4.6, cy + ry * 0.95))))

    curly = sp.get("curly")
    bumps = []
    if sp.get("cloud"):
        import math
        n = 10 if big else 8
        for i in range(n):
            a = 2 * math.pi * i / n
            if math.sin(a) > 0.55:
                continue   # flatter bottom
            bumps.append((cx + (rx - 0.6) * math.cos(a), cy + (ry - 0.6) * math.sin(a)))
    if curly:
        import math
        n = 14 if big else 11
        for i in range(n):
            a = 2 * math.pi * i / n
            bumps.append((cx + (rx - 0.2) * math.cos(a), cy + (ry - 0.2) * math.sin(a)))

    def in_body(x, y):
        if in_ell(x, y, cx, cy, rx, ry):
            return True
        br = 2.1 if sp.get("cloud") else 1.35
        return bool(bumps) and any(in_ell(x, y, bx, by, br, br) for bx, by in bumps)

    mask = [[False] * W for _ in range(H)]
    part = [[None] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            p = None
            for kind, pred in front:
                if pred(x, y):
                    p = kind; break
            if p is None and in_body(x, y):
                p = "body"
            if p is None:
                for kind, pred in back:
                    if pred(x, y):
                        p = kind; break
            if p is None and any(in_tri(x, y, *tt) for tt in tufts):
                p = "tuft"
            if p is None and sp.get("feet", True) and any(in_ell(x, y, cx + s * rx * 0.5, foot_y + l, st["foot_rx"], 1.3) for s, l in ((-1, lift[0]), (1, lift[1]))):
                p = "foot"
            if p is None:
                for kind, pred in tails:
                    if pred(x, y):
                        p = kind; break
            if p:
                if p == "ear" and any(pr(x, y) for pr in inner):
                    p = "inner"
                mask[y][x] = True; part[y][x] = p

    dark = pal.get("dark", pal["shade"])
    patches = []
    if sp.get("panda"):
        for ex in (lx, rx_):
            patches.append((ex + 1.0, ey + 1.6, 2.4 if big else 2.0, 2.4 if big else 2.1))
    muzzle = sp.get("nose") == "dog"

    def pattern_col(x, y, nx, ny, base):
        if pat == "stars":
            for (sx, sy) in ((-0.75, -0.05), (0.72, -0.3), (0.05, -0.8), (-0.45, 0.65), (0.5, 0.62), (0.82, 0.3), (-0.8, 0.4)):
                px, py = int(cx + sx * rx), int(cy + sy * ry)
                if (x, y) == (px, py):
                    return STAR
                if big and abs(x - px) + abs(y - py) == 1:
                    return mix(STAR, base, 0.55)
        elif pat == "spots":
            for (sx, sy, r) in ((-0.7, -0.25, 1.4), (0.66, -0.45, 1.1), (0.75, 0.3, 1.5), (-0.5, 0.58, 1.3), (0.2, -0.82, 1.0), (-0.1, 0.8, 1.1)):
                if in_ell(x, y, cx + sx * rx, cy + sy * ry, r * (1 if big else 0.8), r * (1 if big else 0.8)):
                    return pal.get("spot", SPOT)
        elif pat == "patches":
            for (sx, sy, a, b, c) in ((-0.55, -0.6, 0.45, 0.4, (236, 142, 62)), (0.68, 0.3, 0.32, 0.42, (72, 62, 70)), (0.25, 0.75, 0.32, 0.22, (236, 142, 62))):
                if in_ell(x, y, cx + sx * rx, cy + sy * ry, a * rx, b * ry):
                    return c
        elif pat == "flowers":
            for (sx, sy) in ((-0.72, -0.25), (0.68, -0.42), (0.58, 0.55), (-0.5, 0.62), (0.05, -0.82)):
                px, py = int(cx + sx * rx), int(cy + sy * ry)
                if (x, y) == (px, py):
                    return (255, 220, 90)
                if abs(x - px) + abs(y - py) == 1 and (big or y == py):
                    return (255, 255, 255)
        elif pat == "stripes":   # bumblebee bands
            if ny > 0.12 and int((ny - 0.12) * (4.2 if big else 3.4)) % 2 == 0:
                return pal.get("stripe", (60, 46, 52))
        elif pat == "ladybug":   # a line down the back and round black spots
            if ny < -0.62 and abs(x + 0.5 - cx) < 0.6:
                return pal.get("spot", (52, 40, 48))
            for (sx, sy, r) in ((-0.8, -0.15, 1.2), (0.8, -0.15, 1.2), (-0.62, 0.5, 1.1), (0.62, 0.5, 1.1), (-0.42, -0.72, 0.9), (0.42, -0.72, 0.9)):
                if in_ell(x, y, cx + sx * rx, cy + sy * ry, r * (1 if big else 0.7), r * (1 if big else 0.7)):
                    return pal.get("spot", (52, 40, 48))
        elif pat == "shell":     # turtle shell plates on the back
            if ny < -0.45:
                gx, gy = (x - int(cx) + 40) % 5, (y + 40 - (2 if ((x - int(cx) + 40) // 5) % 2 else 0)) % 5
                if gx == 0 or gy == 0:
                    return pal.get("plate", darker(pal["body"], 0.72))
                return pal.get("shell", pal["body"])
        elif pat == "iridescent":
            import colorsys as _c
            h = ((x * 0.9 + y * 0.6) / 22.0 + IRI_T[0] * 0.07) % 1.0
            r_, g_, b_ = _c.hls_to_rgb(h, 0.82, 0.75)
            sheen = (int(r_ * 255), int(g_ * 255), int(b_ * 255))
            glint = (x + y + IRI_T[0] * 2) % 11 == 0
            return (255, 255, 255) if glint else mix(base, sheen, 0.62)
        elif pat == "chipstripe":   # chipmunk: dark and light stripes down the back
            d = abs(x + 0.5 - cx)
            if ny < 0.1 and ny > -0.95:
                if d < 0.7 or 2.6 < d < 3.6:
                    return pal.get("stripe", (96, 64, 46))
                if 1.3 < d < 2.4:
                    return pal.get("belly")
        elif pat == "kernels":      # corn: rows of plump kernels
            if (y % 2 == 0 and x % 2 == 0) or (y % 2 == 1 and x % 2 == 1):
                return pal.get("kernel", mix(pal["body"], (255, 255, 255), 0.3))
        elif pat == "ribs":      # pumpkin ridges
            if abs(ny) < 0.8 and (x - int(cx)) % 4 == 0 and x != int(cx):
                return pal.get("rib", darker(pal["body"], 0.8))
        elif pat == "icing":     # gingerbread: white icing trim and gumdrop buttons
            d = (nx * nx + ny * ny) ** 0.5
            if 0.74 < d < 0.86 and (x + y) % 2 == 0:
                return (255, 255, 255)
            if big and x == int(cx) and any(abs(y + 0.5 - (cy + k * 2.6)) < 0.8 for k in (1.6, 2.6)):
                return pal.get("gum", (240, 80, 110))
        elif pat == "hearts":
            HEART = ((0, 0), (2, 0), (0, 1), (1, 1), (2, 1), (1, 2)) if big else ((0, 0), (1, 0), (0, 1), (1, 1))
            for (sx, sy) in ((-0.72, -0.3), (0.62, -0.5), (0.6, 0.45), (-0.5, 0.58)):
                px, py = int(cx + sx * rx) - 1, int(cy + sy * ry) - 1
                if (x - px, y - py) in HEART:
                    return (236, 70, 110)
        elif pat == "ember":
            if (x * 7 + y * 3) % 13 == 0 and ny < 0.3:
                return (255, 150, 64)
        elif pat == "aurora":
            bands = [(140, 230, 200), (140, 200, 244), (190, 162, 244), (244, 172, 222)]
            return bands[max(0, min(3, int((nx + 1) / 2 * 4)))]
        elif pat == "glow":
            if (x * 7 + y * 3) % 11 == 0 and ny < 0.15:
                return pal.get("spot", STAR)
        elif pat == "crystal":
            if (x * 3 + y) % 13 == 0:
                return (255, 255, 255)
            if (x + y) % 4 == 0:
                return pal["hi"]
        elif pat == "band":   # a white blaze down the face, like a Dutch guinea pig
            if abs(nx - face_dx / rx) < 0.13 and ny < 0.35:
                return (252, 248, 240)
        elif pat == "frost":
            if (x * 5 + y * 3) % 11 == 0:
                return (255, 255, 255)
            if (x + 2 * y) % 7 == 0 and ny < 0.1:
                return mix(pal["body"], (255, 255, 255), 0.5)
        elif pat == "shimmer":
            cols = [(80, 204, 170), (92, 152, 232), (172, 112, 224)]
            return cols[((x + y) // 2 + int((ny + 1) * 3)) % 3] if (x + y) % 2 == 0 else None
        elif pat == "snowflakes":
            for (sx, sy) in ((-0.7, -0.3), (0.66, -0.45), (0.6, 0.5), (-0.5, 0.6), (0.05, -0.85)):
                px, py = int(cx + sx * rx), int(cy + sy * ry)
                if (x, y) == (px, py) or (big and abs(x - px) + abs(y - py) == 1):
                    return (255, 255, 255)
        elif pat == "candy":
            if (x + y) % 6 < 2 and abs(ny) < 0.85:
                return (226, 52, 72)
        elif pat == "owlspots":
            if (x * 7 + y * 5) % 13 == 0 and ny < 0.5:
                return (70, 66, 80)
        elif pat == "rainbow":
            i = max(0, min(5, int((ny + 1) / 2 * 6)))
            return RAINBOW[i]
        return None

    def body_col(x, y):
        nx = (x + 0.5 - cx) / rx
        ny = (y + 0.5 - cy) / ry
        for (px, py, a, b) in patches:
            if in_ell(x, y, px, py, a, b):
                return dark
        if in_ell(x, y, cx - rx * 0.45, cy - ry * 0.5, max(1.2, rx * 0.2), max(1.0, ry * 0.18)):
            return pal["hi"]
        shade = nx * 0.55 + ny * 0.85 > 0.62
        if muzzle and in_ell(x, y, cx + face_dx, m + 0.6, 3.3 if big else 2.6, 2.0):
            return pal["belly"]
        pc = pattern_col(x, y, nx, ny, pal["body"])
        if pc is not None:
            return darker(pc, 0.86) if shade else pc
        if sp.get("scarf"):
            if abs((y + 0.5) - (m + 3.0)) < (1.3 if big else 1.0):
                return pal.get("scarf", (220, 60, 70))
            if int(cx + rx * 0.3) <= x <= int(cx + rx * 0.3) + 1 and m + 3 < y + 0.5 < m + (7.5 if big else 6):
                return darker(pal.get("scarf", (220, 60, 70)), 0.9)
        if sp.get("buttons") and x == int(cx) + face_dx and any(y == int(m + 6 + k * 3) for k in range(3)):
            return (52, 50, 62)
        if sp.get("bandit") and abs(y + 0.5 - (ey + 1.2)) < (1.7 if big else 1.3) and abs(x + 0.5 - cx - face_dx) < st["eye_dx"] + 3.2:
            return pal.get("bandit", (70, 64, 72))
        if sp.get("mask") and in_ell(x, y, cx + face_dx, ey + 1.4, st["eye_dx"] + 2.6, 3.2):
            return pal["belly"]
        if sp.get("gorget") and in_ell(x, y, cx + face_dx, m + (4.6 if big else 3.8), 3.0 if big else 2.2, 1.0):
            return pal.get("gorget", pal["shade"])
        if sp.get("bigbelly"):
            if in_ell(x, y, cx, cy + ry * 0.28, rx * 0.72, ry * 0.66):
                return pal["belly"]
        elif pat not in ("rainbow", "band") and in_ell(x, y, cx, cy + ry * 0.45, rx * 0.55, ry * 0.42):
            return pal["belly"]
        if shade:
            return pal["shade"]
        if curly and (x * 3 + y * 5) % 11 == 0:
            return pal["shade"]
        if sp.get("speckle") and (x * 5 + y * 7) % 9 == 0:
            return pal["shade"]
        return pal["body"]

    def col(x, y):
        p = part[y][x]
        if p == "body":
            return body_col(x, y)
        if p == "foot":
            if sp.get("feet_color"):
                return sp["feet_color"]
            return dark if sp.get("panda") else pal["shade"]
        if p == "earf":
            e = pal.get("ear", pal["shade"])
            return darker(e, 0.88) if x + 0.5 > cx else e
        if p == "ear":
            if pat == "patches" and x < cx:
                return (236, 142, 62)
            return pal["shade"] if x + 0.5 > cx else pal["body"]
        if p == "inner":
            return INNER if sp.get("ears") != "petal" else mix(pal["shade"], INNER, 0.45)
        if p == "dark":
            return dark
        if p == "horn":
            return pal.get("horn", (250, 236, 196))
        if p == "cap":
            ccol = pal.get("cap", (230, 70, 70))
            for (sx, sy) in ((-0.55, -0.85), (0.1, -1.05), (0.6, -0.75), (-0.15, -0.6)):
                if in_ell(x, y, cx + sx * rx, cy + sy * ry, 1.4 if big else 1.0, 1.2 if big else 0.9):
                    return (255, 255, 255)
            return ccol if y + 0.5 < cy - ry * 0.4 else darker(ccol, 0.85)
        if p == "lionmane":
            lm = pal.get("lionmane", darker(pal["body"], 0.72))
            return lm if (x * 3 + y * 5) % 7 else darker(lm, 0.85)
        if p == "tentacle":
            return pal.get("wing", mix(pal["body"], (255, 255, 255), 0.4))
        if p == "tail9":
            return pal["body"] if (x + y) % 4 else pal["shade"]
        if p == "tail9tip":
            return (255, 255, 255)
        if p == "unihorn":
            band = (y + x) % 3 == 0
            return (236, 196, 110) if band else (255, 236, 170)
        if p == "mane":
            mane = pal.get("mane", ((255, 170, 200), (190, 170, 255), (160, 220, 250)))
            return mane[int((x + y - cx + 40) // 2) % len(mane)]
        if p == "shell":
            scx, scy = cx + rx * 0.3, cy - ry * 0.95
            d = ((x + 0.5 - scx) ** 2 + (y + 0.5 - scy) ** 2) ** 0.5
            import math as _m
            ang = (_m.atan2(y + 0.5 - scy, x + 0.5 - scx) + _m.pi) / (2 * _m.pi)
            ring = int(d * 0.9 + ang * 2.2) % 2
            sh = pal.get("shell", (214, 150, 96))
            return sh if ring else darker(sh, 0.78)
        if p == "spike":
            return pal.get("spike", darker(pal["body"], 0.68)) if (x + y) % 3 else darker(pal.get("spike", darker(pal["body"], 0.68)), 0.85)
        if p == "fan":
            fan = pal.get("fan", ((176, 96, 56), (236, 170, 80), (130, 70, 46)))
            return fan[int((x - cx + 12) // 3) % len(fan)]
        if p == "gill":
            return pal.get("gill", (240, 110, 150))
        if p == "feather":
            return pal.get("wing", pal["belly"]) if x + 0.5 < cx + 0.5 else darker(pal.get("wing", pal["belly"]), 0.9)
        if p == "moss":
            if pal.get("crystal"):
                return (236, 220, 255) if x + 0.5 < cx + 0.5 else (196, 168, 240)
            return (104, 176, 96) if (x + y) % 3 else (76, 146, 80)
        if p == "crest":
            return pal.get("wing", pal["shade"])
        if p == "puff":
            return (255, 255, 255) if x + 0.5 < cx + rx + 0.5 else (232, 232, 236)
        if p == "tail":
            if sp.get("panda"):
                return pal["body"]
            if pat == "patches":
                return (72, 62, 70)
            return pal["shade"]
        if p == "tuft":
            return pal["shade"] if x + 0.5 > cx else pal["body"]
        return pal["body"]

    f.layer(mask, col, O)
    # outline where front ears overlap the head
    for y in range(H):
        for x in range(W):
            if part[y][x] == "earf":
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx_, ny_ = x + dx, y + dy
                    if 0 <= nx_ < W and 0 <= ny_ < H and part[ny_][nx_] == "body":
                        f.put(x, y, O); break

    if dirt:
        D = BASE["dirt"]
        for (ax, ay, patn) in ((-0.7, 0.15, ["dd.", "ddd", ".d."]), (0.35, 0.4, ["d.d", "ddd", ".dd"]),
                               (0.5, -0.6, ["dd", "d."]), (-0.2, 0.72, ["ddd"])):
            px0, py0 = int(cx + ax * rx), int(cy + ay * ry)
            for j, row in enumerate(patn):
                for i, ch in enumerate(row):
                    xx, yy = px0 + i, py0 + j
                    if ch == "d" and 0 <= xx < W and 0 <= yy < H and part[yy][xx] == "body":
                        f.put(xx, yy, D)

    # antennae (fairy)
    if ears == "antenna":
        x0, y0 = int(cx) - 3 + face_dx, int(cy - ry)
        for (ax, ay) in ((0, 0), (0, -1), (-1, -2), (-1, -3)):
            f.put(x0 + ax, y0 + ay, O); f.put(int(2 * cx - 1 - (x0 - face_dx)) + face_dx - ax, y0 + ay, O)
        for (ax, ay) in ((-2, -5), (-1, -5), (-2, -4), (-1, -4)):
            tip = sp.get("antenna_tip", BASE["sparkle"])
            f.put(x0 + ax, y0 + ay, tip); f.put(int(2 * cx - 1 - (x0 - face_dx)) + face_dx - ax, y0 + ay, tip)

    # --- face ---
    E, Wt = BASE["eye"], BASE["white"]
    for ex in (lx, rx_):
        if eyes == "open" or eyes == "sad":
            for j in range(eh):
                f.put(ex, ey + j, E); f.put(ex + 1, ey + j, E)
            f.put(ex, ey, Wt)
            if scruffy:
                f.put(ex, ey, O); f.put(ex + 1, ey, O); f.put(ex, ey + 1, Wt)
            if eyes == "sad":
                inner_ = ex + 1 if ex == lx else ex
                outer = ex if ex == lx else ex + 1
                f.put(inner_, ey - 2, O)
                f.put(outer, ey - 1, O)
        elif eyes == "closed":
            f.put(ex, ey + eh - 1, E); f.put(ex + 1, ey + eh - 1, E)
        elif eyes == "sleep":
            f.put(ex - (1 if ex == lx else 0), ey + eh - 1, E)
            f.put(ex + (0 if ex == lx else 1), ey + eh - 1, E)
            f.put(ex + (1 if ex == lx else 0), ey + eh, E)
        elif eyes == "x":
            o = 0 if ex == lx else -1
            for (i, j) in ((0, 0), (2, 0), (1, 1), (0, 2), (2, 2)):
                f.put(ex + o + i, ey + j, E)
        elif eyes == "happy":
            f.put(ex, ey + eh - 2, E); f.put(ex + 1, ey + eh - 2, E)
            f.put(ex - 1, ey + eh - 1, E); f.put(ex + 2, ey + eh - 1, E)
    if sp.get("glasses") and eyes in ("open", "sad", "happy", "closed") and big:
        G = sp.get("glass_col", (176, 120, 72))   # round frames (tortoiseshell unless the pet says otherwise), a pixel away from the eyes
        for ex in (lx, rx_):
            for i in range(0, 2):
                f.put(ex + i, ey - 2, G); f.put(ex + i, ey + eh + 1, G)
            for j in range(-1, eh + 1):
                f.put(ex - 2, ey + j, G); f.put(ex + 3, ey + j, G)
        for x_ in range(lx + 4, rx_ - 2):
            f.put(x_, ey - 1, G)
    if cheeks and not sp.get("panda"):
        for ex in (lx - 1, rx_ + 1):
            f.put(ex, cy_row, BASE["cheek"]); f.put(ex + 1, cy_row, BASE["cheek"])
    elif cheeks:
        for ex in (lx - 1, rx_ + 2):
            f.put(ex, cy_row + 1, BASE["cheek"])

    nose = sp.get("nose")
    if nose == "pig":
        sn = pal.get("snout", mix(pal["body"], NOSE_PINK, 0.55))
        x0, x1 = (c0 - 2, c1 + 2) if big else (c0 - 1, c1 + 1)
        rows = (m, m + 1) if big else (m,)
        for yy in rows:
            for xx in range(x0, x1 + 1):
                f.put(xx, yy, sn)
            f.put(x0 - 1, yy, O); f.put(x1 + 1, yy, O)
        for xx in range(x0, x1 + 1):
            f.put(xx, rows[0] - 1, O); f.put(xx, rows[-1] + 1, O)
        f.put(c0 - (1 if big else 0), rows[-1], darker(sn, 0.6)); f.put(c1 + (1 if big else 0), rows[-1], darker(sn, 0.6))
    if nose == "trunk":
        L_ = 5 if big else 3
        tc = pal["shade"]
        for j in range(L_):
            f.put(c0 - 1, m - 2 + j, O); f.put(c0, m - 2 + j, tc); f.put(c1, m - 2 + j, tc); f.put(c1 + 1, m - 2 + j, O)
        f.put(c0, m - 2 + L_, O); f.put(c1, m - 2 + L_, O); f.put(c1 + 1, m - 3 + L_, tc); f.put(c1 + 2, m - 3 + L_, O)
    if nose == "dog":
        f.put(c0, m - 1, O); f.put(c1, m - 1, O)
        if big:
            f.put(c0, m - 2, O); f.put(c1, m - 2, O)
    elif nose in ("cat", "bunny"):
        f.put(c0, m - 1, NOSE_PINK); f.put(c1, m - 1, NOSE_PINK)
    if nose == "cat":
        for (wx, wy) in ((lx - 2, m), (lx - 3, m), (lx - 2, m + 1) if big else (lx - 2, m)):
            f.put(wx, wy, O); f.put(int(2 * cx - 1 - (wx - face_dx)) + 2 * face_dx, wy, O)
    if sp.get("panda"):
        f.put(c0, m - 1, O); f.put(c1, m - 1, O)
    if nose == "beak":
        BK, BD = (250, 170, 60), (214, 120, 40)
        f.put(c0, m - 1, BK); f.put(c1, m - 1, BK); f.put(c0, m, BD); f.put(c1, m, BD)
        if big:
            f.put(c0 - 1, m - 1, BK); f.put(c1 + 1, m - 1, BD)
    elif nose == "carrot":
        for k in range(0, 4 if big else 3):
            f.put(c1 + k, m - 1, (244, 132, 44) if k < 2 else (230, 110, 30))
        f.put(c0, m - 1, (244, 132, 44))
    elif nose == "owlbeak":
        bk, bd = sp.get("beak", ((110, 104, 116), (80, 74, 86)))
        f.put(c0, m - 1, bk); f.put(c1, m - 1, bk); f.put(c1 if face_dx >= 0 else c0, m, bd)
    elif nose == "needle":
        edge = int(cx + rx) - 1
        for k in range(edge, edge + (6 if big else 4)):
            f.put(k, m - 2, (64, 56, 66))

    if mouth == "smile":
        f.put(c0 - 1, m, E); f.put(c1 + 1, m, E); f.put(c0, m + 1, E); f.put(c1, m + 1, E)
    elif mouth == "open":
        f.put(c0, m, E); f.put(c1, m, E)
        f.put(c0, m + 1, BASE["mouth"]); f.put(c1, m + 1, BASE["mouth"])
        f.put(c0 - 1, m, E); f.put(c1 + 1, m, E)
        f.put(c0 - 1, m + 1, E); f.put(c1 + 1, m + 1, E); f.put(c0, m + 2, E); f.put(c1, m + 2, E)
    elif mouth == "wide":
        for i in range(c0 - 1, c1 + 2):
            f.put(i, m, E)
        for i in range(c0 - 1, c1 + 2):
            f.put(i, m + 1, BASE["mouth"]); f.put(i, m + 2, BASE["mouth"])
        f.put(c0 - 2, m + 1, E); f.put(c1 + 2, m + 1, E)
        f.put(c0 - 2, m + 2, E); f.put(c1 + 2, m + 2, E)
        for i in range(c0 - 1, c1 + 2):
            f.put(i, m + 3, E)
    elif mouth == "chew":
        f.put(c0 - 1, m + 1, E); f.put(c0, m + 1, E); f.put(c1, m + 1, E); f.put(c1 + 1, m + 1, E)
    elif mouth == "frown":
        f.put(c0, m, E); f.put(c1, m, E); f.put(c0 - 1, m + 1, E); f.put(c1 + 1, m + 1, E)
    elif mouth == "tongue":
        for i in range(c0 - 1, c1 + 2):
            f.put(i, m, E)
        f.put(c1, m + 1, BASE["cheek"]); f.put(c1 + 1, m + 1, BASE["cheek"]); f.put(c1, m + 2, BASE["cheek"])
    elif mouth == "o":
        f.put(c0, m, E); f.put(c1, m, E)

    top = int(cy - ry - st["ear_h"])
    for e in extras:
        kind = e[0]
        if kind == "heart":
            f.glyph(e[1], e[2], HEART, BASE["heart"])
        elif kind == "z":
            f.glyph(e[1], e[2], Z_BIG if e[3] else Z_SM, BASE["z"])
        elif kind == "tear":
            f.glyph(lx - 1, ey + eh + e[1], TEAR, BASE["tear"])
        elif kind == "berry":
            f.glyph(int(cx - rx) - 4, int(cy + ry) - 4 + y_off * 0, BERRY if e[1] else BERRY_BIT, BASE["berry"])
        elif kind == "crumbs":
            f.glyph(int(cx) - 2, m + 3, CRUMBS, BASE["berry"])
        elif kind in ("think", "say", "say_r"):  # ("think"/"say"/"say_r", x, y, content); say_r points down-right
            f.glyph(e[1], e[2], BUBBLE, None)
            f.glyph(e[1] + 1, e[2] + 1, BERRY if e[3] == "berry" else HEART, BASE["heart"])
            if kind == "think":
                f.put(e[1] + 1, e[2] + 8, BASE["outline"]); f.put(e[1], e[2] + 10, BASE["outline"])
            elif kind == "say_r":
                f.glyph(e[1] + 4, e[2] + 6, ["ooo", ".oo", "..o"], None)
                f.put(e[1] + 5, e[2] + 6, BASE["white"])
            else:
                f.glyph(e[1], e[2] + 6, ["ooo", "oo.", "o.."], None)
                f.put(e[1] + 1, e[2] + 6, BASE["white"])
        elif kind == "sparkle":
            f.glyph(e[1], e[2], SPARKLE if e[3] else SPARK_SM, None)
        elif kind == "ball":
            f.glyph(e[1], e[2], BALL, None)
        elif kind == "stink":
            f.glyph(int(cx - rx * 0.5), int(cy - ry) - 6, STINK_A if e[1] else STINK_B, None)
            f.glyph(int(cx + rx * 0.4), int(cy - ry) - 5, STINK_B if e[1] else STINK_A, None)
        elif kind == "fly":
            f.glyph(e[1], e[2], FLY, None)
        elif kind == "growl":
            f.glyph(int(cx + rx) - 1 + e[1], int(cy + ry * 0.3), GROWL, None)
        elif kind == "drool":
            f.glyph(c1 + 1, m + 2, DROOL[: e[1]], None)
        elif kind == "tub":
            T, O = (236, 242, 252), BASE["outline"]
            x0, x1 = int(cx - st["rx"]) - 3, int(cx + st["rx"]) + 2
            y0, y1 = ground - 4, ground + 2
            for yy in range(y0, y1 + 1):
                for xx in range(x0, x1 + 1):
                    edge = yy in (y0, y1) or xx in (x0, x1)
                    corner = yy == y1 and xx in (x0, x1)
                    if corner:
                        continue
                    if edge:
                        f.put(xx, yy, O)
                    elif yy == y0 + 1:
                        f.put(xx, yy, BASE["tear"])
                    elif yy >= y1 - 1:
                        f.put(xx, yy, (200, 212, 232))
                    else:
                        f.put(xx, yy, T)
            for xx in (x0 + 2, x1 - 2):          # little feet on the tub
                f.put(xx, y1 + 1, O)
            for i, xx in enumerate(range(x0 + 2, x1 - 1, 4)):   # foam on the water line
                f.put(xx, y0, BASE["white"]); f.put(xx + 1, y0 - 1 - (i + e[1]) % 2, BASE["white"])
        elif kind == "suds":
            f.glyph(e[1], e[2], SUDS, None)
        elif kind == "foam":
            f.glyph(int(cx) - 3, int(cy - ry) - 1, FOAM, None)
        elif kind == "splash":
            for (xx, yy) in e[1]:
                f.put(xx, yy, BASE["tear"])
        elif kind == "dust":
            f.glyph(e[1], ground - 1 + 0 * y_off, DUST, None)
    return dict(cx=cx, cy=cy, rx=rx, ry=ry, top=top)


# ---------------- egg -----------------
def egg_mask(tilt, cx=16.0, cy=19.0, rx=7.0, ry=9.0, ground=28):
    mask = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            h = (ground - (y + 0.5)) / (2 * ry)
            sx = x - tilt * h
            # egg shape: narrower on top
            r = rx * (0.82 if (y + 0.5) < cy else 1.0)
            if in_ell(sx, y, cx, cy, r, ry):
                mask[y][x] = True
    return mask


def egg(f, tilt=0.0, crack=0, open_top=False, pal=None):
    cx, cy, rx, ry = 16.0, 19.0, 7.0, 9.0
    mask = egg_mask(tilt)
    spots = [(13.5, 14.5, 1.8, 1.6), (19.0, 18.0, 2.0, 1.8), (14.0, 22.5, 1.6, 1.4), (18.0, 12.0, 1.2, 1.1)]

    def crack_y(x):
        return 18 + (0 if (x // 2) % 2 else 1)

    def col(x, y):
        h = (28 - (y + 0.5)) / (2 * ry)
        sx = x - tilt * h
        for (sx0, sy0, srx, sry) in spots:
            if in_ell(sx, y, sx0, sy0, srx, sry):
                return CUR["sp"]["egg"]
        nx = (sx + 0.5 - cx) / rx; ny = (y + 0.5 - cy) / ry
        if nx * 0.5 + ny * 0.85 > 0.55:
            return BASE["egg_shade"]
        if in_ell(sx, y, cx - 3, cy - 4.5, 1.3, 1.8):
            return BASE["white"]
        return BASE["egg"]

    if not open_top:
        f.layer(mask, col, BASE["outline"])
        O = BASE["outline"]
        if crack >= 1:
            for x in range(14, 18):
                f.put(x, crack_y(x), O)
        if crack >= 2:
            for x in range(11, 22):
                f.put(x, crack_y(x), O)
            f.put(16, crack_y(16) - 1, O); f.put(12, crack_y(12) + 1, O)
        return

    # hatch: baby peeks out between shell halves
    creature(f, pal, "baby", y_off=-1, eyes="open", mouth="o")
    bottom = [[mask[y][x] and y >= crack_y(x) for x in range(W)] for y in range(H)]
    f.layer(bottom, col, BASE["outline"])
    lift = 7
    top = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            sy = y + lift
            sx = x + 1
            if 0 <= sy < H and 0 <= sx < W and mask[sy][sx] and sy < crack_y(sx):
                top[y][x] = True
    f.layer(top, lambda x, y: col(x + 1, y + lift), BASE["outline"])


class ImgFrame:
    def __init__(self, im):
        self.im = im

    def image(self, scale=1):
        return self.im if scale == 1 else self.im.resize((W * scale, H * scale), Image.NEAREST)


def rotated(fn, quarter, stage, overlay=None, x_shift=0):
    """Render a pose, rotate it by 90-degree steps (lossless), and stand it on the ground."""
    f = Frame(); fn(f)
    im = f.image()
    c = im.crop(im.getbbox()).rotate(-90 * quarter, expand=True)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bottom = STAGES[stage]["ground"] + 2
    out.paste(c, ((W - c.width) // 2 + x_shift, bottom - c.height), c)
    if overlay:
        o = Frame(); overlay(o); out.alpha_composite(o.image())
    return ImgFrame(out)


# --------------- animation table ---------------
def build_anims(pal):
    A = []  # (name, fps, loop, [frames])

    def fr(fn):
        f = Frame(); fn(f); return f

    A.append(("egg_idle", 4, True, [fr(lambda f, t=t: egg(f, tilt=t)) for t in (0, -2.5, 0, 2.5)]))
    A.append(("egg_hatch", 4, False, [
        fr(lambda f: egg(f, tilt=-1.5, crack=1)),
        fr(lambda f: egg(f, tilt=1.5, crack=2)),
        fr(lambda f: egg(f, tilt=-2.5, crack=2)),
        fr(lambda f: egg(f, open_top=True, pal=pal)),
    ]))

    for stage in ("baby", "teen", "adult", "scruffy"):
        big = stage != "baby"
        hx = 23 if big else 21
        A.append((f"{stage}_idle", 4, True, [
            fr(lambda f: creature(f, pal, stage)),
            fr(lambda f: creature(f, pal, stage, y_off=-1, squash=-0.4)),
            fr(lambda f: creature(f, pal, stage)),
            fr(lambda f: creature(f, pal, stage, eyes="closed")),
        ]))
        A.append((f"{stage}_happy", 8, True, [
            fr(lambda f: creature(f, pal, stage, squash=1.0, eyes="happy", mouth="open")),
            fr(lambda f: creature(f, pal, stage, y_off=-3, squash=-0.8, eyes="happy", mouth="open")),
            fr(lambda f: creature(f, pal, stage, y_off=-5, eyes="happy", mouth="open",
                                  extras=[("heart", hx, 2)])),
            fr(lambda f: creature(f, pal, stage, y_off=-2, eyes="happy", mouth="open",
                                  extras=[("heart", hx + 1, 0)])),
        ]))
        A.append((f"{stage}_eat", 6, True, [
            fr(lambda f: creature(f, pal, stage, eyes="open", mouth="wide", extras=[("berry", True)])),
            fr(lambda f: creature(f, pal, stage, squash=0.6, eyes="happy", mouth="chew", extras=[("berry", False)])),
            fr(lambda f: creature(f, pal, stage, eyes="happy", mouth="chew", extras=[("crumbs",), ("berry", False)])),
            fr(lambda f: creature(f, pal, stage, squash=0.6, eyes="happy", mouth="chew", extras=[("berry", False)])),
        ]))
        zx = 22 if big else 21
        A.append((f"{stage}_sleep", 2, True, [
            fr(lambda f: creature(f, pal, stage, squash=1.0, eyes="sleep", mouth="none",
                                  extras=[("z", zx, 6 if big else 10, False)])),
            fr(lambda f: creature(f, pal, stage, squash=1.4, eyes="sleep", mouth="none",
                                  extras=[("z", zx + 1, 3 if big else 7, True)])),
            fr(lambda f: creature(f, pal, stage, squash=1.0, eyes="sleep", mouth="none",
                                  extras=[("z", zx + 3, 0 if big else 4, True), ("z", zx, 7 if big else 11, False)])),
            fr(lambda f: creature(f, pal, stage, squash=1.4, eyes="sleep", mouth="none",
                                  extras=[("z", zx + 1, 4 if big else 8, False)])),
        ]))
        A.append((f"{stage}_sad", 3, True, [
            fr(lambda f: creature(f, pal, stage, squash=0.8, eyes="sad", mouth="frown", extras=[("tear", 0)])),
            fr(lambda f: creature(f, pal, stage, squash=0.8, eyes="sad", mouth="frown", extras=[("tear", 2)])),
            fr(lambda f: creature(f, pal, stage, squash=1.0, eyes="sad", mouth="frown", extras=[("tear", 4)])),
            fr(lambda f: creature(f, pal, stage, squash=1.0, eyes="sad", mouth="frown")),
        ]))

        # ---- moods ----
        bx, by = (23, 0) if big else (21, 4)
        A.append((f"{stage}_hungry", 3, True, [
            fr(lambda f: creature(f, pal, stage, mouth="o", extras=[("think", bx, by, "berry")])),
            fr(lambda f: creature(f, pal, stage, squash=0.6, mouth="o",
                                  extras=[("think", bx, by, "berry"), ("growl", 0)])),
            fr(lambda f: creature(f, pal, stage, mouth="o", extras=[("think", bx, by, "berry"), ("drool", 2)])),
            fr(lambda f: creature(f, pal, stage, squash=0.6, eyes="sad", mouth="o",
                                  extras=[("think", bx, by, "berry"), ("drool", 3), ("growl", 1)])),
        ]))
        gy = STAGES[stage]["ground"] - 4
        A.append((f"{stage}_playful", 6, True, [
            fr(lambda f: creature(f, pal, stage, squash=1.3, face_dx=-1, mouth="smile", extras=[("ball", 1, gy)])),
            fr(lambda f: creature(f, pal, stage, y_off=-4, squash=-0.8, face_dx=-1, mouth="open",
                                  extras=[("ball", 0, gy - 7)])),
            fr(lambda f: creature(f, pal, stage, y_off=-1, squash=0.6, face_dx=-1, eyes="happy", mouth="open",
                                  extras=[("ball", 1, gy - 12), ("sparkle", 7, gy - 15, False)])),
            fr(lambda f: creature(f, pal, stage, face_dx=-1, eyes="happy", mouth="smile",
                                  extras=[("ball", 1, gy - 5)])),
        ]))
        A.append((f"{stage}_dirty", 4, True, [
            fr(lambda f: creature(f, pal, stage, dirt=True, mouth="frown", extras=[("stink", True), ("fly", 25, 12)])),
            fr(lambda f: creature(f, pal, stage, dirt=True, mouth="frown", extras=[("stink", False), ("fly", 27, 9)])),
            fr(lambda f: creature(f, pal, stage, dirt=True, squash=0.4, mouth="frown", extras=[("stink", True), ("fly", 24, 7)])),
            fr(lambda f: creature(f, pal, stage, dirt=True, eyes="closed", mouth="frown", extras=[("stink", False), ("fly", 22, 10)])),
        ]))

        # ---- actions ----
        # Walk frames face LEFT: the tail is on the right, so the face looks the other way (face_dx < 0).
        # The game and website mirror them when a pet walks right.
        A.append((f"{stage}_walk", 6, True, [
            fr(lambda f: creature(f, pal, stage, y_off=-1, face_dx=-2, lift=(-2, 0))),
            fr(lambda f: creature(f, pal, stage, face_dx=-2, extras=[("dust", 26)])),
            fr(lambda f: creature(f, pal, stage, y_off=-1, face_dx=-2, lift=(0, -2))),
            fr(lambda f: creature(f, pal, stage, face_dx=-2, extras=[("dust", 28)])),
        ]))
        A.append((f"{stage}_trick_roll", 8, True, [
            rotated(lambda f, q=q: creature(f, pal, stage, eyes="happy", mouth="open"), q, stage,
                    overlay=(lambda o: o.glyph(2, 4, SPARKLE, None)) if q == 0 else None)
            for q in (0, 1, 2, 3)
        ]))
        A.append((f"{stage}_trick_dead", 3, True, [
            fr(lambda f: creature(f, pal, stage, mouth="o")),
            rotated(lambda f: creature(f, pal, stage, eyes="x", mouth="tongue"), 1, stage),
            rotated(lambda f: creature(f, pal, stage, eyes="x", mouth="tongue"), 1, stage,
                    overlay=lambda o: o.glyph(22, 6, SPARK_SM, None)),
            fr(lambda f: creature(f, pal, stage, y_off=-2, eyes="happy", mouth="open",
                                  extras=[("sparkle", 2, 3, True), ("sparkle", 26, 8, False)])),
        ]))
        lo, hi_ = (4, 27) if big else (7, 24)
        A.append((f"{stage}_bath", 5, True, [
            fr(lambda f: creature(f, pal, stage, y_off=-2, eyes="happy", mouth="smile",
                                  extras=[("tub", 0), ("suds", lo - 1, 17), ("suds", hi_, 19)])),
            fr(lambda f: creature(f, pal, stage, y_off=-2, squash=0.5, eyes="closed", mouth="open",
                                  extras=[("foam",), ("tub", 1), ("suds", lo, 14), ("suds", hi_ + 1, 16)])),
            fr(lambda f: creature(f, pal, stage, y_off=-3, eyes="happy", mouth="open",
                                  extras=[("foam",), ("tub", 0), ("suds", lo - 1, 11), ("suds", hi_, 13),
                                          ("splash", [(lo - 2, 22), (lo - 3, 20), (hi_ + 3, 21), (hi_ + 4, 19)])])),
            fr(lambda f: creature(f, pal, stage, y_off=-2, eyes="happy", mouth="smile",
                                  extras=[("tub", 1), ("sparkle", lo - 3, 6, False), ("sparkle", hi_ + 1, 3, True)])),
        ]))
        # Like walking, the wave faces LEFT (away from the tail), with the heart sign on the face side.
        sx, sy = (3, 0) if big else (4, 4)
        A.append((f"{stage}_visit", 4, True, [
            fr(lambda f: creature(f, pal, stage, face_dx=-2)),
            fr(lambda f: creature(f, pal, stage, y_off=-3, squash=-0.6, face_dx=-2, eyes="happy", mouth="open",
                                  extras=[("say_r", sx, sy, "heart")])),
            fr(lambda f: creature(f, pal, stage, squash=0.8, face_dx=-2, eyes="happy", mouth="open",
                                  extras=[("say_r", sx, sy, "heart")])),
            fr(lambda f: creature(f, pal, stage, face_dx=-2, eyes="happy", mouth="smile")),
        ]))
    return A


def sheet(anims, scale=1):
    cols = max(len(a[3]) for a in anims)
    im = Image.new("RGBA", (W * cols * scale, H * len(anims) * scale), (0, 0, 0, 0))
    for r, (_, _, _, frames) in enumerate(anims):
        for c, f in enumerate(frames):
            im.paste(f.image(scale), (c * W * scale, r * H * scale))
    return im


GROUPS = {'puffling': 'magical', 'doodle': 'classic', 'cat': 'classic', 'bunny': 'classic', 'guineapig': 'classic', 'dragon': 'magical',
          'snowfox': 'seasonal', 'snowyowl': 'seasonal', 'reindeer': 'seasonal', 'snowpal': 'seasonal',
          'lovebird': 'seasonal', 'heartbun': 'seasonal',
          'unicorn': 'magical', 'hamster': 'classic', 'parrot': 'classic', 'goldfish': 'classic',
          'minipig': 'classic', 'canary': 'classic', 'redpanda': 'wild', 'hippo': 'wild', 'pegasus': 'magical', 'mushling': 'magical',
          'pony': 'classic', 'tortoise': 'classic', 'lioncub': 'wild', 'elephant': 'wild', 'kirin': 'magical', 'moonjelly': 'magical',
          'fox': 'wild', 'koala': 'wild', 'otter': 'wild', 'sloth': 'wild', 'griffin': 'magical', 'kitsune': 'magical',
          'arctichare': 'seasonal', 'frostsprite': 'seasonal', 'honeybear': 'seasonal', 'lovebug': 'seasonal', 'luckycat': 'seasonal',
          'cloversnail': 'seasonal', 'duckling': 'seasonal', 'fawn': 'seasonal', 'dragonfly': 'seasonal', 'frog': 'seasonal',
          'dolphin': 'seasonal', 'crab': 'seasonal', 'raccoon': 'seasonal', 'chipmunk': 'seasonal', 'ghostpup': 'seasonal',
          'cornlet': 'seasonal', 'harvestmouse': 'seasonal', 'moosecalf': 'seasonal', 'bookworm': 'seasonal', 'hedgehog': 'seasonal', 'batling': 'seasonal', 'pumpkit': 'seasonal',
          'turkeychick': 'seasonal', 'redsquirrel': 'seasonal', 'polarbear': 'seasonal', 'gingerpup': 'seasonal',
          'ferret': 'classroom', 'owlet': 'classroom', 'crayonsaur': 'classroom',
          'phoenix': 'seasonal', 'nessie': 'seasonal', 'sasquatch': 'seasonal',
          'ladybug': 'seasonal', 'cloversprite': 'seasonal', 'lamb': 'seasonal', 'chick': 'seasonal',
          'bumblebee': 'seasonal', 'butterfly': 'seasonal', 'seaturtle': 'seasonal', 'axolotl': 'seasonal',
          'panda': 'wild', 'penguin': 'wild', 'hummingbird': 'wild', 'fairy': 'magical', 'cloudlet': 'magical', 'lanternmoth': 'magical', 'pebblepup': 'magical'}
CATEGORIES = {"classic": "Classic pets", "wild": "Wild friends", "magical": "Magical pets", "seasonal": "Seasonal eggs", "secret": "Secret pets", "classroom": "Classroom pets"}


def coat_list(key, sp):
    """(coat_key, display_name, kind, food, palette, pattern) for every coat of a species."""
    out = [(k, v[0], "normal", None, v[1], v[2] if len(v) > 2 else None) for k, v in sp["coats"].items()]
    base = list(sp["coats"].values())[0][1]
    for food, (n, target) in RARE.items():
        out.append((food, n, "rare", food, tint(base, target), None))
    sk, sn, sp_pal, spat = sp["signature"]
    out.append((sk, sn, "signature", sp["special"], sp_pal, spat))
    return out


if __name__ == "__main__":
    import os, sys, time
    only = sys.argv[1:]
    os.makedirs("pets", exist_ok=True)
    meta = {"frameWidth": W, "frameHeight": H, "species": {}}
    for key, sp in SPECIES.items():
        if only and key not in only:
            continue
        t0 = time.time()
        CUR["sp"] = sp
        entry = {"name": sp["name"], "group": GROUPS[key], "special": sp["special"], "coats": {}}
        for ck, cn, kind, food, pal, pat in coat_list(key, sp):
            CUR["pattern"] = pat
            anims = build_anims({**BASE, **pal})
            fn = f"{key}_{ck}.png"
            im = sheet(anims)
            if kind != "normal":
                for i, a in enumerate(anims):
                    if not a[0].startswith("adult_"):
                        im.paste((0, 0, 0, 0), (0, i * H, im.width, (i + 1) * H))
            im.save(f"pets/{fn}")
            entry["coats"][ck] = {"name": cn, "kind": kind, "file": fn, **({"food": food} if food else {})}
            if "animations" not in meta:
                meta["columns"] = max(len(a[3]) for a in anims)
                meta["rows"] = len(anims)
                meta["animations"] = {a[0]: {"row": i, "frames": len(a[3]), "fps": a[1], "loop": a[2]} for i, a in enumerate(anims)}
        meta["species"][key] = entry
        print(key, f"{time.time() - t0:.1f}s", flush=True)
    meta["categories"] = CATEGORIES
    if not only:
        with open("pets/pets.json", "w") as fh:
            json.dump(meta, fh, indent=1)
    else:   # just these pets: their entries, to merge into play/pets/pets.json
        with open("pets/pets_partial.json", "w") as fh:
            json.dump(meta["species"], fh, indent=1)
