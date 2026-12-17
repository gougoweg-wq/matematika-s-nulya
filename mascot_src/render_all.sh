#!/bin/zsh
cd /private/tmp/claude-501/s/784257156949/scratchpad/blender
B=/opt/homebrew/bin/blender
clips=(idle fly wave point draw cheer think oops)
[ $# -gt 0 ] && clips=("$@")
for c in $clips; do $B -b --python mascot.py -- render $c 640 40 > log_$c.txt 2>&1; grep CLIP_DONE log_$c.txt; done
