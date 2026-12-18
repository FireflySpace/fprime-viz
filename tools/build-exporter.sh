#!/bin/sh
# Builds the exporter (fpp-to-model) against a chosen version of JPL's FPP compiler.
#
#   tools/build-exporter.sh --project <dir>   match the FPP version that F Prime project uses
#   tools/build-exporter.sh --fprime <dir>    match the FPP version that F Prime checkout pins
#   tools/build-exporter.sh --fpp <version>   a specific FPP release (4.0.0a2) or git ref
#   tools/build-exporter.sh                   the FPP version pinned by upstream/fprime
#
# The exporter uses the compiler as a library, so the two must match: an exporter built on
# an older compiler rejects newer FPP syntax. The version built is recorded in
# tools/bin/fpp.version, and fprime-viz warns when a project pins a different one.
#
# Needs git, JDK 23 or newer and sbt.
set -e
repo="$(cd "$(dirname "$0")/.." && pwd)"
PATH="$HOME/.local/sbt/bin:$PATH"

# The FPP version an F Prime checkout pins in its requirements.txt
pinned() {
  sed -n 's/^fprime-fpp==\([^ ;]*\).*/\1/p' "$1/requirements.txt" 2>/dev/null | head -1
}

# The F Prime checkout a project uses, from its settings.ini
framework_of() {
  ini="$1/settings.ini"
  [ -f "$ini" ] || { echo "no settings.ini in $1" >&2; exit 1; }
  path="$(sed -n 's/^framework_path *[:=] *//p' "$ini" | head -1)"
  [ -n "$path" ] || path="./fprime"
  case "$path" in /*) echo "$path" ;; *) echo "$1/$path" ;; esac
}

version=""
case "$1" in
  --project) version="$(pinned "$(framework_of "$2")")" ;;
  --fprime)  version="$(pinned "$2")" ;;
  --fpp)     version="$2" ;;
  "")        version="$(pinned "$repo/upstream/fprime")" ;;
  *)         sed -n '2,12p' "$0"; exit 1 ;;
esac
[ -n "$version" ] || { echo "could not work out the FPP version; pass --fpp <version>" >&2; exit 1; }

java="$("$repo/tools/bin/java-for-fpp")"
JAVA_HOME="$(dirname "$(dirname "$java")")"
# sbt runs the first java on the PATH, whatever JAVA_HOME says
PATH="$JAVA_HOME/bin:$PATH"
export JAVA_HOME PATH

# Compiler source at that version
src="$repo/upstream/fpp"
[ -d "$src/.git" ] || git clone https://github.com/nasa/fpp.git "$src"
git -C "$src" fetch --tags --quiet 2>/dev/null || echo "(offline: using the FPP tags already fetched)"
ref="$version"
git -C "$src" rev-parse --verify --quiet "v$version^{commit}" >/dev/null && ref="v$version"
git -C "$src" rev-parse --verify --quiet "$ref^{commit}" >/dev/null \
  || { echo "FPP has no release or ref named $version" >&2; exit 1; }
work="$repo/exporter/target/fpp-src"
git -C "$src" worktree remove --force "$work" 2>/dev/null || true
rm -rf "$work"
git -C "$src" worktree add --detach --quiet "$work" "$ref"
described="$(git -C "$work" describe --tags --always)"
echo "Building the FPP compiler at $described"

(cd "$work/compiler" && sbt -batch assembly)
cp "$work"/compiler/tools/fpp/target/scala-*/fpp-assembly-*.jar "$repo/tools/bin/fpp.jar"
git -C "$src" worktree remove --force "$work"

echo "Building the exporter"
mkdir -p "$repo/exporter/lib"
ln -sf ../../tools/bin/fpp.jar "$repo/exporter/lib/fpp.jar"
(cd "$repo/exporter" && sbt -batch clean package)

echo "${described#v}" > "$repo/tools/bin/fpp.version"
# Native builds of the previous exporter no longer match (tools/build-native.sh makes new ones)
rm -rf "$repo/tools/bin/native"
echo "Done: exporter built on FPP ${described#v}"
