#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 1 ]]; then echo 'Uso: bash scripts/extract.sh "/caminho/da/instalacao"' >&2; exit 2; fi
game=$(realpath "$1")
[[ -d "$game/Content" ]] || { echo 'Content não encontrado.' >&2; exit 1; }
cd "$game"
if [[ ! -d 'Content (unpacked)' ]]; then
  if [[ -f StardewXnbHack.sh ]]; then bash ./StardewXnbHack.sh
  elif [[ -x StardewXnbHack ]]; then ./StardewXnbHack
  else printf '%s\n' 'Instale SMAPI e StardewXnbHack compatíveis na instalação local:' 'https://smapi.io/' 'https://github.com/Pathoschild/StardewXnbHack/releases' >&2; exit 1; fi
fi
[[ -d 'Content (unpacked)' ]] || { echo 'O extrator não gerou a pasta esperada.' >&2; exit 1; }
printf 'Importe no navegador a pasta: %s/Content (unpacked)\n' "$game"
find 'Content (unpacked)' -type f -iname '*.tmx' -print -quit | grep -q . || { echo 'Nenhum TMX encontrado. Verifique a extração.' >&2; exit 1; }
