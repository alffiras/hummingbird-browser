#!/bin/sh
# Makes hummingbird-edge.node, which keeps the light line away from the page window on Windows and reads what is behind the circle, in the folder given or in build/bin. Needs gcc-mingw-w64-x86-64.
set -e
cd "$(dirname "$0")"
to="${1:-../bin}"
mkdir -p "$to"
# without the C library, which it has no use for
x86_64-w64-mingw32-gcc -Os -s -Wall -shared -nostdlib -Wl,--dynamicbase,--nxcompat,--entry,0 edge.c -o "$to/hummingbird-edge.node" -ldwmapi -lgdi32 -luser32 -lkernel32
