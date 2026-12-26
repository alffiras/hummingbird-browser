#!/bin/sh
# Checks the picture the setup shows: sh test/setup.sh [folder for its frames] [how large] [seconds the work takes]
set -e
cd "$(dirname "$0")/.."
sh build/setup/art.sh "$PWD/build/setup/bin"
cc -O2 -Wall -Wno-unused-function test/setup.c -o build/setup/bin/look -lm
build/setup/bin/look "$@"
