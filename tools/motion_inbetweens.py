"""Draw transition cels from the existing painted silhouettes and their motion."""

import cv2
import numpy as np
from PIL import Image


def inbetweens(first, second, samples, grounded, protect_feet):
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

    def warp(image, direction, reverse, fraction):
        xy = coords - fraction * direction
        xy = coords - fraction * sample(direction, xy)
        motion = sample(direction, xy)
        error = np.linalg.norm(motion + sample(reverse, xy + motion), axis=2)
        return sample(image, xy), error

    for index in range(1, samples + 1):
        t = index / (samples + 1)
        warped_a, error_a = warp(a, forward, backward, t)
        warped_b, error_b = warp(b, backward, forward, 1 - t)
        alpha_a, alpha_b = warped_a[:, :, 3], warped_b[:, :, 3]
        score_a = error_a * t + (1 - alpha_a) * 4 + t * 2
        score_b = error_b * (1 - t) + (1 - alpha_b) * 4 + (1 - t) * 2
        weight = np.clip(1 - t + (score_b - score_a) / 6, 0, 1)
        # Use the stronger silhouette at an occlusion instead of stacking two outlines.
        separate = (alpha_a >= .5) != (alpha_b >= .5)
        weight = np.where(separate, score_a < score_b, weight)[:, :, None]
        result = warped_a * weight + warped_b * (1 - weight)
        if protect_feet:
            # Take both legs from the same drawing so a passing ankle cannot pick up a second sole.
            legs = np.clip((coords[:, :, 1] - floor + 52) / 15, 0, 1)[:, :, None]
            intact = warped_a if t <= .5 else warped_b
            result = result * (1 - legs) + intact * legs
            if split_sole(result, left, floor):
                continue
        result = clean_contour(result)
        if grounded:
            result = pin_sole(result, coords, left, floor)
        yield index, to_image(result), left, floor


def clean_contour(result):
    alpha = result[:, :, 3]
    count, labels, stats, _ = cv2.connectedComponentsWithStats(np.uint8(alpha >= .23))
    for component in range(1, count):
        if stats[component, cv2.CC_STAT_AREA] < 13:
            detached = np.uint8(labels == component)
            alpha[cv2.dilate(detached, np.ones((3, 3), np.uint8)) == 1] = 0
    result[:, :, :3] = np.minimum(result[:, :, :3], alpha[:, :, None])
    return result


def split_sole(rgba, hip, floor):
    """Detect a floating fragment in the foot area before it reaches the atlas."""
    left, right = max(0, hip - 70), hip + 90
    bottom = min(rgba.shape[0], floor + 5)
    alpha = rgba[:bottom, left:right, 3]
    count, _, stats, _ = cv2.connectedComponentsWithStats(np.uint8(alpha >= .40))
    for x, y, width, height, area in stats[1:count]:
        if floor - 33 <= y < floor and 14 <= area < 155 and width < 30 and height < 18:
            if x > 0 and x + width < alpha.shape[1] and y + height < bottom:
                return True
    return False


def pin_sole(rgba, coords, hip, floor):
    # A small vertical correction restores foot contact without shifting the hips or head.
    feet = rgba[:, max(0, hip - 67):hip + 51, 3]
    contact = np.flatnonzero(np.count_nonzero(feet > .55, axis=1) >= 5)
    if not contact.size:
        return rgba
    change = np.clip(floor - 2 - contact[-1], -5, 5)
    xy = coords.copy()
    xy[:, :, 1] -= change * np.clip((coords[:, :, 1] - floor + 35) / 35, 0, 1)
    return cv2.remap(rgba, xy, None, cv2.INTER_LINEAR)


def to_image(rgba):
    rgba[:, :, :3] /= np.maximum(rgba[:, :, 3:], 1 / 255)
    return Image.fromarray(np.uint8(np.clip(rgba * 255 + .5, 0, 255)))


def tuck_rear_leg(image, hip):
    """Create the jump apex from the rising pose by folding the trailing shin up."""
    rgba = np.asarray(image).astype(np.float32) / 255
    rgba[:, :, :3] *= rgba[:, :, 3:]
    x, y = np.meshgrid(np.arange(image.width, dtype=np.float32), np.arange(image.height, dtype=np.float32))
    sx, sy = x.copy(), y.copy()
    for _ in range(8):
        rear = np.clip((hip + 4 - sx) / 36, 0, 1)
        leg = np.clip((sy - image.height + 80) / 80, 0, 1)
        influence = rear * leg * leg
        sx, sy = x - 12 * influence, y + 28 * influence
    return to_image(cv2.remap(rgba, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LINEAR))


def beast_pose(image, pivot, phase, amount):
    """Flex a single original drawing so the jaw, paws and fins retain their outlines."""
    rgba = np.asarray(image).astype(np.float32) / 255
    rgba[:, :, :3] *= rgba[:, :, 3:]
    y, x = np.indices((image.height + 24, image.width + 40), dtype=np.float32)
    x -= 20
    y -= 12
    hip, floor = pivot
    above_ground = np.clip((floor - y) / floor, 0, 1)
    shoulder = np.clip((x - hip + 25) / (image.width - hip + 25), 0, 1)
    if phase == 0:
        sx = x + 12 * amount * shoulder
        sy = y - amount * 27 * above_ground
    elif phase == 1:
        sx = x - 22 * amount * shoulder
        sy = y + 12 * amount * shoulder
    else:
        sx = x + 11 * amount * above_ground
        sy = y - amount * 19 * above_ground
    return to_image(cv2.remap(rgba, sx, sy, cv2.INTER_LINEAR)), hip + 20, floor + 12


def expand_motion(entries, animation, add, samples_by_phase, grounded=False, rejected=(), protect_feet=False):
    """Sample original drawings at smaller intervals within each motion phase."""
    by_id = {entry[0]: entry for entry in entries}
    source = animation["frames"]
    animation["keyFrames"] = source
    timing = animation["durationMs"]
    # Lift follows the key poses on its own continuous track, independent of the cel cadence.
    if "previewLift" in animation:
        animation["previewLiftTimes"] = [sum(timing[:i]) for i in range(len(source))]
    count = len(source) if animation["loop"] else len(source) - 1
    ids, durations, starts = [], [], []
    for i, frame in enumerate(source):
        starts.append(len(ids))
        ids.append(frame)
        duration = timing[i]
        samples = samples_by_phase[i] if i < count else 0
        marks = [0]
        if samples:
            j = (i + 1) % len(source)
            first, second = by_id[frame], by_id[source[j]]
            for part, sprite, hip, floor in inbetweens(first, second, samples, grounded, protect_feet):
                if (i + 1, part) in rejected:
                    continue
                transition = f"{frame}_between_{part}"
                _, top, _, bottom = sprite.getbbox()
                add(entries, transition, first[1] + " → " + second[1].split("·")[-1] + f" {part}",
                    sprite, (bottom - top) * first[4] / first[2].height, first[5], hip, floor)
                ids.append(transition)
                marks.append(round(duration * part / (samples + 1)))
        marks.append(duration)
        durations.extend(end - start for start, end in zip(marks, marks[1:]))
    animation["frames"] = ids
    animation["durationMs"] = durations
    animation["phaseStarts"] = [*starts, len(ids)]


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
