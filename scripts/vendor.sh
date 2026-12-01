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
