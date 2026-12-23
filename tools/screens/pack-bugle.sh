#!/usr/bin/env bash
set -euo pipefail
mkdir -p public/bugle
for picture in docs/v3/art/game/news-*.png; do
  target="public/bugle/$(basename "$picture")"
  magick "$picture" -resize 576x384 -colorspace Gray -level 18%,98% -depth 2 -strip "$target"
done
