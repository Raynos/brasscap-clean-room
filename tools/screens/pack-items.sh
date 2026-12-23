#!/usr/bin/env bash
# The sorted names correspond to the six-column sheet in ui/item-art.ts.
set -euo pipefail
export LC_ALL=C
files=(docs/v3/art/game/item-*.png)
test "${#files[@]}" -eq 26
magick montage "${files[@]}" -background none -tile 6x5 -geometry 128x128+0+0 miff:- |
  magick - -strip -quality 87 -define webp:method=6 public/items.webp
test "$(wc -c < public/items.webp)" -le 220000
magick identify public/items.webp
