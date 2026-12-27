package io.github.jpripamonti.blackpawn;

import android.content.Context;
import android.util.AtomicFile;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * A copy of the page's web storage in a file of its own. It is the only thing Android's backup takes (res/xml), so the
 * progress comes back on a new phone or after installing the app again, for whoever has that backup on.
 */
final class ProgressBackup {

    private static final int MAX_BYTES = 20 * 1024 * 1024; // Android's backup takes 25 MB per app

    private final AtomicFile file;

    ProgressBackup(Context context) {
        file = new AtomicFile(new File(context.getFilesDir(), "progress-backup.json"));
    }

    /** `text` is a JSON object: every localStorage key of the page with its string value. */
    synchronized void save(String text) {
        byte[] data = text.getBytes(StandardCharsets.UTF_8);
        if (data.length > MAX_BYTES || !isValid(text)) return;
        FileOutputStream out = null;
        try {
            out = file.startWrite();
            out.write(data);
            file.finishWrite(out);
        } catch (IOException error) {
            file.failWrite(out);
            Log.e("BlackPawn", "the progress backup could not be written", error);
        }
    }

    /** The saved text, or "" when there is none. */
    synchronized String read() {
        try {
            String text = new String(file.readFully(), StandardCharsets.UTF_8);
            return isValid(text) ? text : "";
        } catch (IOException missing) {
            return "";
        }
    }

    private static boolean isValid(String text) {
        try {
            new JSONObject(text);
            return true;
        } catch (JSONException error) {
            return false;
        }
    }
}
