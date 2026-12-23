#!/usr/bin/env bash
# New paintings can land before their matching inventory changes. Pack only
# the named cells, in the same order as the running game.
set -euo pipefail
export LC_ALL=C
files=()
while read -r name; do
  files+=("docs/v3/art/game/item-$name.png")
done < <(sed -n '/^export const SHEET = \[/,/^\] as const/p' src/ui/item-art.ts | grep -Eo "'[a-z-]+'" | tr -d "'")
test "${#files[@]}" -gt 0
rows=$(( (${#files[@]} + 5) / 6 ))
magick montage "${files[@]}" -background none -tile "6x$rows" -geometry 128x128+0+0 miff:- |
  magick - -strip -quality 82 -define webp:method=6 public/items.webp
test "$(wc -c < public/items.webp)" -le 220000
magick identify public/items.webp
