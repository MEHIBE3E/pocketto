package app.pocketto;

import org.json.JSONObject;

/**
 * Validates and serializes the API-key map stored in the Android Keystore vault.
 * Kept free of Android Keystore APIs so unit tests can run on the JVM.
 */
public final class SecureKeyPayload {
    static final String[] PROVIDERS = { "xai", "openai", "gemini", "anthropic", "custom" };
    static final int MAX_KEY_LENGTH = 400;
    static final int MIN_BLOB_LENGTH = 16;

    private SecureKeyPayload() {}

    public static String serialize(JSONObject input) throws Exception {
        JSONObject next = empty();
        if (input != null) {
            for (String id : PROVIDERS) {
                Object value = input.opt(id);
                next.put(id, value instanceof String ? clip((String) value) : "");
            }
        }
        return next.toString();
    }

    public static JSONObject parse(String raw) throws Exception {
        if (raw == null || raw.trim().isEmpty()) return empty();
        JSONObject parsed = new JSONObject(raw);
        JSONObject next = empty();
        for (String id : PROVIDERS) {
            Object value = parsed.opt(id);
            next.put(id, value instanceof String ? clip((String) value) : "");
        }
        return next;
    }

    public static JSONObject parseOrEmpty(String raw) {
        try {
            return parse(raw);
        } catch (Exception ignored) {
            try {
                return empty();
            } catch (Exception alsoIgnored) {
                return new JSONObject();
            }
        }
    }

    public static JSONObject empty() throws Exception {
        JSONObject next = new JSONObject();
        for (String id : PROVIDERS) {
            next.put(id, "");
        }
        return next;
    }

    public static boolean isBlank(JSONObject keys) {
        if (keys == null) return true;
        for (String id : PROVIDERS) {
            if (!keys.optString(id, "").trim().isEmpty()) return false;
        }
        return true;
    }

    public static boolean isStoredBlobValid(String blob) {
        return blob != null && blob.trim().length() >= MIN_BLOB_LENGTH;
    }

    static String clip(String value) {
        if (value == null) return "";
        String trimmed = value.trim();
        return trimmed.length() <= MAX_KEY_LENGTH ? trimmed : trimmed.substring(0, MAX_KEY_LENGTH);
    }
}
