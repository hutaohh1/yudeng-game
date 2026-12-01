"""Build the river-town sprite revisions from the original painted atlases."""

import json
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance


ROOT = Path(__file__).resolve().parents[1]
ART_SOURCE = ROOT / "tools/art-source"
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

# Landmarks in the unretouched paintings: hip X, split Y, knee Y, ankle Y,
# seam X at the split and at the ankle, foot centers, and world stride.
# The optional outline preserves the part of the walking stick below the cut.
WALK = {
    "qiliang": (109, 286, 315, 342, 97, 83, 35, 151, 58),
    "ferryman": (144, 350, 383, 422, 148, 139, 101, 191, 38),
    "grain_keeper": (132, 420, 443, 452, 124, 125, 111, 147, 24),
    "dupo_idle": (115, 355, 381, 407, 112, 111, 72, 163, 25,
                  ((125, 355), (147, 355), (118, 440), (100, 440))),
    "teacher": (165, 542, 583, 621, 170, 170, 119, 235, 28),
    "child": (169, 327, 371, 424, 120, 106, 59, 190, 42),
    "craftsman": (181, 519, 552, 610, 162, 149, 78, 264, 37),
    "old_man": (151, 448, 477, 517, 155, 156, 107, 217, 30,
                ((272, 448), (299, 448), (290, 551), (260, 551))),
    "tea_woman": (144, 494, 515, 538, 157, 159, 128, 191, 24),
    "boat_hand": (216, 439, 472, 524, 201, 192, 115, 285, 40),
}

# Body bob and each leg's knee travel, foot travel and lift, in source pixels.
JUMP = {
    "qiliang_jump_prepare": ("蓄力", 16, 11, (18, 24, 0), (17, -8, 0), 76, 0),
    "qiliang_jump_start": ("蹬地", -6, 18, (-9, -6, 6), (22, 1, 28), 78, 14),
    "qiliang_jump_rise": ("上升收腿", -4, 13, (7, 16, 33), (27, -16, 51), 135, 66),
    "qiliang_jump_apex": ("腾空屈膝", 0, 8, (15, 32, 53), (30, -26, 66), 145, 113),
    "qiliang_fall": ("下落伸脚", -4, -4, (0, 16, 20), (3, 21, 3), 175, 76),
    "qiliang_land": ("触地屈膝", 24, 21, (20, 32, 2), (26, 6, 0), 85, 0),
    "qiliang_jump_recover": ("回稳", 9, 7, (8, 29, 0), (10, -4, 0), 100, 0),
}

# Pelvis-aligned pivots on the four Game Creator poses. All four share a scale.
PAINTED_JUMP = {
    "qiliang_jump_start": (0, 0, 344, 568),
    "qiliang_jump_apex": (1, 0, 965, 566),
    "qiliang_fall": (0, 1, 324, 1195),
    "qiliang_land": (1, 1, 966, 1188),
}

PAINTED_RESIDENTS = {
    "ferryman": (0, 0, (188, 389, 432, 490, 193, 174, 92, 273, 38)),
    "child": (1, 0, (196, 366, 418, 475, 181, 176, 99, 262, 42)),
    "boat_hand": (0, 1, (193, 466, 493, 516, 184, 188, 92, 301, 40)),
    "old_man": (1, 1, (156, 443, 475, 513, 158, 164, 100, 232, 30,
                       ((286, 443), (313, 443), (302, 545), (279, 545)))),
}

WALK_NAMES = ("左脚触地", "左脚承重", "右脚过步", "左脚蹬地",
              "右脚触地", "右脚承重", "左脚过步", "右脚蹬地")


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


