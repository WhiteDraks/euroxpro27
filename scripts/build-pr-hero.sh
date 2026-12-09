#!/bin/sh
# Rebuilds pr-site/hero3d.js (the 3D tulip X on the PR booklet site) from
# pr-site/src/hero3d.js. Needs the repo's `three` package (npm ci) and esbuild.
set -e
cd "$(dirname "$0")/.."
npx --yes esbuild pr-site/src/hero3d.js --bundle --minify --format=esm --outfile=pr-site/hero3d.js
