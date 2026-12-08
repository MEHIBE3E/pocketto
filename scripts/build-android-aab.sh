#!/usr/bin/env bash
# Build a Pocketto release AAB from local Capacitor assets (no remote URL).
# Default: UNSIGNED (Play upload key is held outside this agent).
# Optional signed build: set POCKETTO_KEYSTORE_DIR to a folder with keystore.properties + .jks
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

VERSION_NAME="${POCKETTO_VERSION_NAME:-1.1.0}"
mkdir -p android/keystore
rm -f android/keystore/keystore.properties

if [[ -n "${POCKETTO_KEYSTORE_DIR:-}" && -f "${POCKETTO_KEYSTORE_DIR}/keystore.properties" ]]; then
  echo "Signing with keystore from $POCKETTO_KEYSTORE_DIR"
  cp -f "$POCKETTO_KEYSTORE_DIR/keystore.properties" android/keystore/keystore.properties
  python3 - <<PY
from pathlib import Path
props = Path("android/keystore/keystore.properties")
store_dir = Path("$POCKETTO_KEYSTORE_DIR")
text = props.read_text()
lines = []
for line in text.splitlines():
    if line.startswith("storeFile="):
        name = line.split("=", 1)[1].strip()
        path = store_dir / Path(name).name
        lines.append(f"storeFile={path}")
    else:
        lines.append(line)
props.write_text("\n".join(lines) + "\n")
print("Using", Path(lines[0].split("=",1)[1]) if False else "configured keystore")
PY
else
  echo "Building UNSIGNED release AAB (no POCKETTO_KEYSTORE_DIR)."
fi

npm run build:capacitor

python3 - <<'PY'
from pathlib import Path
src = Path("capacitor.config.ts").read_text()
if "server.url" in src or "POCKETTO_START_URL" in src:
    raise SystemExit("capacitor.config.ts still references a remote server URL")
index = Path("www/index.html")
if not index.exists():
    raise SystemExit("www/index.html missing after Capacitor build")
html = index.read_text()
if "instant-valley" in html or "tmp.now" in html:
    raise SystemExit("www/index.html still points at a temporary host")
print("Local Capacitor assets OK:", index)
PY

npx cap sync android

python3 - <<'PY'
import json
from pathlib import Path
path = Path("android/app/src/main/assets/capacitor.config.json")
cfg = json.loads(path.read_text())
server = cfg.get("server") or {}
if server.get("url"):
    raise SystemExit(f"Synced capacitor config has server.url={server.get('url')}")
print("Synced capacitor.config.json has no remote url")
PY

cd android
./gradlew :app:bundleRelease --no-daemon
OUT_DIR="$ROOT/artifacts"
mkdir -p "$OUT_DIR"
if [[ -f keystore/keystore.properties ]]; then
  OUT="$OUT_DIR/pocketto-${VERSION_NAME}.aab"
else
  OUT="$OUT_DIR/pocketto-${VERSION_NAME}-unsigned.aab"
fi
cp -f app/build/outputs/bundle/release/app-release.aab "$OUT"
echo "AAB ready: $OUT"
rm -f keystore/keystore.properties
