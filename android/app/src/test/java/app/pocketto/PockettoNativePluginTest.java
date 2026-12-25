package app.pocketto;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.File;

public class PockettoNativePluginTest {
    @Rule
    public TemporaryFolder folder = new TemporaryFolder();

    @Test
    public void persistSourceMustStayInsideShareInbox() throws Exception {
        File inbox = folder.newFolder("share-inbox");
        File inside = new File(inbox, "shared.jpg");
        assertTrue(inside.createNewFile());
        File escaped = new File(inbox, "../outside.jpg");
        assertTrue(AttachmentPaths.isInsideDir(inside, inbox));
        assertFalse(AttachmentPaths.isInsideDir(escaped, inbox));
    }

    @Test
    public void openAndDeleteMustStayInsideAttachments() throws Exception {
        File attachments = folder.newFolder("attachments");
        File inside = new File(attachments, "kept.pdf");
        assertTrue(inside.createNewFile());
        File escaped = new File(attachments, "../outside.pdf");
        assertTrue(AttachmentPaths.isInsideDir(inside, attachments));
        assertFalse(AttachmentPaths.isInsideDir(escaped, attachments));
    }
}
