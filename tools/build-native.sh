#!/bin/sh
# Compiles the exporter (fpp-to-model) to a native binary, which needs no Java to run.
#
#   tools/build-native.sh               for this machine
#   tools/build-native.sh --linux-x64   for Linux on x86-64, in a Docker container
#
# The binary goes to tools/bin/native/fpp-to-model-<system>-<cpu>, named as `uname -s`
# and `uname -m` print them. The launchers use it when it is there and the jar
# otherwise, and tools/package.sh puts every binary found there into the release.
#
# Run tools/build-exporter.sh first: the binary is made from the jars it builds, and
# belongs to that FPP version. Building for this machine needs GraalVM with
# native-image (FPP_GRAALVM_JAVA_HOME, or unpacked under ~/.local/graalvm) and a C
# compiler. --linux-x64 needs only Docker, and downloads GraalVM inside the container;
# on a machine that is not x86-64 it runs under emulation and takes most of an hour.
set -e
repo="$(cd "$(dirname "$0")/.." && pwd)"
fpp="$repo/tools/bin/fpp.jar"
exporter="$repo/exporter/target/fpp-to-model.jar"
[ -f "$fpp" ] && [ -f "$exporter" ] || { echo "the exporter is not built; run tools/build-exporter.sh first" >&2; exit 1; }
out="$repo/tools/bin/native"
mkdir -p "$out"
# The flags FPP's own release script passes, and nothing that ties the binary to this CPU model
flags="--sun-misc-unsafe-memory-access=allow --enable-native-access=ALL-UNNAMED --no-fallback -march=compatibility"
graal_release="graal-25.6.5.1"
graal_linux="graalvm-community-jdk-25i6-25.0.5.1_linux-x64_bin.tar.gz"

case "$1" in
  "")
    name="fpp-to-model-$(uname -s)-$(uname -m)"
    home=""
    for h in "$FPP_GRAALVM_JAVA_HOME" "$HOME"/.local/graalvm/*/Contents/Home "$HOME"/.local/graalvm/*; do
      if [ -n "$h" ] && [ -x "$h/bin/native-image" ]; then home="$h"; break; fi
    done
    [ -n "$home" ] || { echo "GraalVM was not found; set FPP_GRAALVM_JAVA_HOME to it, or unpack it under ~/.local/graalvm" >&2; exit 1; }
    echo "Building $name with $("$home/bin/native-image" --version | head -1)"
    # shellcheck disable=SC2086
    "$home/bin/native-image" $flags -cp "$fpp:$exporter" fprimeviz.FppToModel -o "$out/$name" >"$out/$name.log" 2>&1 \
      || { tail -30 "$out/$name.log" >&2; exit 1; }
    ;;
  --linux-x64)
    name="fpp-to-model-Linux-x86_64"
    command -v docker >/dev/null 2>&1 || { echo "docker was not found" >&2; exit 1; }
    echo "Building $name in an Ubuntu 22.04 container (slow under emulation)"
    # Ubuntu 22.04 so the binary runs on any Linux with glibc 2.35 or newer
    docker run --rm --platform linux/amd64 \
      -v "$fpp:/in/fpp.jar:ro" -v "$exporter:/in/fpp-to-model.jar:ro" -v "$out:/out" \
      ubuntu:22.04 sh -ec "
        export DEBIAN_FRONTEND=noninteractive
        apt-get update -qq && apt-get install -y -qq --no-install-recommends gcc libc6-dev zlib1g-dev curl ca-certificates >/dev/null
        cd /opt
        base=https://github.com/graalvm/graalvm-ce-builds/releases/download/$graal_release
        curl -fsSL -o graal.tgz \$base/$graal_linux
        echo \"\$(curl -fsSL \$base/$graal_linux.sha256)  graal.tgz\" | sha256sum -c -
        tar -xzf graal.tgz
        /opt/graalvm-*/bin/native-image $flags -cp /in/fpp.jar:/in/fpp-to-model.jar fprimeviz.FppToModel -o /out/$name
        chown $(id -u):$(id -g) /out/$name
      " >"$out/$name.log" 2>&1 || { tail -30 "$out/$name.log" >&2; exit 1; }
    ;;
  *) sed -n '2,16p' "$0"; exit 1 ;;
esac

# What the binary was built from: tools/package.sh leaves out one whose jars have changed since
"$repo/tools/bin/jars-id" > "$out/$name.built-from"
echo "Wrote tools/bin/native/$name ($(du -h "$out/$name" | cut -f1))"
