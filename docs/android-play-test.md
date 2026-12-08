# Pocketto Android test build (Play Console)

Package id: `app.pocketto`  
Version: `1.0.0-test` (versionCode `1`)  
Form: Capacitor WebView that loads the hosted Pocketto URL from `POCKETTO_START_URL` / `capacitor.config.ts`.

## Build the AAB

```bash
export ANDROID_HOME="$HOME/android-sdk"
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export POCKETTO_START_URL="https://YOUR-STABLE-HOST"
cp android/keystore/keystore.properties.example android/keystore/keystore.properties
# fill passwords, place pocketto-upload.jks next to it
bash scripts/build-android-aab.sh
```

Output: `artifacts/pocketto-1.0.0-test.aab`

## Upload to internal testing

Play Console API upload needs a service account:

1. Play Console → Users and permissions → invite a Google Cloud service account with **Release to production, exclude devices, and use Play App Signing** (or at least release to testing tracks).
2. Enable **Google Play Android Developer API** on that Cloud project.
3. Create the app listing `app.pocketto` once in Play Console (API cannot always create the first store listing for a new developer account).
4. Run:

```bash
PLAY_SERVICE_ACCOUNT_JSON=/path/to/key.json bash scripts/upload-play-internal.sh
```

Without that JSON, upload the AAB manually: Play Console → Testing → Internal testing → Create release.

## Hosting note

The WebView needs a lasting HTTPS URL. A Vercel temporary deploy expires in about an hour. Claim or redeploy Pocketto to a stable host before inviting testers, then rebuild the AAB with `POCKETTO_START_URL` set to that host.