class PaintedPose:
    pad = 108

    def __init__(self, image, original_height, landmarks, display_height):
        hip, cut, knee, ankle, seam_top, seam_foot, left, right, stride, *prop = landmarks
        shift = original_height - image.height
        self.cut, self.knee, self.ankle = (value - shift for value in (cut, knee, ankle))
        self.image = image
        self.height = display_height
        self.stride = stride
        self.feet = left, right
        self.anchor = hip, image.getbbox()[3]
        self.scale = display_height / self.anchor[1]

        lower = Image.new("L", image.size)
        ImageDraw.Draw(lower).rectangle((0, self.cut, image.width, image.height), fill=255)
        prop_mask = Image.new("L", image.size)
        if prop:
            ImageDraw.Draw(prop_mask).polygon([(x, y - shift) for x, y in prop[0]], fill=255)
        lower = ImageChops.subtract(lower, prop_mask)
        left_mask = Image.new("L", image.size)
        ImageDraw.Draw(left_mask).polygon(
            [(0, self.cut), (seam_top, self.cut), (seam_foot, self.ankle),
             (seam_foot, image.height), (0, image.height)], fill=255)
        right_mask = ImageChops.subtract(lower, left_mask)
        self.legs = tuple(self.mask(mask) for mask in (ImageChops.multiply(lower, left_mask), right_mask))
        self.soles = tuple(leg.getbbox()[3] for leg in self.legs)
        self.prop = self.mask(prop_mask)
        self.size = image.width + 2 * self.pad, image.height + 2 * self.pad

    def mask(self, mask):
        layer = self.image.copy()
        layer.putalpha(ImageChops.multiply(layer.getchannel("A"), mask))
        return layer

    def frame(self, bob, left, right, lean=0):
        result = Image.new("RGBA", self.size)
        w = self.size[0]
        top = self.pad + bob
        shoulder = round(self.cut * .50)
        a, b = self.pad + lean, self.pad
        upper_mesh = [
            ((0, top, w, top + shoulder), (-a, 0, -a, shoulder, w-a, shoulder, w-a, 0)),
            ((0, top + shoulder, w, top + self.cut),
             (-a, shoulder, -b, self.cut, w-b, self.cut, w-a, shoulder)),
        ]
        result.alpha_composite(self.image.transform(self.size, Image.Transform.MESH, upper_mesh, resample=RESAMPLE))
        for index in (0, 1):
            knee_x, foot_x, lift = (left, right)[index]
            floor_offset = self.anchor[1] - self.soles[index] - lift
            # A rigid shoe, a flexible shin, and a shared upper seam.
            rows = [(self.cut, 0, bob),
                    (self.knee, knee_x, round(bob * .55 + floor_offset * .30)),
                    (self.ankle, foot_x, floor_offset),
                    (self.image.height, foot_x, floor_offset)]
            mesh = []
            for (y0, x0, dy0), (y1, x1, dy1) in zip(rows, rows[1:]):
                # Keep the row transform invertible for a sharply tucked knee.
                top = self.pad + y0 + dy0
                bottom = max(top + 1, self.pad + y1 + dy1)
                a, b = self.pad + x0, self.pad + x1
                mesh.append(((0, top, w, bottom), (-a, y0, -b, y1, w-b, y1, w-a, y0)))
            layer = self.legs[index].transform(self.size, Image.Transform.MESH, mesh, resample=RESAMPLE)
            result.alpha_composite(layer)
        result.alpha_composite(self.prop, (self.pad, self.pad + bob))
        return result

    def walk(self, index):
        phase = index % 4 / 4
        scale = self.scale
        half_step = self.stride / (4 * scale)
        travel = half_step * (1 - 2 * phase)
        lift = (0, .70, 1, .63)[index % 4] * min(7, self.stride * .14) / scale
        bob = round((0, 1.0, -.6, -.5)[index % 4] / scale)
        stance = index // 4
        offsets = []
        for leg, source_foot in enumerate(self.feet):
            depth = (-.7 if leg == 0 else .7) / scale
            x = self.anchor[0] + depth - source_foot
            planted = leg == stance
            foot = x + (travel if planted else -travel)
            knee = foot * .39 + (0 if planted else lift * .46)
            offsets.append((round(knee), round(foot), round(0 if planted else lift)))
        return self.frame(bob, *offsets, lean=round((0, 1.1, .6, .2)[index % 4] / scale))


def painted_palette(image):
    return ImageEnhance.Color(image).enhance(.87)


def sheet_cell(sheet, col, row):
    width, height = sheet.width // 2, sheet.height // 2
    left, top = col * width, row * height
    return sheet.crop((left, top, left + width, top + height)), left, top


def add(entries, key, name, image, display_height, category, foot_x=None, foot_y=None):
    bbox = image.getbbox(alpha_only=True)
    if bbox is None:
        raise ValueError(f"Empty sprite: {key}")
    if foot_x is None:
        foot_x = (bbox[0] + bbox[2]) / 2
    if foot_y is None:
        foot_y = bbox[3]
    entries.append((key, name, image.crop(bbox), [round(foot_x - bbox[0], 1), foot_y - bbox[1]], display_height, category))


