#!/bin/sh
# Runs tests one after the other, all of them to the end: sh test/run.sh t1 rooms setup
# One that fails is run a second time by itself, since a busy computer can keep a test waiting too long. It has to pass from beginning to end then.
cd "$(dirname "$0")/.."
one() {
  case $1 in
    setup) sh test/setup.sh;;
    rooms|clipdrag|words|windows|snap|notes|turn|fits|t3|browse|tools|dark|keys|between|stuck|dots|hold|small|wheel|phone|phonemove|loud|try|foldertry|searchtry|folderdrag|folderclick|low|auto) sh test/desk.sh "test/$1.js";;
    *) sh test/still.sh "test/$1.js";;
  esac
}
bad=
for n in "$@"; do
  echo "== $n"
  one "$n" || { echo "== $n, a second time"; one "$n" || bad="$bad $n"; }
done
[ -z "$bad" ] || { echo "FAILED TWICE:$bad"; exit 1; }
