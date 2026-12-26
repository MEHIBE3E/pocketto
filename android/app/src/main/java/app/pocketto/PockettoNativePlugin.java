package app.pocketto;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.ArrayList;

/**
 * Internal Capacitor bridge for reminders, speech recognition, and shared files.
 */
@CapacitorPlugin(
        name = "PockettoNative",
        permissions = {
                @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
        }
)
public class PockettoNativePlugin extends Plugin {
    private SpeechRecognizer recognizer;
    private PluginCall pendingSpeechCall;
    private boolean speechSettled;

    @PluginMethod
    public void syncReminders(PluginCall call) {
        JSArray items = call.getArray("items", new JSArray());
        JSONArray snapshot = new JSONArray();
        try {
            for (int i = 0; i < items.length(); i++) {
                JSONObject row = items.optJSONObject(i);
                if (row == null) continue;
                snapshot.put(normalize(row));
            }
        } catch (Exception ex) {
            call.reject("Could not read reminder snapshot", ex);
            return;
        }
        ReminderScheduler.ensureChannel(getContext());
        ReminderScheduler.replaceAndSchedule(getContext(), snapshot);
        call.resolve();
    }

    @PluginMethod
    public void getReminderSnapshot(PluginCall call) {
        JSArray items = new JSArray();
        for (JSONObject row : ReminderScheduler.snapshotList(getContext())) {
            items.put(row);
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestExactAlarmPermission(PluginCall call) {
        JSObject ret = new JSObject();
        boolean granted = ReminderScheduler.canScheduleExact(getContext());
        if (!granted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(intent);
            } catch (Exception ignored) {
                /* Settings screen is optional; inexact fallback still works. */
            }
        }
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void speechAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", isSpeechAvailable());
        call.resolve(ret);
    }

    @PluginMethod
    public void startSpeech(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermsCallback");
            return;
        }
        beginSpeech(call);
    }