def add_pose(entries, key, name, rig, image):
    # Bake all frames at the same two pixels per game unit before tight packing.
    factor = rig.scale * 2
    image = image.resize(tuple(round(n * factor) for n in image.size), Image.Resampling.LANCZOS)
    anchor_x, anchor_y = (round((rig.pad + point) * factor) for point in rig.anchor)
    height = image.getbbox()[3] - image.getbbox()[1]
    add(entries, key, name, image, height / 2, "support", anchor_x, anchor_y)


def add_painted_jump(entries, key, name, sheet):
    col, row, x, y = PAINTED_JUMP[key]
    source, left, top = sheet_cell(sheet, col, row)
    scale = .40
    sprite = painted_palette(source).resize(
        (round(source.width * scale), round(source.height * scale)), Image.Resampling.LANCZOS)
    bbox = sprite.getbbox()
    add(entries, key, name, sprite, (bbox[3] - bbox[1]) / 2, "support",
        round((x - left) * scale), round((y - top) * scale))


def add_walk(entries, animations, key, name, rig):
    keys = []
    for index, phase in enumerate(WALK_NAMES):
        frame_id = f"{key}_walk_{index}"
        add_pose(entries, frame_id, f"{name}·{phase}", rig, rig.walk(index))
        keys.append(frame_id)
    animations[f"{key}_walk"] = {
        "name_zh": f"{name}·行走", "frames": keys, "fps": 9, "loop": True,
        "stride": rig.stride,
    }


def build():
    entries = []
    animations = {}
    with Image.open(ART_SOURCE / "azhao_dodge.png") as source:
        dodge = painted_palette(source).resize((376, 242), Image.Resampling.LANCZOS)
        add(entries, "azhao_dodge", "阿照·闪避", dodge, 85, "azhao", 202)
    qiliang_rig = None
    for key, (center, collar) in QILIANG_HEADS.items():
        image = head_proportion(crop(key), center, collar, .77, .82)
        image = grade_cloth(image, round(collar * .77), .75)
        if key == "qiliang_walk_0":
            qiliang_rig = PaintedPose(image, crop(key).height, WALK["qiliang"], 97)
        if "_walk_" in key:
            continue
        name = {
            "qiliang_idle": "七两·看账簿",
            "qiliang_inspect": "七两·检查机关",
            "qiliang_channel": "七两·入灯施法",
            "qiliang_rest": "七两·休息",
        }[key]
        height = 97 if key.endswith(("idle", "channel")) else 71
        add(entries, key, name, image, height, "support")
    with Image.open(ART_SOURCE / "qiliang_jump.png") as jump_sheet:
        for key, (name, bob, lean, left, right, _, _) in JUMP.items():
            name = "七两·" + name
            if key in PAINTED_JUMP:
                add_painted_jump(entries, key, name, jump_sheet)
            else:
                add_pose(entries, key, name, qiliang_rig, qiliang_rig.frame(bob, left, right, lean))
    animations["qiliang_follow_jump"] = {
        "name_zh": "七两·跟跳", "frames": list(JUMP), "loop": False,
        "durationMs": [pose[-2] for pose in JUMP.values()],
        "previewLift": [pose[-1] for pose in JUMP.values()],
    }
    add_walk(entries, animations, "qiliang", "七两", qiliang_rig)
    with Image.open(ART_SOURCE / "resident_walk.png") as source:
        resident_sheet = source.copy()
    for key, (name, center, collar, height) in RESIDENTS.items():
        image = crop(key)
        scale = max(.76 if key == "child" else .90, min(1, .19 * image.height / collar))
        image = grade_cloth(head_proportion(image, center, collar, scale, .84 if key == "child" else .94),
                            round(collar * scale), .65)
        foot = FRAMES[key]["pivot"][0]
        if foot <= 1:
            foot *= image.width
        if key in WALK:
            name = name.split("·")[-1] if key != "dupo_idle" else "渡婆"
            foot = WALK[key][0]
            if key in PAINTED_RESIDENTS:
                col, row, landmarks = PAINTED_RESIDENTS[key]
                sprite, _, _ = sheet_cell(resident_sheet, col, row)
                sprite = painted_palette(sprite.crop(sprite.getbbox()))
                rig = PaintedPose(sprite, sprite.height, landmarks, height)
            else:
                rig = PaintedPose(image, crop(key).height, WALK[key], height)
            walk_name = "禾婶／搬运工" if key == "grain_keeper" else name
            add_walk(entries, animations, key, walk_name, rig)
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
        "revision": "20261201-3",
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


if __name__ == "__main__":
    build()
