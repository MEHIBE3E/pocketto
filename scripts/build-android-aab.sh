#!/usr/bin/env bash
# Build a signed Pocketto release AAB for Play Console internal testing.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

if [[ -n "${POCKETTO_START_URL:-}" ]]; then
  echo "Using POCKETTO_START_URL=$POCKETTO_START_URL"
fi

mkdir -p www
if [[ ! -f www/index.html ]]; then
  cat > www/index.html <<'EOF'
<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>Pocketto</title></head><body><p>Opening Pocketto…</p></body></html>
EOF
fi

npx cap sync android
cd android
./gradlew :app:bundleRelease --no-daemon
OUT="$ROOT/artifacts/pocketto-1.0.0-test.aab"
mkdir -p "$ROOT/artifacts"
cp -f app/build/outputs/bundle/release/app-release.aab "$OUT"
echo "AAB ready: $OUT"
