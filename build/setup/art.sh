#!/bin/sh
# Lays the pictures in art/ ready in the folder given, as plain pixels for setup.c, with their sizes in art.h. Needs ImageMagick.
set -e
cd "$(dirname "$0")"
to="$1"
mkdir -p "$to"
: > "$to/art.h"
for f in art/*.png; do
  n=$(basename "$f" .png); N=$(echo "$n" | tr a-z A-Z)
  convert "$f" -depth 8 "bgra:$to/$n.bin"
  identify -format "enum { ${N}_W = %w, ${N}_H = %h };\n" "$f" >> "$to/art.h"
done
echo '#define EVERY(X) X(FELT, "felt", FELT_W, FELT_H) X(THREAD, "thread", THREAD_W, THREAD_H) X(BACK1, "back1", BACK1_W, BACK1_H) X(BACK2, "back2", BACK2_W, BACK2_H) X(BODY, "body", BODY_W, BODY_H) X(EYE, "eye", EYE_W, EYE_H) X(WING1, "wing1", WING1_W, WING1_H) X(WING2, "wing2", WING2_W, WING2_H) X(WING3, "wing3", WING3_W, WING3_H) X(DIGITS, "digits", DIGITS_W, DIGITS_H) X(PERCENT, "percent", PERCENT_W, PERCENT_H) X(NAME, "hummingbird", HUMMINGBIRD_W, HUMMINGBIRD_H)' >> "$to/art.h"
