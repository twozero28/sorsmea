#!/usr/bin/env bash
set -euo pipefail

tag=${1:?release tag required}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
test "$(uname -sm)" = 'Linux aarch64'
test ! -e public/hot
test -s public/build/manifest.json
test -s bootstrap/ssr/app.js
test -x target/release/sorsmea

stage=$(mktemp -d)
trap 'rm -r -- "$stage"' EXIT
mkdir -p "$stage"/{resources,bootstrap}
cp target/release/sorsmea package.json pnpm-lock.yaml pnpm-workspace.yaml "$stage/"
cp -R resources/views "$stage/resources/"
cp -R bootstrap/ssr "$stage/bootstrap/"
cp -R public "$stage/"
printf '%s %s\n' "$tag" "$(git rev-parse HEAD)" > "$stage/public/release.txt"
pnpm --dir "$stage" install --prod --ignore-scripts --frozen-lockfile

mkdir dist
archive="sorsmea-$tag-linux-arm64.tar.gz"
tar -C "$stage" -czf "dist/$archive" .
(cd dist && sha256sum "$archive" > SHA256SUMS)
