#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Serve a temporary allowlisted copy, never the game files or .git.
public=$(mktemp -d)
trap 'rm -rf "$public"' EXIT
cp index.html styles.css "$public/"
mkdir "$public/src"
cp src/*.js "$public/src/"
bash scripts/vendor.sh "$public/vendor"
echo 'Abra http://127.0.0.1:8080'
python3 -m http.server 8080 --bind 127.0.0.1 --directory "$public"
