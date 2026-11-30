#!/usr/bin/env bash
# Join shots into one contact sheet: tools/sheet.sh out name1 name2 ...
set -euo pipefail
out="$1"; shift
files=()
for n in "$@"; do files+=(".shots/${n}.png"); done
montage "${files[@]}" -tile "${#files[@]}x1" -geometry "${SHEET_W:-420}x+6+0" -background '#000' ".shots/${out}.png"
echo ".shots/${out}.png"
