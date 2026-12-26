#!/bin/sh
# Makes hummingbird-setup.dll, the window that shows while the browser is installed, in build/setup/bin. Needs gcc-mingw-w64-i686 (NSIS is a 32-bit program) and ImageMagick.
set -e
cd "$(dirname "$0")"
sh art.sh "$PWD/bin"
for f in art/*.png; do n=$(basename "$f" .png); echo "$n RCDATA \"bin/$n.bin\""; done > bin/setup.rc
i686-w64-mingw32-windres bin/setup.rc -O coff -o bin/setup.res
i686-w64-mingw32-gcc -O2 -msse2 -mfpmath=sse -mstackrealign -s -shared -static-libgcc -Wall -Wno-unused-function -Wl,--dynamicbase,--nxcompat,--kill-at setup.c bin/setup.res -o bin/hummingbird-setup.dll -luser32 -lgdi32 -lole32 -luuid
ls -la bin/hummingbird-setup.dll
