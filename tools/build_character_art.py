"""Build the river-town sprite revisions from the original painted atlases."""

import json
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
ASSET = "river_town_cast.png"
SOURCE = (ROOT / "src/asset_data.js").read_text(encoding="utf-8")
FRAMES = json.loads(SOURCE.split("=", 1)[1].strip().rstrip(";"))["frames"]
RESAMPLE = Image.Resampling.BICUBIC

# Head and collar landmarks are measured on the source sprites, in source pixels.
QILIANG_HEADS = {
    "qiliang_walk_0": (140, 110),
    "qiliang_walk_1": (140, 112),
    "qiliang_walk_2": (167, 116),
    "qiliang_walk_3": (161, 116),
    "qiliang_idle": (115, 119),
    "qiliang_inspect": (166, 124),
    "qiliang_channel": (97, 105),
    "qiliang_rest": (126, 111),
}

RESIDENTS = {
    "dupo_idle": ("渡婆·待机", 127, 120, 128),
    "dupo_command": ("渡婆·唤水", 134, 122, 128),
    "grain_keeper": ("粮仓管事·禾婶", 123, 105, 120),
    "ferryman": ("渡夫·周叔", 151, 123, 122),
    "teacher": ("沈先生", 182, 154, 122),
    "child": ("阿绫", 164, 130, 96),
    "craftsman": ("陈墨", 192, 149, 124),
    "old_man": ("老严", 195, 132, 118),
    "tea_woman": ("茶婆", 153, 125, 118),
    "boat_hand": ("船工", 173, 135, 122),
}

JUMP = {
    "qiliang_jump_start": ("七两·起跳", "qiliang_walk_0", -10, 20, 85, 98),
    "qiliang_jump_apex": ("七两·腾空", "qiliang_walk_2", -7, 12, 56, 94),
    "qiliang_fall": ("七两·下落", "qiliang_walk_3", 3, 5, 96, 100),
    "qiliang_land": ("七两·落地", "qiliang_walk_1", -12, 21, 75, 87),
}


@lru_cache()
def atlas(name):
    return Image.open(ROOT / "assets" / name).convert("RGBA")


def crop(key):
    frame = FRAMES[key]
    x, y, w, h = frame["rect"]
    return atlas(frame["file"]).crop((x, y, x + w, y + h))


def head_proportion(image, center, collar, scale, width_scale):
    """Blend back into the original torso at the collar, keeping props in place."""
    width, height = image.size
    collar = min(collar, height - 35)
    join = collar + 25
    new_collar = round(collar * scale)
    shift = collar - new_collar
    # Move only the head region horizontally. The other bands stay at 1:1.
    edges = [0, max(0, center - 100), center, min(width, center + 100), width]
    edges = sorted(set(edges))
    y_bands = [(0, 0, new_collar, collar), (new_collar, collar, join - shift, join),
               (join - shift, join, height - shift, height)]
    mesh = []
    for row, (top, src_top, bottom, src_bottom) in enumerate(y_bands):
        for left, right in zip(edges, edges[1:]):
            def source_x(x, compressed):
                if not compressed or x in (0, width):
                    return x
                return max(0, min(width, center + (x - center) / width_scale))
            # Give a small head more room in the horizontal projection without moving the outline of a prop.
            x1 = source_x(left, row == 0)
            x2 = source_x(right, row == 0)
            x3 = source_x(left, row < 2)
            x4 = source_x(right, row < 2)
            if row == 1:
                x1, x2, x3, x4 = x3, x4, left, right
            mesh.append(((left, top, right, bottom),
                         (x1, src_top, x3, src_bottom, x4, src_bottom, x2, src_top)))
    return image.transform((width, height - shift), Image.Transform.MESH, mesh, resample=RESAMPLE)


def grade_cloth(image, collar, intensity):
    """Bring cool dyed cloth and ochre trim into the main atlas's muted palette."""
    out = image.copy()
    pixels = out.load()
    for y in range(max(0, collar - 8), int(out.height * .91)):
        strength = intensity * min(1, (y - collar + 8) / 34, (out.height * .91 - y) / 28)
        for x in range(out.width):
            r, g, b, a = pixels[x, y]
            if a == 0:
                continue
            if b >= r * 1.02 and b >= 35 and g >= r:
                pixels[x, y] = (round(r * (1 - .04 * strength)), round(g * (1 - .14 * strength)),
                                round(b * (1 - .06 * strength)), a)
            elif r > g * 1.14 and g > b * 1.18 and r > 64 and g < 144:
                pixels[x, y] = (round(r * (1 - .10 * strength)), g,
                                min(g, round(b + (g - b) * .14 * strength)), a)
    return out


def pose(image, turn, lean, leg_length, torso_length):
    # Keep the face intact while shifting the hips and pulling the feet upward on the jump.
    w, h = image.size
    split = round(h * .69)
    top_height = round(split * torso_length / 100)
    bottom_height = round((h - split) * leg_length / 100)
    pad = 32
    foot_lean = round(-lean * .40)
    quad = (
        ((0, 0, w + 2 * pad, top_height),
         (-pad - lean, 0, -pad, split, w + pad, split, w + pad - lean, 0)),
        ((0, top_height, w + 2 * pad, top_height + bottom_height),
         (-pad, split, -pad - foot_lean, h, w + pad - foot_lean, h, w + pad, split)),
    )
    shifted = image.transform((w + 2 * pad, top_height + bottom_height), Image.Transform.MESH, quad, resample=RESAMPLE)
    return shifted.rotate(turn, resample=RESAMPLE, expand=True)


