"""Prepare the approved painted cels at a fixed scale and export individual PNGs."""

import json
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image

from footwork import corrected_feet
from motion_inbetweens import adjust_head, expand_motion, tuck_rear_leg


WALK = ("第一步触地", "第一步承重", "第一步过步", "第一步前伸",
        "第二步触地", "第二步承重", "第二步过步", "第二步前伸")
JUMP = ("预备", "屈膝", "蹬地", "上升", "腾空", "伸脚", "触地屈膝", "回稳")
ATTACK = ("预备", "移重心", "收杆", "送杆", "出杆", "顺势", "收势", "回稳")
IDLE = ("静立", "吸气", "微抬", "舒展", "静立", "呼气", "微收", "回稳")
DZ = ("预备", "压低重心", "后脚发力", "低身腾空", "伸腿", "前脚触地", "屈膝缓冲", "回正")
JUMP_TIME = [92, 80, 72, 78, 105, 90, 95, 116]
ATTACK_TIME = [50, 44, 42, 38, 46, 40, 42, 58]
WALK_TIME = [105, 95, 102, 103, 105, 95, 102, 103]

# Row cuts are adjusted where a prop extends past the nominal tile edge.
CUTS = {
    ("azhao_carry_attack", 1): [0, 405, 788, 1152, 1536],
    ("azhao_unlit_attack", 1): [0, 420, 805, 1152, 1536],
    ("azhao_dodge", 0): [0, 384, 746, 1152, 1536],
    ("child", 0): [0, 403, 792, 1152, 1536],
    ("child", 1): [0, 403, 792, 1152, 1536],
}

# Coordinates come from the hips or the midpoint between planted feet,
# measured before trimming. Props do not influence the pivot or scale.
HIPS = {
    "boat_hand": [196, 208, 205, 209, 202, 207, 202, 210],
    "azhao_carry_idle": [175] * 8,
    "azhao_carry_run": [182, 182, 180, 174, 186, 182, 182, 184],
    "azhao_carry_jump": [162, 161, 163, 168, 166, 158, 158, 158],
    "azhao_carry_attack": [176, 173, 175, 174, 168, 171, 179, 180],
    "azhao_unlit_attack": [177, 183, 185, 180, 175, 184, 185, 182],
    "azhao_dodge": [154, 163, 166, 163, 170, 160, 165, 157],
    "azhao_unlit_walk": [166, 168, 170, 172, 166, 170, 170, 172],
    "azhao_unlit_jump": [157, 163, 167, 165, 160, 163, 166, 170],
    "azhao_unlit_idle": [171] * 8,
    "azhao_climb": [173, 175, 176, 177, 174, 174, 176, 173],
    "azhao_hang": [160] * 8,
    "azhao_pull": [162] * 8,
    "azhao_hurt": [159, 162, 165, 170, 172, 167, 164, 163],
    "qiliang_follow_jump": [175, 176, 182, 183, 184, 179, 181, 180],
}

# Keep torso scale fixed even when knees tuck or a prop reaches above the head.
STANDING_PIXELS = {
    "azhao_carry_idle": 420, "azhao_carry_run": 370, "azhao_carry_jump": 348,
    "azhao_carry_attack": 395, "azhao_unlit_attack": 371, "azhao_dodge": 400,
    "azhao_unlit_walk": 450, "azhao_unlit_jump": 455, "azhao_unlit_idle": 460,
    "azhao_climb": 420, "azhao_hang": 422, "azhao_pull": 413, "azhao_hurt": 461,
    "qiliang_follow_jump": 421,
}

# Measured on the painted model at standing scale. The first value locates
# the head in game pixels in front of the hip; the second excludes hats and ties.
HEAD_MODELS = {
    "qiliang_follow_jump": (17, .224), "qiliang_walk": (8, .218),
    "child": (9, .224), "dupo_idle": (13, .184), "ferryman": (17, .179),
    "boat_hand": (20, .184), "old_man": (16, .187), "teacher": (10, .190),
    "tea_woman": (5, .205), "grain_keeper": (8, .205), "craftsman": (9, .191),
    "azhao_carry_run": (19, .210), "azhao_carry_jump": (19, .212),
    "azhao_carry_attack": (9, .209), "azhao_unlit_attack": (8, .214),
    "azhao_unlit_walk": (12, .211), "azhao_unlit_jump": (17, .215),
    "azhao_climb": (5, .211), "azhao_dodge": (8, .210),
    "azhao_pull": (8, .215), "azhao_hurt": (9, .215),
}

