#!/bin/sh
# Runs a test on a bare screen, with the real pointer out of the way in a corner so that it doesn't disturb the simulated one.
exec xvfb-run -a -s "-screen 0 1440x860x24 -noreset" sh -c 'xdotool mousemove 1439 859; node "$0"' "$1"
