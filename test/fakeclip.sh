#!/bin/sh
# Stands in for hummingbird-clip.exe, which only runs on Windows: says it is ready, and says "pasted" when the file beside the picture appears.
# For a drag it says what is in the file FAKE_DROP names.
[ "$1" = drop ] && { cat "$FAKE_DROP"; exit; }
echo ready
( while [ -f "$2" ]; do [ -f "$(dirname "$2")/paste" ] && { rm "$(dirname "$2")/paste"; echo pasted; exit; }; sleep .05; done ) &
W=$!
cat >/dev/null
kill $W 2>/dev/null
