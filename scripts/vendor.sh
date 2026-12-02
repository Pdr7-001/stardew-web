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

# Dedicated RAR 4/5 decoder, including solid archives. Bundle the browser-only ESM.
mkdir -p "$dest/rar"
npm install --prefix "$tmp/rar" --no-save --no-package-lock --no-audit --no-fund --ignore-scripts node-unrar-js@2.0.2 esbuild@0.25.12
rar="$tmp/rar/node_modules/node-unrar-js"
"$tmp/rar/node_modules/.bin/esbuild" "$rar/esm/index.esm.js" --bundle --platform=browser --format=esm --outfile="$dest/rar/unrar.mjs"
cp "$rar/esm/js/unrar.wasm" "$dest/rar/"
cp "$rar/LICENSE.md" "$dest/rar/LICENSE-node-unrar-js.md"
printf '%s\n' 'node-unrar-js v2.0.2 (MIT), UnRAR 6.1.7; source: https://github.com/YuJianrong/node-unrar.js/tree/v2.0.2' 'UnRAR source and license: https://www.rarlab.com/rar_add.htm' > "$dest/rar/SOURCE.txt"
