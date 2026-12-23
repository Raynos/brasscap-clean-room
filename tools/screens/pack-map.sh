#!/bin/bash
# Keep the painter's page at 1:2. Only the individual woodcuts are lifted
# from the illustrative guide. The centres and paths come from the world.
set -eu
cd "$(dirname "$0")/../.."
dir=docs/v3/art/game
mkdir -p public/map
magick "$dir/map-paper.jpg" -resize 640x1280 -strip -quality 77 public/map/paper.webp
cuts=()
for rect in 322x219+328+372 204x154+30+771 318x248+638+1037 368x224+555+1418 190x125+157+397 308x136+354+1648 330x122+192+229 161x170+849+185 164x204+88+982; do
  cuts+=( '(' "$dir/map-guide.jpg" -gravity NorthWest -crop "$rect" +repage -resize '192x132>' -gravity center -background '#eed3a4' -extent 192x132 ')' )
done
magick montage "${cuts[@]}" -tile 3x3 -geometry +0+0 -strip -quality 78 public/map/cuts.webp
for f in public/map/*.webp; do test "$(wc -c < "$f")" -lt 60000; done
