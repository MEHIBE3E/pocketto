#!/usr/bin/env bash
# Build a signed Pocketto release AAB from local Capacitor assets (no remote URL).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

STORE_DIR="${POCKETTO_KEYSTORE_DIR:-/cursor/stores/bc-a86b3f22-6967-4ff1-bac4-62fef56cb215/media/android/play-upload}"
PROPS="$STORE_DIR/keystore.properties"

if [[ ! -f "$PROPS" ]]; then
  echo "Missing keystore properties at $PROPS"
  exit 1
fi

# Point the Android module at the Agent Store keystore (never commit this file).
mkdir -p android/keystore
cp -f "$PROPS" android/keystore/keystore.properties
# Rewrite storeFile to an absolute path inside the properties file copy.
python3 - <<PY
from pathlib import Path
props = Path("android/keystore/keystore.properties")
text = props.read_text()
store = Path("$STORE_DIR") / "pocketto-upload.jks"
lines = []
for line in text.splitlines():
    if line.startswith("storeFile="):
        lines.append(f"storeFile={store}")
    else:
        lines.append(line)
props.write_text("\\n".join(lines) + "\\n")
print(f"Using keystore {store}")
PY

npm run build:capacitor

# Guard: Capacitor must not ship a remote server URL.
python3 - <<'PY'
import json
from pathlib import Path
cfg = json.loads(Path("android/app/src/main/assets/capacitor.config.json").read_text()) if Path("android/app/src/main/assets/capacitor.config.json").exists() else {}
# Before sync the file may be stale; check source config and built www.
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

# Re-check synced config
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
OUT="$ROOT/artifacts/pocketto-1.0.0.aab"
mkdir -p "$ROOT/artifacts"
cp -f app/build/outputs/bundle/release/app-release.aab "$OUT"
cp -f "$OUT" "$STORE_DIR/pocketto-1.0.0.aab"
echo "AAB ready: $OUT"
echo "Also copied to: $STORE_DIR/pocketto-1.0.0.aab"
