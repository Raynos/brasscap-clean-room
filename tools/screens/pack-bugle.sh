#!/usr/bin/env bash
set -euo pipefail
mkdir -p public/bugle
for picture in docs/v3/art/game/news-*.png; do
  target="public/bugle/$(basename "$picture")"
  magick "$picture" -resize 600x400 -colorspace Gray -threshold 55% -depth 1 -strip "$target"
done
