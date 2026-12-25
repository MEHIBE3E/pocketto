package app.pocketto;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;

public class ReminderAlarmReceiverTest {
    @Test
    public void receiverPostsTheNotificationBeforeAdvancingTheReminder() throws Exception {
        String source;
        try (FileInputStream in = new FileInputStream("src/main/java/app/pocketto/ReminderAlarmReceiver.java");
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
            source = out.toString(StandardCharsets.UTF_8.name());
        }
        int notifyAt = source.indexOf("notify(notifyId, builder.build())");
        int firedAt = source.indexOf("ReminderScheduler.onAlarmFired(context, reminderId)");
        assertTrue(notifyAt >= 0);
        assertTrue(firedAt > notifyAt);
        assertFalse(source.contains("cancelOne("));
        assertFalse(source.contains("manager.cancel"));
    }
}
