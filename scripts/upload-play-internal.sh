#!/usr/bin/env bash
# Upload a signed AAB to Google Play internal testing.
# Requires:
#   PLAY_SERVICE_ACCOUNT_JSON  path to a Play Console service-account key
#   PLAY_PACKAGE_NAME          default app.pocketto
#   AAB_PATH                   default artifacts/pocketto-1.0.0-test.aab
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PACKAGE="${PLAY_PACKAGE_NAME:-app.pocketto}"
AAB="${AAB_PATH:-$ROOT/artifacts/pocketto-1.0.0-test.aab}"
JSON="${PLAY_SERVICE_ACCOUNT_JSON:-}"

if [[ -z "$JSON" || ! -f "$JSON" ]]; then
  echo "Missing PLAY_SERVICE_ACCOUNT_JSON."
  echo "Create a Google Cloud service account, enable Google Play Android Developer API,"
  echo "invite it in Play Console → Users and permissions, then:"
  echo "  PLAY_SERVICE_ACCOUNT_JSON=/path/key.json bash scripts/upload-play-internal.sh"
  exit 1
fi
if [[ ! -f "$AAB" ]]; then
  echo "Missing AAB at $AAB — run scripts/build-android-aab.sh first."
  exit 1
fi

npx --yes google-play-cli@latest 2>/dev/null || true

python3 - <<'PY' "$JSON" "$PACKAGE" "$AAB"
import json, sys, time
from pathlib import Path

try:
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload
except ImportError:
    import subprocess
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--quiet", "google-api-python-client", "google-auth"])
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

json_path, package, aab = sys.argv[1], sys.argv[2], sys.argv[3]
creds = service_account.Credentials.from_service_account_file(
    json_path,
    scopes=["https://www.googleapis.com/auth/androidpublisher"],
)
service = build("androidpublisher", "v3", credentials=creds, cache_discovery=False)
edit = service.edits().insert(body={}, packageName=package).execute()
edit_id = edit["id"]
print(f"edit {edit_id}")
media = MediaFileUpload(aab, mimetype="application/octet-stream", resumable=True)
bundle = service.edits().bundles().upload(
    packageName=package, editId=edit_id, media_body=media
).execute()
version_code = bundle.get("versionCode")
print(f"uploaded versionCode={version_code}")
service.edits().tracks().update(
    packageName=package,
    editId=edit_id,
    track="internal",
    body={"track": "internal", "releases": [{"versionCodes": [str(version_code)], "status": "completed"}]},
).execute()
service.edits().commit(packageName=package, editId=edit_id).execute()
print(f"Committed internal testing release for {package} versionCode={version_code}")
PY
