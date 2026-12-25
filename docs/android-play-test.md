# Pocketto Android release (Play Console)

Package id: `app.pocketto`  
Version: `1.3.0` (versionCode `5`)  
Form: Capacitor app with **local web assets** (no remote `server.url`). Offline pocket features work without a network. Optional longer chat uses an API key the user pastes in Settings (stored on-device; requests go directly to the chosen provider). Pocket data is sent to a model only after the user starts a chat.

## Permissions

Declared in `AndroidManifest.xml`:

- `INTERNET` — optional model replies
- `CAMERA` / `RECORD_AUDIO` — optional photo and voice
- `POST_NOTIFICATIONS` — optional timed reminders
- `SCHEDULE_EXACT_ALARM` — exact reminder alarms when the user allows Alarms & reminders
- `RECEIVE_BOOT_COMPLETED` — restore reminder alarms after reboot
- gallery photos use the system Photo Picker and do not request `READ_MEDIA_IMAGES`

`USE_EXACT_ALARM` is **not** declared. If exact-alarm access is denied on Android 12+, Pocketto schedules the same reminder with an inexact `AlarmManager` fallback.

Reminder alarms are stored in on-device `SharedPreferences`, shown by `ReminderAlarmReceiver` even when the app is closed, advanced natively for daily / weekly / weekday repeats, and restored by `BootReceiver` after `BOOT_COMPLETED`, `MY_PACKAGE_REPLACED`, `TIME_SET`, `TIMEZONE_CHANGED`, or an exact-alarm permission change. Android backup is disabled (`allowBackup="false"`).

## Build

```bash
export ANDROID_HOME="$HOME/android-sdk"
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
# Permanent upload keystore lives outside git:
export POCKETTO_KEYSTORE_DIR=/path/to/play-upload
bash scripts/build-android-aab.sh
```

Without a keystore the script writes an unsigned bundle.

Output: `artifacts/pocketto-1.3.0.aab` or `artifacts/pocketto-1.3.0-unsigned.aab`

Debug APK:

```bash
npm run android:sync
cd android && ./gradlew :app:assembleDebug --no-daemon
```

## Upload

Needs a Play Console service account JSON and an app listing for `app.pocketto`:

```bash
PLAY_SERVICE_ACCOUNT_JSON=/path/key.json npm run android:upload:internal
```

Or upload the AAB manually to Internal testing.

## Physical Android checklist (1.3.0)

- [ ] Repeating reminder fires with the app closed, then again after reboot (`BootReceiver`).
- [ ] Exact alarm denied: reminder still arrives via the inexact fallback. `USE_EXACT_ALARM` is absent.
- [ ] Czech voice input works; missing mic permission shows **Otevřít nastavení**; missing speech service shows **Přejít do chatu**.
- [ ] Share an image and a PDF/file into Pocketto; save to a note; large files over 10 MB are refused.
- [ ] Home-screen widget 4×2 shows up to 3 upcoming reminders, empty state, **Nový chat** and **Hlas**, light and dark.
- [ ] Gemini default is `gemini-3.5-flash-lite`; saved `gemini-2.0-flash` / `gemini-1.5-*` migrate; Free vs Paid notice is visible.
- [ ] Shortcuts: template preview does not save until **Uložit zkratku**; 8-step limit; AI sentence only with a key.
- [ ] AI request for SMS or Wi-Fi is rejected and cannot be saved.
- [ ] **Připnout na plochu** appears only on Android and calls `pinShortcut`.
- [ ] `open_url` shows the full `https://` URL and opens only after **Otevřít odkaz**.
- [ ] `pocketto://shortcut/<id>`, morning open, and shared text can run a shortcut; run history shows OK / Error above `siriLog`.

## Privacy

`public/privacy.html` ships inside the app. Play Console still asks for a **public HTTPS** privacy-policy URL on the store listing — host that file somewhere public when creating the listing.