# These gaps cross big silhouette changes. Preserve the original drawings
# across them to avoid smearing boots, crossing limbs, or bending a prop.
UNSAFE_GAPS = {
    "qiliang_follow_jump": (5,), "qiliang_walk": (2, 7),
    "dupo_idle_walk": (6, 8), "grain_keeper_walk": (3, 7),
    "ferryman_walk": (2, 7, 8), "teacher_walk": (3, 5, 7),
    "child_walk": (2, 7), "craftsman_walk": (2, 6), "old_man_walk": (2, 5, 7, 8),
    "tea_woman_walk": (2, 3, 8), "boat_hand_walk": (5, 7, 8),
    "azhao_carry_run": (3, 4, 8), "azhao_carry_jump": (3, 7), "azhao_carry_attack": (6,),
    "azhao_unlit_walk": (3, 5, 6, 7), "azhao_unlit_jump": (1, 4, 5, 6),
    "azhao_unlit_attack": (3, 4), "azhao_climb": (3,), "azhao_dodge": (3, 4, 7),
    "azhao_hang": (1, 2, 7), "azhao_hurt": (3,),
}

# Individual inbetweens rejected during the strip review, indexed by phase and within the gap.
REJECTED_CELS = {
    "dupo_idle_walk": ((2, 1),),
    "grain_keeper_walk": ((1, 2), (2, 2)),
    "craftsman_walk": ((5, 2),),
    "azhao_carry_jump": ((6, 3),),
    "azhao_hurt": ((1, 2),),
}

AZHAO = {
    "azhao_carry_idle": ("提灯待机", IDLE, [120] * 8, True, None, "azhao_idle_", ()),
    "azhao_carry_run": ("提灯跑步", WALK, [70] * 8, True, [1, 3, 7, 2, 1, 4, 7, 3], "azhao_run_", ()),
    "azhao_carry_jump": ("提灯跳跃", JUMP, JUMP_TIME, False, [0, 0, 9, 51, 91, 55, 0, 0],
                       None, ("azhao_jump_start", "azhao_jump_apex", "azhao_fall", "azhao_land")),
    "azhao_carry_attack": ("提灯攻击", ATTACK, ATTACK_TIME, False, None,
                         None, ("azhao_attack_windup", "azhao_attack_strike", "azhao_attack_recover")),
    "azhao_unlit_idle": ("无灯待机", IDLE, [120] * 8, True, None, "azhao_unlit_idle_cel_", ("azhao_unlit_idle",)),
    "azhao_unlit_walk": ("无灯行走", WALK, WALK_TIME, True, None, "azhao_unlit_walk_", ()),
    "azhao_unlit_jump": ("无灯跳跃", JUMP, JUMP_TIME, False, [0, 0, 9, 51, 91, 55, 0, 0],
                       None, ("azhao_unlit_jump", "azhao_unlit_fall", "azhao_unlit_land")),
    "azhao_unlit_attack": ("无灯攻击", ATTACK, ATTACK_TIME, False, None,
                         None, ("azhao_unlit_attack_windup", "azhao_unlit_attack")),
    "azhao_climb": ("攀爬", ("左手上探", "左脚抬起", "身体上移", "左脚承重", "右手上探", "右脚抬起", "身体上移", "右脚承重"),
                   [94] * 8, True, None, "azhao_climb_", ()),
    "azhao_dodge": ("闪避", DZ, [70, 60, 53, 55, 58, 65, 70, 95], False, [0, 0, 7, 23, 15, 0, 0, 0],
                   None, ("azhao_dodge",)),
    "azhao_hang": ("挂灯", ("提灯", "抬手", "举灯", "对准", "挂上", "松手", "收手", "回稳"),
                  [90, 75, 75, 85, 120, 90, 75, 110], False, None, None, ("azhao_hang",)),
    "azhao_pull": ("拉闸", ("扶稳", "移重心", "发力", "下拉", "稳住", "回正", "收力", "回稳"),
                  [80, 75, 65, 85, 120, 90, 75, 100], False, None, None, ("azhao_pull",)),
    "azhao_hurt": ("受击回稳", ("预备", "后仰", "后撤", "压低重心", "稳住", "抬身", "收脚", "回稳"),
                  [70, 70, 70, 70, 85, 85, 90, 100], False, None, None, ("azhao_hurt", "azhao_recover")),
}


def painted_frames(source, key, height, grade_cloth):
    with Image.open(source / (key + ".webp")) as sheet:
        width, row_height = sheet.size
        tile = width // 4
        row_height //= 2
        cels = []
        for index in range(8):
            row, col = divmod(index, 4)
            x = col * tile
            edges = CUTS.get((key, row), list(range(0, width + 1, tile)))
            cel = sheet.crop((edges[col], row * row_height, edges[col + 1], (row + 1) * row_height))
            box = cel.getbbox()
            if box is None:
                raise ValueError(f"Empty cel: {key}/{index + 1}")
            cels.append((cel.crop(box), x + HIPS.get(key, [180] * 8)[index] - edges[col] - box[0]))
    standing = STANDING_PIXELS.get(key, max(cel.height for cel, _ in cels))
    factor = 2 * height / standing
    sprites = []
    for cel, hip in cels:
        sprite = cel.resize(tuple(round(value * factor) for value in cel.size), Image.Resampling.LANCZOS)
        hip = hip * factor
        model = HEAD_MODELS.get(key)
        if model:
            offset, ratio = model
            sprite, shift = adjust_head(sprite, hip + offset * 2, height * 2, ratio)
            hip += shift
        sprite = grade_cloth(sprite, round(height * .43), .36)
        sprites.append((sprite, hip))
    yield from corrected_feet(key, sprites)


