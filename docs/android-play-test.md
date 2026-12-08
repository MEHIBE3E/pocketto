# Pocketto Android release (Play Console)

Package id: `app.pocketto`  
Version: `1.0.0` (versionCode `2`)  
Form: Capacitor app with **local web assets** (no remote `server.url`). Offline pocket features work without a network. Optional longer chat uses an xAI API key the user pastes in Settings (stored on-device; CORS allows direct `api.x.ai` calls).

## Build

```bash
export ANDROID_HOME="$HOME/android-sdk"
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
# Permanent upload keystore lives outside git:
export POCKETTO_KEYSTORE_DIR=/cursor/stores/bc-a86b3f22-6967-4ff1-bac4-62fef56cb215/media/android/play-upload
bash scripts/build-android-aab.sh
```

Output: `artifacts/pocketto-1.0.0.aab`

## Store assets

Agent Store folder:

`/cursor/stores/bc-a86b3f22-6967-4ff1-bac4-62fef56cb215/media/android/store-listing/`

Contains icon-512, feature graphic, phone screenshots, and EN/CS listing text.

## Upload

Needs a Play Console service account JSON and an app listing for `app.pocketto`:

```bash
PLAY_SERVICE_ACCOUNT_JSON=/path/key.json npm run android:upload:internal
```

Or upload the AAB manually to Internal testing.

## Privacy

`public/privacy.html` ships inside the app. Play Console still asks for a **public HTTPS** privacy-policy URL on the store listing — host that file somewhere public when creating the listing.
