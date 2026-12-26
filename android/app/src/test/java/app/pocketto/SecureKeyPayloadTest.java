package app.pocketto;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

public class SecureKeyPayloadTest {
    @Test
    public void roundtripsKnownProviderKeys() throws Exception {
        JSONObject input = new JSONObject();
        input.put("xai", "xai-secret");
        input.put("openai", "openai-secret");
        input.put("gemini", "");
        String encoded = SecureKeyPayload.serialize(input);
        JSONObject parsed = SecureKeyPayload.parse(encoded);
        assertEquals("xai-secret", parsed.getString("xai"));
        assertEquals("openai-secret", parsed.getString("openai"));
        assertEquals("", parsed.getString("gemini"));
        assertEquals("", parsed.getString("anthropic"));
        assertEquals("", parsed.getString("custom"));
    }

    @Test
    public void dropsUnknownProvidersAndNonStringValues() throws Exception {
        JSONObject input = new JSONObject();
        input.put("xai", "kept");
        input.put("unknown", "dropped");
        input.put("openai", 12);
        JSONObject parsed = SecureKeyPayload.parse(SecureKeyPayload.serialize(input));
        assertEquals("kept", parsed.getString("xai"));
        assertEquals("", parsed.getString("openai"));
        assertFalse(parsed.has("unknown"));
    }

    @Test
    public void recoversFromCorruptPayloadWithoutThrowing() {
        JSONObject parsed = SecureKeyPayload.parseOrEmpty("{not-json");
        assertEquals("", parsed.optString("xai"));
        assertEquals("", parsed.optString("custom"));
        assertTrue(SecureKeyPayload.isBlank(parsed));
    }

    @Test
    public void rejectsOversizedKeysByTruncating() throws Exception {
        StringBuilder huge = new StringBuilder();
        for (int i = 0; i < 500; i++) huge.append("a");
        JSONObject input = new JSONObject();
        input.put("xai", huge.toString());
        JSONObject parsed = SecureKeyPayload.parse(SecureKeyPayload.serialize(input));
        assertEquals(400, parsed.getString("xai").length());
    }

    @Test
    public void storedBlobRequiresIvAndCiphertext() {
        assertFalse(SecureKeyPayload.isStoredBlobValid(""));
        assertFalse(SecureKeyPayload.isStoredBlobValid("abc"));
        assertTrue(SecureKeyPayload.isStoredBlobValid("AAAAAAAAAAAAAAAA"));
    }
}
