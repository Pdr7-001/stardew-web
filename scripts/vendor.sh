#!/usr/bin/env bash
set -euo pipefail
dest="$1"
mkdir -p "$dest"
ref=2e533abf07934de4ef5c75c19b8a0e6a3dc5abf9
base="https://raw.githubusercontent.com/lybell-art/xnb-js/$ref"
for pair in 'dist/core/xnb-core.module.js core.js' 'dist/readers/xnb-readers.module.js readers.js' 'dist/plugins/stardewvalley/index.module.js stardew.js' 'LICENSE LICENSE' 'LICENSE-GPL.md LICENSE-GPL.md'; do
  read -r src target <<< "$pair"
  curl --fail --silent --show-error --location --retry 2 "$base/$src" -o "$dest/$target"
done
printf '%s\n' "Unmodified xnb.js modules, LGPL-3.0-or-later. Corresponding source: https://github.com/lybell-art/xnb-js/tree/$ref" > "$dest/SOURCE.txt"

# Pinned archive worker and its local WASM, with no runtime CDN dependency.
mkdir -p "$dest/archive"
archivebase="https://raw.githubusercontent.com/nika-begiashvili/libarchivejs/v2.0.2"
for file in worker-bundle.js libarchive.wasm; do
  curl --fail --silent --show-error --location --retry 2 "$archivebase/dist/$file" -o "$dest/archive/$file"
done
curl --fail --silent --show-error --location --retry 2 "$archivebase/LICENSE" -o "$dest/archive/LICENSE-libarchivejs"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm pack comlink@4.4.1 --pack-destination "$tmp" --silent >/dev/null
tar -xzf "$tmp/comlink-4.4.1.tgz" -C "$tmp"
cp "$tmp/package/dist/esm/comlink.mjs" "$dest/archive/"
cp "$tmp/package/LICENSE" "$dest/archive/LICENSE-comlink"
printf '%s\n' 'libarchive.js v2.0.2 (MIT), includes libarchive WASM; source: https://github.com/nika-begiashvili/libarchivejs/tree/v2.0.2' 'Comlink v4.4.1 (Apache-2.0); source: https://github.com/GoogleChromeLabs/comlink' > "$dest/archive/SOURCE.txt"
