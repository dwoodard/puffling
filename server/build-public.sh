#!/usr/bin/env bash
# Builds public/ for hosting on Forge (or any PHP host): the website, the game,
# and the family code server, all on one address. Forge's web directory = /public.
# Run from anywhere: bash server/build-public.sh
set -euo pipefail
cd "$(dirname "$0")/.."

rm -rf public.new
mkdir public.new
cp index.html privacy.html terms.html maker.html maker.js editor.html editor.js admin.html admin.js sw.js public.new/
cp -R play public.new/play
cp server/lib.php server/claim.php server/family.php server/live.php public.new/

rm -rf public.old
[ -d public ] && mv public public.old
mv public.new public
rm -rf public.old
echo "public/ ready"
