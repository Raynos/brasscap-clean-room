"""A sheet that shows its teeth, on a face that rests with its lips shut: the lower lip's skin would carry the painted teeth.
The painted lower lip is drawn up over them, to where the lower lip of the mesh begins.

In the person's file, "grin": [[away, top, lip, foot], ...] in 4096ths of the map, from the middle of the mouth out to its corner:
  away  how far from the middle; top  where the mesh's lower lip begins; lip, foot  the upper and the lower edge of the painted one
To read them off, draw the mesh's triangles over the finished map."""
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter


def shut(colour, table, noise):
    size = colour.shape[0]
    away, top, lip, foot = np.array(table, float).T * size / 4096
    row, col = np.mgrid[0:size, 0:size].astype(np.float32)
    x = np.abs(col + .5 - size / 2)
    s, a, b = (np.interp(x, away, k).astype(np.float32) for k in (top, lip, foot))
    u = np.clip((row - s) / np.maximum(b - s, 1), 0, 1)
    there = a + (b - a) * u
    inside = (x < away[-1]) & (row > s - 6 * size / 4096) & (row < b)
    drawn = cv2.remap(colour, col, np.where(inside, there, row).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # pulled so far, its fine lines are gone: a few upright ones come back, and the edge at the seam is a little darker
    fine = gaussian_filter(noise, (9, 1.3))
    drawn = drawn * (1 + .05 * fine / fine.std() * np.sin(np.pi * u) - .30 * np.clip(1 - u / .22, 0, 1))[..., None]
    much = gaussian_filter(inside.astype(np.float32), (.8, 3)) * inside
    return colour * (1 - much[..., None]) + drawn * much[..., None]