def dodge():
    image = crop("azhao_dodge")
    # Reuse the painted lantern and rehang it from the end of the held staff.
    lantern_mask = Image.new("L", image.size)
    ImageDraw.Draw(lantern_mask).polygon(
        [(6, 105), (17, 104), (30, 108), (45, 130), (39, 145), (47, 161),
         (42, 166), (35, 162), (27, 148), (19, 151), (6, 143), (0, 123)],
        fill=255,
    )
    lantern = Image.new("RGBA", image.size)
    lantern.paste(image, mask=lantern_mask)
    lantern = lantern.crop((0, 104, 48, 167))
    ImageDraw.Draw(image).polygon(
        [(0, 92), (43, 76), (48, 84), (42, 102), (53, 169), (0, 169)],
        fill=(0, 0, 0, 0),
    )
    image.alpha_composite(lantern, (6, 22))
    d = ImageDraw.Draw(image)
    d.line([(22, 20), (21, 27), (19, 31)], fill="#5b3525", width=3)
    d.line([(23, 21), (22, 27)], fill="#a67e4e", width=1)
    return image


def add(entries, key, name, image, display_height, category, foot_x=None):
    bbox = image.getbbox(alpha_only=True)
    if bbox is None:
        raise ValueError(f"Empty sprite: {key}")
    if foot_x is None:
        foot_x = (bbox[0] + bbox[2]) / 2
    entries.append((key, name, image.crop(bbox), [round(foot_x - bbox[0], 1), bbox[3] - bbox[1]], display_height, category))


def build():
    entries = []
    add(entries, "azhao_dodge", "阿照·闪避", dodge(), 85, "azhao", 151)
    for key, (center, collar) in QILIANG_HEADS.items():
        image = head_proportion(crop(key), center, collar, .77, .82)
        image = grade_cloth(image, round(collar * .77), .75)
        name = {
            "qiliang_idle": "七两·看账簿",
            "qiliang_inspect": "七两·检查机关",
            "qiliang_channel": "七两·入灯施法",
            "qiliang_rest": "七两·休息",
        }.get(key, "七两·行走" + str(int(key[-1]) + 1) if key[-1].isdigit() else "")
        height = 97 if key.endswith(("walk_0", "walk_1", "walk_2", "walk_3", "idle", "channel")) else 71
        add(entries, key, name, image, height, "support")
    for key, (name, source, turn, lean, leg_length, torso_length) in JUMP.items():
        center, collar = QILIANG_HEADS[source]
        image = grade_cloth(head_proportion(crop(source), center, collar, .77, .82), round(collar * .77), .75)
        image = pose(image, turn, lean, leg_length, torso_length)
        height = round(97 * (.69 * torso_length + .31 * leg_length) / 100)
        add(entries, key, name, image, height, "support")
    for key, (name, center, collar, height) in RESIDENTS.items():
        image = crop(key)
        scale = max(.76 if key == "child" else .90, min(1, .19 * image.height / collar))
        image = grade_cloth(head_proportion(image, center, collar, scale, .84 if key == "child" else .94),
                            round(collar * scale), .65)
        foot = FRAMES[key]["pivot"][0]
        if foot <= 1:
            foot *= image.width
        add(entries, key, name, image, height, "support", foot)

    sprite_width = 1500
    padding = 8
    x = y = padding
    row_height = 0
    placed = []
    for key, name, image, foot, height, category in entries:
        w, h = image.size
        if x + w + padding > sprite_width:
            x, y, row_height = padding, y + row_height + padding, 0
        frame = dict(id=key, name_zh=name, file=ASSET, rect=[x, y, w, h],
                     pivot=foot, displayHeight=height, category=category)
        placed.append((frame, image))
        x += w + padding
        row_height = max(row_height, h)

    sheet = Image.new("RGBA", (sprite_width, y + row_height + padding))
    for frame, image in placed:
        sheet.alpha_composite(image, tuple(frame["rect"][:2]))
    sheet.save(ROOT / "assets" / ASSET, optimize=True)
    sheet.save(ROOT / "assets/web" / ASSET.replace(".png", ".webp"), quality=88, method=6)
    metadata = {
        "image": "../../assets/" + ASSET,
        "size": list(sheet.size),
        "frames": [frame for frame, _ in placed],
        "animations": {
            "qiliang_follow_jump": {
                "name_zh": "七两·跟跳",
                "frames": list(JUMP),
                "fps": 7,
                "loop": False,
            },
        },
    }
    data = json.dumps(metadata, ensure_ascii=False, indent=2)
    asset_dir = ROOT / "visual-assets/01_角色"
    (asset_dir / "river_town_cast.atlas.json").write_text(data + "\n", encoding="utf-8", newline="\n")
    install = """
if (window.YU_ASSETS) {
  const assets = window.YU_ASSETS;
  const revisedFrames = window.YuCharacterArt.frames;
  for (const frame of revisedFrames) {
    assets.frames[frame.id] = frame;
  }
  const usedAtlases = new Set(Object.values(assets.frames).map(frame => frame.file));
  const replacedAtlases = new Set(['characters.png', 'new_npcs_v3.png']);
  assets.images = assets.images.filter(file => !replacedAtlases.has(file) || usedAtlases.has(file));
  assets.images.push(revisedFrames[0].file);
}
"""
    (ROOT / "src/character-art-data.js").write_text(
        "/* Generated by tools/build_character_art.py. */\nwindow.YuCharacterArt = " + data + ";\n" + install,
        encoding="utf-8", newline="\n",
    )


if __name__ == "__main__":
    build()
