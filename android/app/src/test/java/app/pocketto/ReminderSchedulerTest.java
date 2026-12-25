package app.pocketto;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;

public class ReminderSchedulerTest {
    @Test
    public void oneShotAlarmCancelsOnlyTheAlarmIntent() throws Exception {
        String source = readMain("ReminderScheduler.java");
        String onAlarmFired = slice(source, "public static synchronized void onAlarmFired", "static JSONArray advancePastDue");
        String cancelAlarm = slice(source, "static void cancelAlarm", "static void cancelOne");

        assertTrue(onAlarmFired.contains("cancelAlarm(context, row.optInt(\"notifyId\", 0))"));
        assertFalse(onAlarmFired.contains("cancelOne("));
        assertFalse(onAlarmFired.contains("manager.cancel"));
        assertFalse(cancelAlarm.contains("NotificationManager"));
        assertFalse(cancelAlarm.contains("manager.cancel"));
    }

    private static String readMain(String fileName) throws Exception {
        return readFile("src/main/java/app/pocketto/" + fileName);
    }

    private static String readFile(String path) throws Exception {
        try (FileInputStream in = new FileInputStream(path);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }

    private static String slice(String source, String startToken, String endToken) {
        int start = source.indexOf(startToken);
        int end = source.indexOf(endToken, start + startToken.length());
        if (start < 0 || end < 0) throw new AssertionError("Missing " + startToken);
        return source.substring(start, end);
    }
}
