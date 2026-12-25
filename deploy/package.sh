#!/usr/bin/env bash
set -euo pipefail

tag=${1:?release tag required}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
test "$(uname -sm)" = 'Linux aarch64'
test ! -e public/hot
test -s public/build/manifest.json
test -s bootstrap/ssr/app.js
test -s bootstrap/apartments/run.js
test -s public/build/THIRD-PARTY.md
test -s bootstrap/ssr/THIRD-PARTY.md
test -x target/release/sorsmea

stage=$(mktemp -d)
trap 'rm -r -- "$stage"' EXIT
git -c tar.umask=0022 archive HEAD public resources/views | tar -x -C "$stage"
test -s "$stage/public/sw.js"
cp target/release/sorsmea LICENSE.md BRAND.md "$stage/"
printf '%s\n' '{"private":true,"type":"module"}' > "$stage/package.json"
mkdir -p "$stage"/{bootstrap/ssr,bootstrap/apartments,database,public/build}
cp bootstrap/apartments/{run.js,THIRD-PARTY.md} "$stage/bootstrap/apartments/"
cp database/apartments.sql deploy/sqlite.conf "$stage/database/"
cp -R bootstrap/ssr/{app.js,assets,THIRD-PARTY.md} "$stage/bootstrap/ssr/"
cp -R public/build/{assets,THIRD-PARTY.md} "$stage/public/build/"
printf '%s %s\n' "$tag" "$(git rev-parse HEAD)" > "$stage/public/release.txt"

# CSS에서 직접 참조하는 글꼴의 pnpm 원본 경로는 서버 매니페스트에 필요 없다.
node <<'JS' > "$stage/public/build/manifest.json"
const manifest = require('./public/build/manifest.json');
for (const key of Object.keys(manifest)) {
    if (key.startsWith('node_modules/') && /\.woff2?$/.test(key)) delete manifest[key];
}
console.log(JSON.stringify(manifest));
JS

cargo metadata --locked --format-version 1 --filter-platform aarch64-unknown-linux-gnu |
    python3 deploy/rust-notices.py > "$stage/THIRD-PARTY-RUST.txt"

if find "$stage" \( -name '*.map' -o -name node_modules -o -name '.env*' -o -name '*.env' \
    -o -name '*.sqlite*' -o -name '*.pem' -o -name '*.key' -o -name '*.p12' -o -name '*.pfx' -o -name .ssh \) -print -quit | grep -q .; then
    echo 'Release contains source maps, node_modules or private configuration' >&2
    exit 1
fi

mkdir dist
archive="sorsmea-$tag-linux-arm64.tar.gz"
tar -C "$stage" -czf "dist/$archive" .
(cd dist && sha256sum "$archive" > SHA256SUMS)
