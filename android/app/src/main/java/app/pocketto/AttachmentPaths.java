package app.pocketto;

import java.io.File;
import java.io.IOException;

/** Canonical-path checks that keep attachment IO inside app-owned folders. */
public final class AttachmentPaths {
    private AttachmentPaths() {}

    public static boolean isInsideDir(File file, File allowedDir) {
        if (file == null || allowedDir == null) return false;
        try {
            String filePath = file.getCanonicalPath();
            String dirPath = allowedDir.getCanonicalPath() + File.separator;
            return filePath.startsWith(dirPath);
        } catch (IOException ex) {
            return false;
        }
    }
}
