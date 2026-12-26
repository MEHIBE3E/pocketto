package app.pocketto;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.security.KeyStore;
import java.security.UnrecoverableKeyException;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * AES-256-GCM vault for provider API keys. The wrapping key lives in AndroidKeyStore;
 * IV + ciphertext are stored as Base64 in private SharedPreferences.
 */
public final class SecureKeyStore {
    static final String PREFS = "pocketto_secure_keys";
    static final String PREF_BLOB = "payload";
    static final String KEY_ALIAS = "pocketto_api_keys_aes";
    static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    static final String TRANSFORMATION = "AES/GCM/NoPadding";
    static final int IV_BYTES = 12;
    static final int TAG_BITS = 128;

    private SecureKeyStore() {}

    public static boolean isAvailable(Context context) {
        try {
            getOrCreateKey();
            prefs(context);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static JSONObject load(Context context) {
        try {
            String blob = prefs(context).getString(PREF_BLOB, "");
            if (!SecureKeyPayload.isStoredBlobValid(blob)) {
                return SecureKeyPayload.empty();
            }
            byte[] packed = Base64.decode(blob, Base64.NO_WRAP);
            if (packed == null || packed.length <= IV_BYTES) {
                clearPrefs(context);
                return SecureKeyPayload.empty();
            }
            byte[] iv = new byte[IV_BYTES];
            byte[] ciphertext = new byte[packed.length - IV_BYTES];
            System.arraycopy(packed, 0, iv, 0, IV_BYTES);
            System.arraycopy(packed, IV_BYTES, ciphertext, 0, ciphertext.length);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(TAG_BITS, iv));
            String json = new String(cipher.doFinal(ciphertext), java.nio.charset.StandardCharsets.UTF_8);
            return SecureKeyPayload.parseOrEmpty(json);
        } catch (UnrecoverableKeyException | AEADBadTagException ex) {
            recover(context);
            return emptyQuietly();
        } catch (Exception ex) {
            recover(context);
            return emptyQuietly();
        }
    }

    public static void save(Context context, JSONObject keys) throws Exception {
        String json = SecureKeyPayload.serialize(keys);
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
        byte[] iv = cipher.getIV();
        if (iv == null || iv.length != IV_BYTES) {
            throw new IllegalStateException("AndroidKeyStore did not return a 12-byte GCM IV");
        }
        byte[] ciphertext = cipher.doFinal(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        byte[] packed = new byte[iv.length + ciphertext.length];
        System.arraycopy(iv, 0, packed, 0, iv.length);
        System.arraycopy(ciphertext, 0, packed, iv.length, ciphertext.length);
        prefs(context).edit().putString(PREF_BLOB, Base64.encodeToString(packed, Base64.NO_WRAP)).apply();
    }

    public static void clear(Context context) {
        clearPrefs(context);
    }

    private static void recover(Context context) {
        clearPrefs(context);
        try {
            KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
            keyStore.load(null);
            if (keyStore.containsAlias(KEY_ALIAS)) {
                keyStore.deleteEntry(KEY_ALIAS);
            }
        } catch (Exception ignored) {
            /* next save will mint a fresh key */
        }
    }

    private static SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);
        java.security.Key existing = keyStore.getKey(KEY_ALIAS, null);
        if (existing instanceof SecretKey) {
            return (SecretKey) existing;
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        generator.init(
                new KeyGenParameterSpec.Builder(
                                KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setKeySize(256)
                        .setRandomizedEncryptionRequired(true)
                        .build());
        return generator.generateKey();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static void clearPrefs(Context context) {
        prefs(context).edit().remove(PREF_BLOB).apply();
    }

    private static JSONObject emptyQuietly() {
        try {
            return SecureKeyPayload.empty();
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }
}