    @PermissionCallback
    private void microphonePermsCallback(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            beginSpeech(call);
        } else {
            call.reject("Microphone permission denied", "PERMISSION_DENIED");
        }
    }

    @PluginMethod
    public void stopSpeech(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            destroyRecognizer();
            if (pendingSpeechCall != null && !speechSettled) {
                speechSettled = true;
                pendingSpeechCall.reject("Speech cancelled", "CANCELLED");
                pendingSpeechCall = null;
            }
        });
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void consumeSharedAttachments(PluginCall call) {
        JSONArray queue = ShareInbox.consumeQueue(getContext());
        JSArray items = new JSArray();
        for (int i = 0; i < queue.length(); i++) {
            JSONObject row = queue.optJSONObject(i);
            if (row != null) items.put(row);
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        call.resolve(ret);
    }

    @PluginMethod
    public void persistAttachment(PluginCall call) {
        String cachePath = call.getString("cachePath", "");
        String id = call.getString("id", "");
        String name = call.getString("name", "file");
        if (cachePath.isEmpty() || id.isEmpty()) {
            call.reject("Missing attachment path", "COPY_FAILED");
            return;
        }
        File source = new File(cachePath);
        File inbox = new File(getContext().getCacheDir(), "share-inbox");
        if (!AttachmentPaths.isInsideDir(source, inbox)) {
            call.reject("Attachment path is outside the share inbox", "COPY_FAILED");
            return;
        }
        if (!source.exists()) {
            call.reject("Shared file is gone", "COPY_FAILED");
            return;
        }
        if (source.length() > ShareInbox.MAX_BYTES) {
            //noinspection ResultOfMethodCallIgnored
            source.delete();
            call.reject("Shared file is larger than 10 MB", "TOO_LARGE");
            return;
        }
        File dir = new File(getContext().getFilesDir(), "attachments");
        if (!dir.exists() && !dir.mkdirs()) {
            call.reject("Could not create attachments folder", "COPY_FAILED");
            return;
        }
        File dest = new File(dir, id + "-" + ShareInbox.safeName(name));
        if (!AttachmentPaths.isInsideDir(dest, dir)) {
            call.reject("Attachment path is outside the attachments folder", "COPY_FAILED");
            return;
        }
        try {
            copyFile(source, dest);
            //noinspection ResultOfMethodCallIgnored
            source.delete();
            JSObject ret = new JSObject();
            ret.put("uri", Uri.fromFile(dest).toString());
            ret.put("size", dest.length());
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Could not persist attachment", "COPY_FAILED", ex);
        }
    }

    @PluginMethod
    public void deleteAttachment(PluginCall call) {
        String uri = call.getString("uri", "");
        File file = fileFromUri(uri);
        File dir = new File(getContext().getFilesDir(), "attachments");
        if (file != null && !AttachmentPaths.isInsideDir(file, dir)) {
            call.reject("Attachment path is outside the attachments folder", "COPY_FAILED");
            return;
        }
        if (file != null && file.exists()) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
        }
        call.resolve();
    }

    @PluginMethod
    public void openAttachment(PluginCall call) {
        String uri = call.getString("uri", "");
        String mime = call.getString("mime", "*/*");
        File file = fileFromUri(uri);
        File dir = new File(getContext().getFilesDir(), "attachments");
        if (file == null || !AttachmentPaths.isInsideDir(file, dir)) {
            call.reject("Attachment path is outside the attachments folder", "COPY_FAILED");
            return;
        }
        if (!file.exists()) {
            call.reject("Attachment is missing", "COPY_FAILED");
            return;
        }
        try {
            Uri content = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(content, mime);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Could not open attachment", "COPY_FAILED", ex);
        }
    }

    @ActivityCallback
    private void speechDialogResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Speech cancelled", "CANCELLED");
            return;
        }
        ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        String text = matches != null && !matches.isEmpty() ? matches.get(0) : "";
        if (text == null || text.trim().isEmpty()) {
            call.reject("No speech match", "NO_MATCH");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("text", text.trim());
        ret.put("isFinal", true);
        notifyListeners("speechFinal", ret);
        call.resolve(ret);
    }

    private void beginSpeech(PluginCall call) {
        String locale = call.getString("locale", "en-US");
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            startSpeechDialog(call, locale);
            return;
        }
        pendingSpeechCall = call;
        speechSettled = false;
        call.setKeepAlive(true);
        getActivity().runOnUiThread(() -> startHeadlessRecognizer(call, locale));
    }

    private void startHeadlessRecognizer(PluginCall call, String locale) {
        destroyRecognizer();
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
        } catch (Exception ex) {
            startSpeechDialog(call, locale);
            return;
        }
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) {}
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float rmsdB) {}
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEndOfSpeech() {}
            @Override public void onEvent(int eventType, Bundle params) {}

            @Override
            public void onPartialResults(Bundle partialResults) {
                String text = firstMatch(partialResults);
                if (text.isEmpty()) return;
                JSObject event = new JSObject();
                event.put("text", text);
                event.put("isFinal", false);
                notifyListeners("speechPartial", event);
            }

            @Override
            public void onResults(Bundle results) {
                String text = firstMatch(results);
                destroyRecognizer();
                if (speechSettled) return;
                speechSettled = true;
                PluginCall pending = pendingSpeechCall;
                pendingSpeechCall = null;
                if (text.isEmpty()) {
                    if (pending != null) pending.reject("No speech match", "NO_MATCH");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("text", text);
                ret.put("isFinal", true);
                notifyListeners("speechFinal", ret);
                if (pending != null) pending.resolve(ret);
            }

            @Override
            public void onError(int error) {
                destroyRecognizer();
                if (speechSettled) return;
                if (error == SpeechRecognizer.ERROR_CLIENT || error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                    startSpeechDialog(call, locale);
                    return;
                }
                speechSettled = true;
                PluginCall pending = pendingSpeechCall;
                pendingSpeechCall = null;
                String code = mapSpeechError(error);
                if (pending != null) pending.reject(code, code);
                JSObject event = new JSObject();
                event.put("code", code);
                notifyListeners("speechError", event);
            }
        });
        Intent intent = speechIntent(locale);
        try {
            recognizer.startListening(intent);
        } catch (Exception ex) {
            destroyRecognizer();
            startSpeechDialog(call, locale);
        }
    }

    private void startSpeechDialog(PluginCall call, String locale) {
        Intent intent = speechIntent(locale);
        if (intent.resolveActivity(getContext().getPackageManager()) == null) {
            speechSettled = true;
            pendingSpeechCall = null;
            call.reject("Speech recognition is not available", "NO_SPEECH_SERVICE");
            return;
        }
        startActivityForResult(call, intent, "speechDialogResult");
    }

    private Intent speechIntent(String locale) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        return intent;
    }

    private boolean isSpeechAvailable() {
        if (SpeechRecognizer.isRecognitionAvailable(getContext())) return true;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        return intent.resolveActivity(getContext().getPackageManager()) != null;
    }

    private void destroyRecognizer() {
        if (recognizer == null) return;
        try {
            recognizer.cancel();
            recognizer.destroy();
        } catch (Exception ignored) {
            /* already released */
        }
        recognizer = null;
    }

    private static String firstMatch(Bundle bundle) {
        if (bundle == null) return "";
        ArrayList<String> matches = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty() || matches.get(0) == null) return "";
        return matches.get(0).trim();
    }

    private static String mapSpeechError(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "PERMISSION_DENIED";
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "NO_MATCH";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER:
                return "NETWORK_ERROR";
            default:
                return "NO_SPEECH_SERVICE";
        }
    }

    private static void copyFile(File source, File dest) throws Exception {
        try (FileInputStream in = new FileInputStream(source);
             FileOutputStream out = new FileOutputStream(dest)) {
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
        }
    }

    private static File fileFromUri(String uri) {
        if (uri == null || uri.trim().isEmpty()) return null;
        if (uri.startsWith("file:")) {
            String path = Uri.parse(uri).getPath();
            return path == null ? null : new File(path);
        }
        return new File(uri);
    }

    private JSONObject normalize(JSONObject row) throws Exception {
        JSONObject next = new JSONObject();
        next.put("id", row.optString("id"));
        next.put("notifyId", row.optInt("notifyId"));
        next.put("title", row.optString("title"));
        next.put("atEpochMs", row.optLong("atEpochMs"));
        next.put("repeat", row.optString("repeat", "none"));
        next.put("whenLabel", row.optString("whenLabel"));
        next.put("done", row.optBoolean("done"));
        String kind = row.optString("kind", "reminder");
        next.put("kind", "shortcut".equals(kind) ? "shortcut" : "reminder");
        if ("shortcut".equals(kind)) next.put("shortcutId", row.optString("shortcutId"));
        return next;
    }

    @PluginMethod
    public void isSecureKeyStoreAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", SecureKeyStore.isAvailable(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void loadSecureKeys(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            ret.put("keys", SecureKeyStore.load(getContext()));
        } catch (Exception ignored) {
            try {
                ret.put("keys", SecureKeyPayload.empty());
            } catch (Exception alsoIgnored) {
                ret.put("keys", new JSObject());
            }
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void saveSecureKeys(PluginCall call) {
        JSObject keys = call.getObject("keys", new JSObject());
        try {
            SecureKeyStore.save(getContext(), keys);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Could not save API keys", "KEYSTORE_FAILED", ex);
        }
    }

    @PluginMethod
    public void clearSecureKeys(PluginCall call) {
        try {
            SecureKeyStore.clear(getContext());
        } catch (Exception ignored) {
            /* already empty or inaccessible */
        }
        call.resolve();
    }

    @PluginMethod
    public void pinShortcut(PluginCall call) {
        JSObject ret = new JSObject();
        String id = call.getString("id", "");
        String label = call.getString("label", "Pocketto");
        if (id.isEmpty()) {
            ret.put("supported", false);
            call.resolve(ret);
            return;
        }
        try {
            if (!androidx.core.content.pm.ShortcutManagerCompat.isRequestPinShortcutSupported(getContext())) {
                ret.put("supported", false);
                call.resolve(ret);
                return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("pocketto://shortcut/" + id));
            intent.setClass(getContext(), MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            androidx.core.content.pm.ShortcutInfoCompat info = new androidx.core.content.pm.ShortcutInfoCompat.Builder(getContext(), "shortcut-" + id)
                    .setShortLabel(label)
                    .setIcon(androidx.core.graphics.drawable.IconCompat.createWithResource(getContext(), R.mipmap.ic_launcher))
                    .setIntent(intent)
                    .build();
            boolean requested = androidx.core.content.pm.ShortcutManagerCompat.requestPinShortcut(getContext(), info, null);
            ret.put("supported", requested);
            call.resolve(ret);
        } catch (Exception ex) {
            ret.put("supported", false);
            call.resolve(ret);
        }
    }

    @Override
    protected void handleOnDestroy() {
        destroyRecognizer();
        super.handleOnDestroy();
    }
}
