#!/usr/bin/env bash
# The same sixteen squares serve CSS posters and the existing world print page.
set -euo pipefail
names=(jim kate deacon ezra hale cain abel bess hobb lou mccready crowe ash malone voss marshal)
files=()
for name in "${names[@]}"; do files+=("docs/v3/art/game/wanted-$name.png"); done
magick montage "${files[@]}" -background white -tile 4x4 -geometry 200x200+0+0 -colorspace Gray miff:- | magick - -threshold 54% -depth 1 -strip public/wanted.png
test "$(wc -c < public/wanted.png)" -le 120000
