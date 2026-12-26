#!/bin/sh
# Makes hummingbird-clip.exe, the small Windows program that notices when a clip is pasted, in the folder given or in build/bin. Needs gcc-mingw-w64-x86-64.
set -e
cd "$(dirname "$0")"
to="${1:-../bin}"
mkdir -p "$to"
x86_64-w64-mingw32-windres clip.rc -O coff -o "$to/clip.res"
x86_64-w64-mingw32-gcc -Os -s -Wall -municode -mwindows -Wl,--dynamicbase,--nxcompat clip.c "$to/clip.res" -o "$to/hummingbird-clip.exe" -lshell32 -luser32 -lgdi32
rm "$to/clip.res"
