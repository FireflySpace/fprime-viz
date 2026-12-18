#!/bin/sh
# Packages the VS Code extension as one file that installs with "Install from VSIX…":
#
#   tools/package-vscode.sh     writes release/fprime-viz-vscode-<version>-fpp<fpp version>.vsix
#
# The extension carries the whole packaged tool (viewer, command-line tool, jars), so a
# machine that uses it needs nothing else where the package has a native exporter for it,
# and only Java 23 or newer elsewhere. Needs what tools/package.sh needs.
set -e
repo="$(cd "$(dirname "$0")/.." && pwd)"
PATH="$HOME/.local/node/bin:$PATH"

"$repo/tools/package.sh"
version="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$repo/viewer/package.json" | head -1)"
fpp="$(cat "$repo/tools/bin/fpp.version")"
name="fprime-viz-$version-fpp$fpp"

cd "$repo/vscode"
rm -rf tool && mkdir tool
tar -xzf "$repo/release/$name.tar.gz" -C tool --strip-components=1
cp "$repo/LICENSE" "$repo/NOTICE" .
[ -d node_modules ] || npm ci --silent
echo "Building the extension"
npm run --silent build
out="$repo/release/fprime-viz-vscode-$version-fpp$fpp.vsix"
npx --no-install vsce package "$version" --no-git-tag-version --no-update-package-json \
  --no-dependencies --allow-missing-repository --skip-license -o "$out" >/dev/null
echo "Wrote release/$(basename "$out") ($(du -h "$out" | cut -f1))"
