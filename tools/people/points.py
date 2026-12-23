"""The 478 face points of a picture, from Google's MediaPipe face model (Apache 2.0). A tool only: nothing of it ships.

    python tools/faces/points.py model.task out.json name=picture[:x0,y0,x1,y1] ...
"""
import json
import sys

import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as tasks
from mediapipe.tasks.python import vision
from PIL import Image

_found = {}


def finder(model):
    if model not in _found:
        _found[model] = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
            base_options=tasks.BaseOptions(model_asset_path=str(model)), num_faces=1,
            min_face_detection_confidence=.2, min_face_presence_confidence=.2))
    return _found[model]


def points(model, picture, box=None):
    """an array of 478 x, y in pixels of the whole picture, or None. The picture is a PIL image"""
    im = picture.convert('RGB')
    box = box or (0, 0, im.width, im.height)
    crop = im.crop(box)
    k = max(1, 1000 / max(crop.size))
    big = crop.resize((round(crop.width * k), round(crop.height * k)), Image.LANCZOS)
    got = finder(model).detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(big))).face_landmarks
    if not got:
        return None
    return np.array([[box[0] + p.x * crop.width, box[1] + p.y * crop.height] for p in got[0]])


if __name__ == '__main__':
    out = {}
    for a in sys.argv[3:]:
        name, _, rest = a.partition('=')
        path, _, box = rest.partition(':')
        p = points(sys.argv[1], Image.open(path), tuple(int(v) for v in box.split(',')) if box else None)
        print(name, 'not found' if p is None else 'found')
        if p is not None:
            out[name] = p.tolist()
    json.dump(out, open(sys.argv[2], 'w'))
