"""Local paint corrections for cels with unreadable near and far feet."""

import cv2
import numpy as np
from PIL import Image, ImageDraw

from motion_inbetweens import to_image


# Outlines and offsets are in painted-cel pixels relative to the hip and sole.
# The outline follows the ankle overlap, and the displacement tapers into the cuff.
FOOT_EDITS = {
    ("boat_hand", 1): (
        [(-38, -69), (-22, -64), (-15, -52), (-23, -36), (-23, -19),
         (-28, -10), (-55, -10), (-57, -50)], (-9, -11), False),
    ("boat_hand", 5): (
        [(-10, -60), (32, -62), (38, -5), (25, 2), (-7, 2),
         (-9, -11), (-19, -18), (-19, -25), (-12, -40)], (8, -14), True),
    ("dupo_idle", 1): (
        [(-24, -46), (-8, -49), (-6, -29), (-13, -22), (-19, -11),
         (-22, -6), (-45, -8), (-42, -32)], (-5, -7), False),
    ("grain_keeper", 5): (
        [(-23, -47), (-3, -45), (-1, -29), (1, -23), (-1, -14),
         (-10, -4), (-39, -6), (-38, -41)], (-7, -10), False),
}

# Donor paint from the same character restores a sole hidden by the original overlap.
SOLE_EDITS = {
    ("boat_hand", 2): (6, -83, -5, (-76, 75)),
    ("boat_hand", 5): (6, -12, -3, None),
    ("qiliang_walk", 5): (6, -33, -4, None),
    ("craftsman", 5): (1, -66, -5, None),
    ("azhao_unlit_walk", 5): (6, -65, -2, None),
    ("azhao_carry_jump", 6): (1, -53, 0, (-67, 71)),
}


def separate_foot(image, hip, outline, offset, foreground):
    """Repose the selected boot and lower shin while preserving the original paint."""
    width, height = image.size
    padding = 16
    canvas = Image.new("RGBA", (width + 2 * padding, height + padding))
    canvas.paste(image, (padding, 0))
    mask = Image.new("L", (canvas.width * 3, canvas.height * 3))
    ImageDraw.Draw(mask).polygon(
        [((x + hip + padding) * 3, (y + height) * 3) for x, y in outline], fill=255)
    mask = np.asarray(mask.resize(canvas.size, Image.Resampling.LANCZOS), dtype=np.float32) / 255
    paint = np.asarray(canvas, dtype=np.float32) / 255
    paint[:, :, :3] *= paint[:, :, 3:]
    selected = paint * mask[:, :, None]
    y, x = np.indices(mask.shape, dtype=np.float32)
    sy, sx = y, x
    cuff = height + min(y for _, y in outline)
    for _ in range(6):
        blend = np.clip((sy - cuff - 4) / 29, 0, 1)
        blend *= blend * (3 - 2 * blend)
        sx, sy = x - offset[0] * blend, y - offset[1] * blend
    moved = cv2.remap(selected, sx, sy, cv2.INTER_LINEAR)
    remaining = paint - selected
    top, bottom = (moved, remaining) if foreground else (remaining, moved)
    merged = top + bottom * (1 - top[:, :, 3:])
    # At the fixed cuff the two pieces are complementary coverage of the same paint.
    merged = np.where(np.abs(sx - x)[:, :, None] + np.abs(sy - y)[:, :, None] < .25, paint, merged)
    return to_image(merged), hip + padding, height


def restore_sole(image, hip, donor, donor_hip, seam, offset, hip_range):
    aligned = Image.new("RGBA", image.size)
    aligned.paste(donor, (round(hip - donor_hip + offset), image.height - donor.height))
    top = image.height + seam
    left, right = hip_range or (-image.width, image.width)
    box = (max(0, round(hip + left)), top, min(image.width, round(hip + right)), image.height)
    original = image.crop(box)
    donor = aligned.crop(box)
    weight = np.broadcast_to(np.clip(np.arange(-seam) / 8, 0, 1)[:, None],
                             (original.height, original.width))
    shared = (np.asarray(original.getchannel("A")) > 128) & (np.asarray(donor.getchannel("A")) > 128)
    edge = np.clip((weight - .28) / .44, 0, 1)
    mask = Image.fromarray(np.uint8(255 * np.where(shared, weight, edge)))
    image.paste(Image.composite(donor, original, mask), box)
    return image


def corrected_feet(key, cels):
    for pose, (image, hip) in enumerate(cels):
        edit = FOOT_EDITS.get((key, pose))
        if edit:
            image, hip, sole = separate_foot(image, hip, *edit)
            image = image.crop((0, 0, image.width, sole))
        correction = SOLE_EDITS.get((key, pose))
        if correction:
            donor, seam, offset, hip_range = correction
            image = restore_sole(image.copy(), hip, *cels[donor], seam, offset, hip_range)
        left, top, right, _ = image.getbbox()
        yield image.crop((left, top, right, image.height)), round(hip - left, 1)
