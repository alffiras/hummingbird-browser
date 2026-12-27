#!/bin/sh
# Runs a test on a small real desktop: a window manager, a compositor and a real pointer.
exec xvfb-run -a -s "-screen 0 1440x860x24 +extension Composite" sh -c 'openbox >/dev/null 2>&1 & sleep 1; picom --backend xrender --config /dev/null >/dev/null 2>&1 & sleep 1; xsetroot -solid "#6f8fb8" 2>/dev/null; xdotool mousemove 1439 859 2>/dev/null; node "$0"' "$1"
