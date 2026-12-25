package app.pocketto;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.File;

public class AttachmentPathsTest {
    @Rule
    public TemporaryFolder folder = new TemporaryFolder();

    @Test
    public void acceptsFilesInsideAllowedDirectory() throws Exception {
        File allowed = folder.newFolder("attachments");
        File inside = new File(allowed, "note-photo.jpg");
        assertTrue(inside.createNewFile());
        assertTrue(AttachmentPaths.isInsideDir(inside, allowed));
    }

    @Test
    public void rejectsPathTraversalOutsideAllowedDirectory() throws Exception {
        File allowed = folder.newFolder("attachments");
        File outside = folder.newFile("secret.txt");
        File traversal = new File(allowed, "../secret.txt");
        assertFalse(AttachmentPaths.isInsideDir(outside, allowed));
        assertFalse(AttachmentPaths.isInsideDir(traversal, allowed));
        assertFalse(AttachmentPaths.isInsideDir(allowed, allowed));
    }
}
