#!/bin/sh
# Makes hummingbird-clip.exe, the small Windows program that notices when a clip is pasted. Needs gcc-mingw-w64-x86-64.
set -e
cd "$(dirname "$0")"
mkdir -p "$1"
x86_64-w64-mingw32-windres clip.rc -O coff -o "$1/clip.res"
x86_64-w64-mingw32-gcc -Os -s -Wall -municode -mwindows -Wl,--dynamicbase,--nxcompat clip.c "$1/clip.res" -o "$1/hummingbird-clip.exe" -lshell32 -luser32
rm "$1/clip.res"
