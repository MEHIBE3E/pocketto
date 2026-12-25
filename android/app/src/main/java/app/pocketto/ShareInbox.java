package app.pocketto;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;

/**
 * Copies ACTION_SEND / ACTION_SEND_MULTIPLE streams into app cache and keeps a
 * JSON queue that JS can consume after opening pocketto://share.
 */
public final class ShareInbox {
    public static final String PREFS = "pocketto_native";
    public static final String KEY_QUEUE = "share_queue";
    public static final long MAX_BYTES = 10L * 1024L * 1024L;

    private ShareInbox() {}

    public static synchronized JSONArray readQueue(Context context) {
        String raw = ReminderScheduler.prefs(context).getString(KEY_QUEUE, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException ex) {
            return new JSONArray();
        }
    }

    public static synchronized void writeQueue(Context context, JSONArray items) {
        ReminderScheduler.prefs(context).edit().putString(KEY_QUEUE, items.toString()).apply();
    }

    public static synchronized JSONArray consumeQueue(Context context) {
        JSONArray items = readQueue(context);
        writeQueue(context, new JSONArray());
        return items;
    }

    public static boolean handleSendIntent(Context context, Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        ArrayList<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (stream != null) uris.add(stream);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> extra = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (extra != null) uris.addAll(extra);
        } else {
            return false;
        }
        if (uris.isEmpty()) return false;

        JSONArray queue = readQueue(context);
        for (Uri uri : uris) {
            if (uri == null) continue;
            queue.put(copyUri(context, uri, intent.getType()));
        }
        writeQueue(context, queue);
        return true;
    }

    private static JSONObject copyUri(Context context, Uri uri, String fallbackMime) {
        JSONObject row = new JSONObject();
        String id = UUID.randomUUID().toString();
        try {
            row.put("id", id);
            ContentResolver resolver = context.getContentResolver();
            String name = queryName(resolver, uri);
            String mime = resolver.getType(uri);
            if (mime == null || mime.trim().isEmpty()) mime = fallbackMime;
            if (mime == null || mime.trim().isEmpty()) mime = "application/octet-stream";
            if (name == null || name.trim().isEmpty()) {
                String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
                name = "shared-" + id.substring(0, 8) + (ext != null ? "." + ext : "");
            }
            row.put("name", name);
            row.put("mime", mime);
            row.put("kind", kindFrom(mime, name));

            File dir = new File(context.getCacheDir(), "share-inbox");
            if (!dir.exists() && !dir.mkdirs()) {
                row.put("error", "COPY_FAILED");
                return row;
            }
            File dest = new File(dir, id + "-" + safeName(name));
            long size = copyStream(resolver, uri, dest);
            row.put("size", size);
            if (size > MAX_BYTES) {
                //noinspection ResultOfMethodCallIgnored
                dest.delete();
                row.put("error", "TOO_LARGE");
                return row;
            }
            row.put("cachePath", dest.getAbsolutePath());
            row.put("uri", Uri.fromFile(dest).toString());
        } catch (Exception ex) {
            try {
                row.put("error", "COPY_FAILED");
            } catch (JSONException ignored) {
                /* keep going */
            }
        }
        return row;
    }

    private static long copyStream(ContentResolver resolver, Uri uri, File dest) throws Exception {
        long total = 0;
        try (InputStream in = resolver.openInputStream(uri);
             FileOutputStream out = new FileOutputStream(dest)) {
            if (in == null) throw new IllegalStateException("empty stream");
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > MAX_BYTES) {
                    out.write(buffer, 0, read);
                    // Drain a little so we can report the overflow, then stop.
                    break;
                }
                out.write(buffer, 0, read);
            }
        }
        if (total > MAX_BYTES) return total;
        return dest.length();
    }

    private static String queryName(ContentResolver resolver, Uri uri) {
        try (Cursor cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) return cursor.getString(index);
            }
        } catch (Exception ignored) {
            /* name is optional */
        }
        return uri.getLastPathSegment();
    }

    static String kindFrom(String mime, String name) {
        String lower = (mime + " " + name).toLowerCase(Locale.US);
        if (lower.contains("image") || lower.matches(".*\\.(png|jpe?g|gif|webp|heic)$")) return "image";
        if (lower.contains("pdf") || name.toLowerCase(Locale.US).endsWith(".pdf")) return "pdf";
        if (lower.contains("text") || lower.matches(".*\\.(txt|md|csv|json|log)$")) return "text";
        return "file";
    }

    static String safeName(String name) {
        String cleaned = name.replaceAll("[^A-Za-z0-9._-]+", "_");
        if (cleaned.length() > 80) cleaned = cleaned.substring(cleaned.length() - 80);
        return cleaned.isEmpty() ? "file" : cleaned;
    }
}