def replace_motion(entries, animations, source, add, residents, grade_cloth):
    jump = ("qiliang_jump_prepare", "qiliang_jump_start", "qiliang_jump_rise", "qiliang_jump_apex",
            "qiliang_fall", "qiliang_land", "qiliang_jump_recover")
    animations["qiliang_follow_jump"] = {
        "name_zh": "七两·跟跳", "frames": jump, "loop": False,
        "durationMs": [76, 78, 100, 119, 157, 100, 90],
        "previewLift": [0, 12, 64, 98, 52, 0, 0],
    }
    jump_labels = ("蓄力", "蹬地", "上升收腿", "腾空", "下落伸脚", "触地屈膝", "回稳")
    jump_cels = list(painted_frames(source, "qiliang_follow_jump", 97, grade_cloth))
    rising, pivot = jump_cels[3]
    jump_cels[5] = jump_cels[4]
    jump_cels[4] = tuck_rear_leg(rising, pivot), pivot
    for frame_id, label, (cel, hip) in zip(("qiliang_stand", *jump), ("站立", *jump_labels), jump_cels, strict=True):
        add(entries, frame_id, f"七两·{label}", cel, cel.height / 2, "support", hip, cel.height)

    walks = {"qiliang": ("七两", 97, 58)}
    for key, (name, _, _, height, foot) in residents.items():
        if foot is not None:
            walks[key] = (name, height, round(height * .46))
    for key, (name, height, stride) in walks.items():
        action = key + "_walk"
        ids = [f"{action}_{index}" for index in range(8)]
        title = "禾婶／搬运工" if key == "grain_keeper" else name
        animations[action] = {
            "name_zh": f"{title}·行走", "frames": ids, "durationMs": WALK_TIME, "fps": 9,
            "stride": stride, "loop": True,
        }
        images = painted_frames(source, action if key == "qiliang" else key, height, grade_cloth)
        for frame_id, label, (cel, hip) in zip(ids, WALK, images, strict=True):
            add(entries, frame_id, f"{name}·{label}", cel, cel.height / 2, "support", hip, cel.height)

    for action, (title, labels, timing, loop, lift, prefix, supersedes) in AZHAO.items():
        prefix = prefix or action + "_cel_"
        ids = [prefix + str(index) for index in range(8)]
        order = dict(name_zh="阿照·" + title, frames=ids, durationMs=timing, loop=loop, supersedes=supersedes)
        if lift:
            order["previewLift"] = lift
        animations[action] = order
        for frame_id, label, (cel, hip) in zip(ids, labels, painted_frames(source, action, 122, grade_cloth), strict=True):
            add(entries, frame_id, f"阿照·{title}·{label}", cel, cel.height / 2, "azhao", hip, cel.height)

    for action, animation in animations.items():
        skipped = UNSAFE_GAPS.get(action, ())
        target = 3 if action in ("boat_hand_walk", "azhao_carry_jump", "qiliang_follow_jump") else 2
        samples = [0 if phase in skipped else target for phase in range(1, len(animation["frames"]) + 1)]
        grounded = action.endswith(("_walk", "_idle", "_attack", "_pull", "_hang"))
        leg_motion = action.endswith(("_walk", "_run", "_jump", "_climb", "_dodge", "_hurt"))
        expand_motion(entries, animation, add, samples, grounded, REJECTED_CELS.get(action, ()), leg_motion)


def export_zip(root, entries, metadata):
    path = root / "visual-assets" / "river-town-motion.zip"
    cels = {entry[0]: entry[2] for entry in entries}
    with ZipFile(path, "w", ZIP_DEFLATED) as output:
        output.write(root / "assets/river_town_cast.png", "assets/river_town_cast.png")
        output.write(root / "visual-assets/01_角色/river_town_cast.atlas.json",
                     "visual-assets/01_角色/river_town_cast.atlas.json")
        output.write(root / "visual-assets/00_说明与清单/角色统一制作规范.md", "角色统一制作规范.md")
        for action, animation in metadata["animations"].items():
            for index, frame in enumerate(animation["frames"], 1):
                data = BytesIO()
                cels[frame].save(data, "PNG", optimize=True)
                output.writestr(f"关键帧/{action}/{index:02d}.png", data.getvalue())


def export_previews(root, entries, animations):
    directory = root / "visual-assets" / "motion"
    directory.mkdir(exist_ok=True)
    cels = {entry[0]: entry[2] for entry in entries}
    for action, animation in animations.items():
        images = [cels[key] for key in animation["frames"]]
        width = max(image.width for image in images)
        height = max(image.height for image in images)
        columns = 4
        rows = (len(images) + columns - 1) // columns
        sheet = Image.new("RGBA", (width * columns, height * rows))
        for index, image in enumerate(images):
            sheet.alpha_composite(image, (index % columns * width, index // columns * height))
        sheet.save(directory / (action + ".webp"), lossless=True, method=6, exact=True)
