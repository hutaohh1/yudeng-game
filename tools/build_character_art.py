"""Assemble the river-town sprites from the original portraits and painted motion cels."""

import json
from functools import lru_cache
from pathlib import Path

from PIL import Image
import cv2
import numpy as np

from motion_inbetweens import adjust_head, beast_pose, expand_motion
from painted_motion import HEAD_MODELS, export_previews, export_zip, replace_motion


ROOT = Path(__file__).resolve().parents[1]
ART_SOURCE = ROOT / "tools/art-source/motion"
ASSET = "river_town_cast.png"
SOURCE = (ROOT / "src/asset_data.js").read_text(encoding="utf-8")
FRAMES = json.loads(SOURCE.split("=", 1)[1].strip().rstrip(";"))["frames"]

QILIANG = {
    "qiliang_idle": ("七两·看账簿", 115, 119, 97),
    "qiliang_inspect": ("七两·检查机关", 166, 124, 71),
    "qiliang_channel": ("七两·入灯施法", 97, 105, 97),
    "qiliang_rest": ("七两·休息", 126, 111, 71),
}
RESIDENTS = {
    "dupo_idle": ("渡婆", 127, 120, 128, 115),
    "dupo_command": ("渡婆·唤水", 134, 122, 128, None),
    "grain_keeper": ("禾婶", 123, 105, 120, 132),
    "ferryman": ("周叔", 151, 123, 122, 144),
    "teacher": ("沈先生", 182, 154, 122, 165),
    "child": ("阿绫", 164, 130, 96, 169),
    "craftsman": ("陈墨", 192, 149, 124, 181),
    "old_man": ("老严", 195, 132, 118, 151),
    "tea_woman": ("茶婆", 153, 125, 118, 144),
    "boat_hand": ("船工", 173, 135, 122, 216),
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
    edges = sorted({0, max(0, center - 100), center, min(width, center + 100), width})
    bands = [(0, 0, new_collar, collar), (new_collar, collar, join - shift, join),
             (join - shift, join, height - shift, height)]

    def narrow(x):
        return x if x in (0, width) else max(0, min(width, center + (x - center) / width_scale))

    mesh = []
    for row, (top, src_top, bottom, src_bottom) in enumerate(bands):
        for left, right in zip(edges, edges[1:]):
            lt, rt = (narrow(left), narrow(right)) if row < 2 else (left, right)
            lb, rb = (lt, rt) if row == 0 else (left, right)
            mesh.append(((left, top, right, bottom),
                         (lt, src_top, lb, src_bottom, rb, src_bottom, rt, src_top)))
    return image.transform((width, height - shift), Image.Transform.MESH, mesh,
                           resample=Image.Resampling.BICUBIC)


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


def add(entries, key, name, image, display_height, category, foot_x=None, foot_y=None):
    bbox = image.getbbox(alpha_only=True)
    if bbox is None:
        raise ValueError(f"Empty sprite: {key}")
    if foot_x is None:
        foot_x = (bbox[0] + bbox[2]) / 2
    if foot_y is None:
        foot_y = bbox[3]
    entries.append((key, name, image.crop(bbox), [round(foot_x - bbox[0], 1), foot_y - bbox[1]], display_height, category))


def build():
    entries = []
    animations = {}
    for key, (name, center, collar, height) in QILIANG.items():
        image = head_proportion(crop(key), center, collar, .77, .82)
        image, _ = adjust_head(image, center, 97 * image.height / height, .220)
        add(entries, key, name, grade_cloth(image, round(collar * .77), .75), height, "support")
    for key, (name, center, collar, height, foot) in RESIDENTS.items():
        image = crop(key)
        scale = max(.76 if key == "child" else .90, min(1, .19 * image.height / collar))
        image = grade_cloth(head_proportion(image, center, collar, scale, .84 if key == "child" else .94),
                            round(collar * scale), .65)
        if foot is None:
            foot = FRAMES[key]["pivot"][0]
            if foot <= 1:
                foot *= image.width
        profile = HEAD_MODELS.get("dupo_idle" if key == "dupo_command" else key)
        if profile:
            _, ratio = profile
            image, shift = adjust_head(image, center, image.height, ratio)
            foot += shift
        add(entries, key, name, image, height, "support", foot)
    replace_motion(entries, animations, ART_SOURCE, add, RESIDENTS, grade_cloth)

    beast_walk = [f"river_beast_walk_{i}" for i in range(4)]
    beast_attack = ["river_beast_windup", "river_beast_lunge", "river_beast_hurt"]
    for key, name in zip(beast_walk + beast_attack, ("踏地", "过步", "换脚", "前伸", "蓄势", "扑出", "回稳"), strict=True):
        image = crop(key)
        if key != "river_beast_hurt":
            rgba = np.array(image)
            _, labels, stats, _ = cv2.connectedComponentsWithStats(np.uint8(rgba[:, :, 3] > 0))
            rgba[labels != 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]), 3] = 0
            image = Image.fromarray(rgba)
        add(entries, key, f"水兽·{name}", image, (image.getbbox()[3] - image.getbbox()[1]) * .46,
            "enemy", *FRAMES[key]["pivot"])
    animations["river_beast_walk"] = dict(name_zh="水兽·行走", frames=beast_walk, loop=True, durationMs=[166, 167] * 2)
    expand_motion(entries, animations["river_beast_walk"], add, [2, 2, 2, 2])
    by_id = {entry[0]: entry for entry in entries}
    ids = []
    for phase, key in enumerate(beast_attack):
        _, name, image, pivot, _, _ = by_id[key]
        ids.append(key)
        for index, amount in enumerate(([.28, .59, .85, 1], [.38, .70, 1, .74], [.42, .77, 1, .68])[phase], 1):
            sprite, hip, floor = beast_pose(image, pivot, phase, amount)
            _, top, _, bottom = sprite.getbbox()
            cel = f"{key}_between_{index}"
            add(entries, cel, f"{name} {index + 1}", sprite, (bottom - top) * .46, "enemy", hip, floor)
            ids.append(cel)
    animations["river_beast_attack"] = dict(name_zh="水兽·攻击", frames=ids, loop=False,
        keyFrames=beast_attack, phaseStarts=[0, 5, 10, 15], durationMs=[52] * 5 + [38] * 5 + [56] * 5)

    sprite_width = 3800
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
        "revision": "20261201-7",
        "size": list(sheet.size),
        "frames": [frame for frame, _ in placed],
        "animations": animations,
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
    export_zip(ROOT, entries, metadata)
    export_previews(ROOT, entries, animations)


if __name__ == "__main__":
    build()
