#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

files=$1
version=$(jq -r .version app/tauri.conf.json)
tag="v$version"
repo=${GITHUB_REPOSITORY:-beduldul/alun}

draft=$(gh release view "$tag" --json isDraft -q .isDraft 2>/dev/null || true)
if [ "$draft" = false ]; then
  echo "$tag is already out."
  exit 0
fi

changes=$(awk -v v="## $version" '$0 == v { on = 1; next } /^## / { on = 0 } on' CHANGELOG.md)
if [ -z "${changes//[[:space:]]/}" ]; then
  echo "CHANGELOG.md has no section for $version."
  exit 1
fi

short=$(awk '/^- / { i = index($0, ". "); print i ? substr($0, 1, i - 1) : $0 }' <<< "$changes")

windows="Alun_${version}_x64-setup.exe"
mac="Alun_${version}_aarch64.app.tar.gz"
dmg="Alun_${version}_aarch64.dmg"
[ -f "$files/Alun.app.tar.gz" ] && mv "$files/Alun.app.tar.gz" "$files/$mac"
[ -f "$files/Alun.app.tar.gz.sig" ] && mv "$files/Alun.app.tar.gz.sig" "$files/$mac.sig"

jq -n --arg version "$version" --arg notes "$short" --arg date "$(date -u +%FT%TZ)" \
  --arg base "https://github.com/$repo/releases/download/$tag" \
  --arg windows "$windows" --rawfile windows_sig "$files/$windows.sig" \
  --arg mac "$mac" --rawfile mac_sig "$files/$mac.sig" \
  '{ version: $version, notes: $notes, pub_date: $date, platforms: {
    "windows-x86_64": { url: "\($base)/\($windows)", signature: $windows_sig },
    "darwin-aarch64": { url: "\($base)/\($mac)", signature: $mac_sig } } }' > "$files/latest.json"

{ echo "## What's new"; echo "$changes"; echo; cat .github/release.md; } > "$files/notes.md"
[ "$draft" = true ] && gh release delete "$tag" --yes
gh release create "$tag" --draft --target "${GITHUB_SHA:-main}" --title "Alun $version" --notes-file "$files/notes.md" \
  "$files/$windows" "$files/$dmg" "$files/$mac" "$files/latest.json"
gh release edit "$tag" --draft=false --latest
