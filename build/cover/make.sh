#!/bin/sh
# Makes hummingbird-cover.node, which holds the picture of the bar while the graphics process is renewed, in the folder given or in build/bin. Needs gcc-mingw-w64-x86-64.
set -e
cd "$(dirname "$0")"
to="${1:-../bin}"
mkdir -p "$to"
x86_64-w64-mingw32-gcc -Os -s -Wall -shared -Wl,--dynamicbase,--nxcompat cover.c -o "$to/hummingbird-cover.node" -lgdi32 -ldwmapi
