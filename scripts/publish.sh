#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v gh >/dev/null || { echo 'Instale GitHub CLI (https://cli.github.com/) e execute gh auth login.' >&2; exit 1; }
gh auth status >/dev/null 2>&1 || gh auth login
owner=$(gh api user --jq .login)
repo="$owner/stardew-web"
if gh repo view "$repo" >/dev/null 2>&1; then echo "Já existe $repo. Não sobrescrevi o repositório." >&2; exit 1; fi
[[ ! -e .git ]] || { echo 'Use uma cópia nova deste pacote, sem .git.' >&2; exit 1; }
node --test tests/*.mjs
git init -b main
git add .gitignore README.md index.html styles.css package.json src/*.js scripts/*.sh tests/*.mjs .github/workflows/pages.yml
git -c user.name='Vale Web Developer' -c user.email='developer@localhost' commit -m 'Initial independent web engine'
gh repo create "$repo" --public --source=. --remote=origin --push
if gh api --method POST "repos/$repo/pages" -f build_type=workflow >/dev/null; then
  gh workflow run pages.yml --repo "$repo" || echo 'Inicie o workflow Pages pela aba Actions.'
else
  echo 'Ative Pages > Source > GitHub Actions nas configurações do repositório.' >&2
fi
printf 'Repositório: https://github.com/%s\nPágina prevista (após deploy): https://%s.github.io/stardew-web/\n' "$repo" "$owner"
