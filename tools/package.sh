#!/bin/sh
# Packages a release that runs with only Node (18 or newer): nothing to compile or
# download on the machine that uses it. It carries the native exporters found in
# tools/bin/native (tools/build-native.sh); on any other kind of machine the release
# runs the exporter's jar, which needs Java (23 or newer).
#
#   tools/package.sh            writes release/fprime-viz-<version>-fpp<fpp version>.tar.gz
#
# Run tools/build-exporter.sh first to choose the FPP version the release is for.
# Needs Node 22.18 or newer and the viewer's dependencies (cd viewer && npm ci).
set -e
repo="$(cd "$(dirname "$0")/.." && pwd)"
PATH="$HOME/.local/node/bin:$PATH"

[ -f "$repo/tools/bin/fpp.jar" ] && [ -f "$repo/exporter/target/fpp-to-model.jar" ] && [ -f "$repo/tools/bin/fpp.version" ] \
  || { echo "the exporter is not built; run tools/build-exporter.sh first" >&2; exit 1; }

version="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$repo/viewer/package.json" | head -1)"
fpp="$(cat "$repo/tools/bin/fpp.version")"
name="fprime-viz-$version-fpp$fpp"
stage="$repo/release/$name"
rm -rf "$stage" "$repo/release/$name.tar.gz"
mkdir -p "$stage/bin" "$stage/lib"

echo "Building the viewer"
(cd "$repo/viewer" && npm run --silent build >/dev/null)
cp -R "$repo/viewer/dist" "$stage/lib/viewer"

echo "Bundling the command-line tool"
(cd "$repo/viewer" && npx --no-install esbuild bin/fprime-viz.ts --bundle --platform=node --format=esm \
  --target=node18 --log-level=warning --outfile="$stage/lib/cli.mjs" \
  --banner:js="import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);")

cp "$repo/tools/bin/fpp.jar" "$repo/exporter/target/fpp-to-model.jar" "$repo/tools/bin/fpp.version" "$stage/lib/"
cp "$repo/tools/bin/java-for-fpp" "$stage/bin/"
# Native exporters, as long as they were built from these jars
built_from="$("$repo/tools/bin/jars-id")"
for native in "$repo"/tools/bin/native/fpp-to-model-*; do
  case "$native" in *.built-from|*.log|*'*') continue ;; esac
  if [ "$(cat "$native.built-from" 2>/dev/null)" = "$built_from" ]; then
    mkdir -p "$stage/lib/native" && cp "$native" "$stage/lib/native/"
    echo "  with the native exporter $(basename "$native")"
  else
    echo "  leaving out $(basename "$native"): it was built from other jars (tools/build-native.sh)" >&2
  fi
done
[ -d "$stage/lib/native" ] || echo "  no native exporter: this release needs Java everywhere"
cp "$repo/README.md" "$stage/"
echo "$version" > "$stage/VERSION"
cp "$repo/LICENSE" "$repo/NOTICE" "$stage/"
mkdir -p "$stage/examples" && cp "$repo/testbed/kestrel/Kestrel.viz.yaml" "$stage/examples/"

cat > "$stage/bin/fprime-viz" <<'SH'
#!/bin/sh
# fprime-viz: topology viewer for F Prime. Needs Node 18 or newer, and Java 23 or newer
# on machines the release has no native exporter for (see lib/native).
here="$(cd "$(dirname "$0")" && pwd)"
command -v node >/dev/null 2>&1 || { echo "fprime-viz: Node.js was not found; install Node 18 or newer" >&2; exit 1; }
exec node "$here/../lib/cli.mjs" "$@"
SH
cat > "$stage/bin/fpp-to-model" <<'SH'
#!/bin/sh
# Exports deployment topologies as JSON models for fprime-viz.
here="$(cd "$(dirname "$0")" && pwd)"
# The native exporter for this machine, when the release has one, needs no Java.
# FPP_TO_MODEL_JVM=1 runs the jar regardless.
native="$here/../lib/native/fpp-to-model-$(uname -s)-$(uname -m)"
if [ -x "$native" ] && [ -z "$FPP_TO_MODEL_JVM" ]; then exec "$native" "$@"; fi
java="$("$here/java-for-fpp")" || exit 1
exec "$java" --sun-misc-unsafe-memory-access=allow --enable-native-access=ALL-UNNAMED -Xss8M \
  -cp "$here/../lib/fpp.jar:$here/../lib/fpp-to-model.jar" fprimeviz.FppToModel "$@"
SH
chmod +x "$stage/bin/"*

(cd "$repo/release" && tar -czf "$name.tar.gz" "$name")
rm -rf "$stage"
echo "Wrote release/$name.tar.gz ($(du -h "$repo/release/$name.tar.gz" | cut -f1))"
