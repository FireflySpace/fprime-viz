#!/bin/sh
# Publishes what is on the `release` branch (see publish-release.sh) as GitHub releases:
#
#   tools/publish-github-release.sh [notes.md]
#
# - v<version>: a release for that version, on the tag publish-release.sh put on main,
#   with the tarball and the VS Code extension. notes.md is its description. Left alone
#   if it exists already.
# - latest: one release that is updated every time. Its tag is moved to the release
#   commit and its files keep the same names, so these links always give the newest:
#     https://github.com/<owner>/<repo>/releases/download/latest/fprime-viz.tar.gz
#     https://github.com/<owner>/<repo>/releases/download/latest/fprime-viz.vsix
#   It carries GitHub's Latest badge, so .../releases/latest also leads to it.
#
# Both are built from origin/release as pushed, not from the working tree. Needs gh,
# logged in with permission to write to the repository.
set -e
repo="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo"
command -v gh >/dev/null 2>&1 || { echo "gh (the GitHub CLI) is needed" >&2; exit 1; }
notes="$1"
[ -z "$notes" ] || [ -f "$notes" ] || { echo "no notes file $notes" >&2; exit 1; }

git fetch -q origin release --tags
ref="refs/remotes/origin/release"
sha="$(git rev-parse "$ref")"
short="$(git rev-parse --short "$ref")"
version="$(git show "$ref:VERSION")"
fpp="$(git show "$ref:lib/fpp.version")"
[ "$(git rev-parse -q --verify "refs/tags/v$version-release^{commit}")" = "$sha" ] \
  || { echo "origin/release ($short) is not tagged v$version-release; run publish-release.sh and push first" >&2; exit 1; }
git rev-parse -q --verify "refs/tags/v$version" >/dev/null \
  || { echo "there is no tag v$version on main; run publish-release.sh and push first" >&2; exit 1; }
git ls-remote --exit-code -q origin "refs/tags/v$version" >/dev/null \
  || { echo "tag v$version is not pushed; git push origin v$version v$version-release" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# A tarball of the branch without the extension (which is its own file), and the extension
pack() {
  git archive --format=tar --prefix="$1/" "$ref" -- . ':(exclude)fprime-viz.vsix' | gzip -9 > "$work/$2"
}
name="fprime-viz-$version-fpp$fpp"
pack "$name" "$name.tar.gz"
git show "$ref:fprime-viz.vsix" > "$work/fprime-viz-vscode-$version-fpp$fpp.vsix"
pack fprime-viz fprime-viz.tar.gz
cp "$work/fprime-viz-vscode-$version-fpp$fpp.vsix" "$work/fprime-viz.vsix"

if gh release view "v$version" >/dev/null 2>&1; then
  echo "Release v$version exists already; left as it is."
else
  [ -n "$notes" ] || { printf 'fprime-viz %s, built for FPP %s.\n\nPackaged from the release branch at %s.\n' "$version" "$fpp" "$short" > "$work/notes.md"; notes="$work/notes.md"; }
  gh release create "v$version" --verify-tag --latest=false --title "fprime-viz $version (FPP $fpp)" --notes-file "$notes" \
    "$work/$name.tar.gz" "$work/fprime-viz-vscode-$version-fpp$fpp.vsix" >/dev/null
  echo "Created release v$version."
fi

# The latest release: move its tag, then replace its files and description
git tag -f latest "$sha" >/dev/null
git push -q -f origin refs/tags/latest
base="$(gh repo view --json url -q .url)/releases/download/latest"
cat > "$work/latest.md" <<EOF
The newest fprime-viz, updated with every release. It is now **$version** (FPP $fpp), the release branch at $short.

These links always give the newest version:

- Command-line tool: $base/fprime-viz.tar.gz (unpacks to \`fprime-viz/\`; run \`fprime-viz/bin/fprime-viz\`)
- VS Code extension: $base/fprime-viz.vsix (Extensions › … › Install from VSIX…)

For a fixed version, use the v$version release or the \`release\` branch.
EOF
if gh release view latest >/dev/null 2>&1; then
  gh release edit latest --latest --title "fprime-viz latest ($version)" --notes-file "$work/latest.md" >/dev/null
  gh release upload latest --clobber "$work/fprime-viz.tar.gz" "$work/fprime-viz.vsix" >/dev/null
else
  gh release create latest --verify-tag --latest --title "fprime-viz latest ($version)" --notes-file "$work/latest.md" \
    "$work/fprime-viz.tar.gz" "$work/fprime-viz.vsix" >/dev/null
fi
echo "Release latest now holds $version ($short)."
