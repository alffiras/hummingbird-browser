#!/bin/sh
# Makes hummingbird-edge.node, which colours the thin edge of the page window on Windows, in the folder given or in build/bin. Needs gcc-mingw-w64-x86-64.
set -e
cd "$(dirname "$0")"
to="${1:-../bin}"
mkdir -p "$to"
x86_64-w64-mingw32-gcc -Os -s -Wall -shared -Wl,--dynamicbase,--nxcompat edge.c -o "$to/hummingbird-edge.node" -ldwmapi
