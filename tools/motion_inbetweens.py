"""Draw transition cels from the existing painted silhouettes and their motion."""

import cv2
import numpy as np
from PIL import Image


def midpoint(first, second):
    """Align the hip and ground, then move paint with bidirectional optical flow."""
    left = 12 + round(max(first[3][0], second[3][0]))
    width = left + 12 + round(max(entry[2].width - entry[3][0] for entry in (first, second)))
    floor = 12 + max(entry[3][1] for entry in (first, second))
    height = floor + 12 + max(entry[2].height - entry[3][1] for entry in (first, second))

    def align(entry):
        image, (x, y) = entry[2:4]
        canvas = Image.new("RGBA", (width, height))
        canvas.paste(image, (left - round(x), floor - y))
        rgba = np.asarray(canvas).astype(np.float32) / 255
        rgba[:, :, :3] *= rgba[:, :, 3:]
        return rgba

    def luminance(rgba):
        grey = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2GRAY)
        return np.uint8(np.clip((grey * .70 + rgba[:, :, 3] * .30) * 255, 0, 255))

    a, b = align(first), align(second)
    a_grey, b_grey = luminance(a), luminance(b)
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    forward = flow.calc(a_grey, b_grey, None)
    backward = flow.calc(b_grey, a_grey, None)
    coords = np.dstack(np.meshgrid(np.arange(width, dtype=np.float32), np.arange(height, dtype=np.float32)))

    def sample(image, xy):
        return cv2.remap(image, xy, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def warp(image, direction, reverse):
        xy = coords - .5 * direction
        xy = coords - .5 * sample(direction, xy)
        motion = sample(direction, xy)
        error = np.linalg.norm(motion + sample(reverse, xy + motion), axis=2)
        return sample(image, xy), error

    a, error_a = warp(a, forward, backward)
    b, error_b = warp(b, backward, forward)
    # Avoid translucent duplicate limbs where the two warped silhouettes disagree.
    a_visible = a[:, :, 3] >= .5
    b_visible = b[:, :, 3] >= .5
    score_a = error_a + (1 - a[:, :, 3]) * 6
    score_b = error_b + (1 - b[:, :, 3]) * 6
    weight = np.clip(.5 + (score_b - score_a) / 5, 0, 1)
    weight = np.where(a_visible != b_visible, score_a < score_b, weight)[:, :, None]
    result = a * weight + b * (1 - weight)
    alpha = result[:, :, 3:]
    count, labels, stats, _ = cv2.connectedComponentsWithStats(np.uint8(alpha[:, :, 0] >= .25))
    for component in range(1, count):
        if stats[component, cv2.CC_STAT_AREA] < 12:
            alpha[labels == component] = 0
    result[:, :, :3] /= np.maximum(alpha, 1 / 255)
    return Image.fromarray(np.uint8(np.clip(result * 255 + .5, 0, 255))), left, floor


def expand_motion(entries, animation, add, transitions=None):
    """Split selected holds without changing the full clip's running time."""
    by_id = {entry[0]: entry for entry in entries}
    source = animation["frames"]
    animation["keyFrames"] = source
    timing = animation["durationMs"]
    lift = animation.get("previewLift")
    count = len(source) if animation["loop"] else len(source) - 1
    if transitions is None:
        transitions = range(count)
    ids, durations, heights = [], [], []
    for i, frame in enumerate(source):
        ids.append(frame)
        duration = timing[i]
        if lift:
            heights.append(lift[i])
        if i < count and i in transitions:
            j = (i + 1) % len(source)
            first, second = by_id[frame], by_id[source[j]]
            sprite, hip, floor = midpoint(first, second)
            transition = frame + "_between"
            _, top, _, bottom = sprite.getbbox()
            add(entries, transition, first[1] + " → " + second[1].split("·")[-1],
                sprite, (bottom - top) / 2, first[5], hip, floor)
            ids.append(transition)
            durations.append(duration // 2)
            duration -= duration // 2
            if lift:
                heights.append((lift[i] + lift[j]) / 2)
        durations.append(duration)
    animation["frames"] = ids
    animation["durationMs"] = durations
    if lift:
        animation["previewLift"] = heights


def adjust_head(image, center, standing_height, ratio):
    """Match the common head unit while leaving shoulders, torso and props in place."""
    rgba = np.asarray(image)
    half = round(standing_height * .061)
    sample = rgba[:, max(0, round(center) - half):round(center) + half, 3]
    crown = np.flatnonzero(np.count_nonzero(sample > 128, axis=1) > half // 2)
    if not crown.size:
        return image, 0
    size = standing_height * ratio
    neck = crown[0] + size
    target_ratio = .20
    scale = np.clip(target_ratio / ratio, .88, 1.14)
    x, y = np.meshgrid(np.arange(-6, image.width + 6, dtype=np.float32),
                       np.arange(-8, image.height, dtype=np.float32))
    side = np.clip(2 - np.abs(x - center) / (standing_height * .098), 0, 1)
    shoulder = np.clip((neck + size * .34 - y) / (size * .34), 0, 1)
    above_hair = np.clip((y - crown[0] + size * .75) / (size * .4), 0, 1)
    influence = side * shoulder * above_hair
    sx = x + (x - center) * (1 / scale - 1) * influence
    sy = y + (y - neck) * (1 / scale - 1) * influence
    color = rgba.astype(np.float32) / 255
    color[:, :, :3] *= color[:, :, 3:]
    warped = cv2.remap(color, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LINEAR)
    warped[:, :, :3] /= np.maximum(warped[:, :, 3:], 1 / 255)
    adjusted = Image.fromarray(np.uint8(np.clip(warped * 255 + .5, 0, 255)))
    bounds = adjusted.getbbox()
    if bounds is None:
        return image, 0
    return adjusted.crop(bounds), 6 - bounds[0]
