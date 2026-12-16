#!/bin/sh
# Builds the site folder from src/. Usage: ./build.sh
set -e
cd "$(dirname "$0")"
B=$(date -u +%Y%m%d%H%M)
mkdir -p docs
npx esbuild src/app.js --bundle --format=esm --minify --target=es2020 --outfile=docs/app.js --log-level=warning
for f in index.html sw.js; do sed "s/__BUILD__/$B/g" src/$f > docs/$f; done
cp src/style.css src/manifest.webmanifest docs/
[ -f docs/config.js ] || cp src/config.js docs/config.js
touch docs/.nojekyll
echo "built $B"
