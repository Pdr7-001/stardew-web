#!/usr/bin/env bash
set -euo pipefail
dest="$1"
release="$2"
[[ "$release" =~ ^[a-zA-Z0-9-]+$ ]] || exit 1
mkdir -p "$dest/$release/src"
cp index.html styles.css "$dest/$release/"
cp src/*.js "$dest/$release/src/"
bash scripts/vendor.sh "$dest/$release/vendor"
# All dependencies inherit the version directory, including relative dynamic imports.
sed -e "s|href=\"styles.css|href=\"$release/styles.css|" -e "s|src=\"src/main.js|src=\"$release/src/main.js|" index.html > "$dest/index.html"
