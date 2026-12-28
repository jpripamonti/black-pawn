package io.github.jpripamonti.blackpawn;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** The small things the page asks of the phone (android/host.js): its text size, a backup, the screen on, sharing, saving. */
@CapacitorPlugin(name = "Phone")
public class Phone extends Plugin {

    /** What the page needs at once, without waiting for an answer: it is there before the page starts. */
    private final class Now {

        private final ProgressBackup backup = new ProgressBackup(getContext());

        @JavascriptInterface
        public float textScale() {
            return getContext().getResources().getConfiguration().fontScale;
        }

        @JavascriptInterface
        public String savedProgress() {
            return backup.read();
        }

        @JavascriptInterface
        public void saveProgress(String text) {
            backup.save(text);
        }

        @JavascriptInterface
        public void keepAwake(boolean on) {
            ((MainActivity) getActivity()).keepAwake("page", on);
        }

        @JavascriptInterface
        public void ready(String language) {
            ((MainActivity) getActivity()).pageReady(language);
        }
    }

    // The web view only ever shows the app's own files: a link to anywhere else opens outside.
    @SuppressLint("AddJavascriptInterface")
    @Override
    public void load() {
        WebView page = getBridge().getWebView();
        page.addJavascriptInterface(new Now(), "LudusPhone");
        page.getSettings().setTextZoom(100); // the page enlarges its own text (LUDUS_TEXT_SCALE): once is enough
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        Intent text = new Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_SUBJECT, call.getString("title", ""))
            .putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        getActivity().startActivity(Intent.createChooser(text, null));
        call.resolve();
    }

    /** The system's own screen to choose where the file goes: the phone, Google Drive or another place. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent where = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "black-pawn.json"));
        try {
            startActivityForResult(call, where, "placeChosen");
        } catch (ActivityNotFoundException error) {
            call.reject("nowhere to save");
        }
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri place = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || place == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (out == null) throw new IOException("no stream");
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
        } catch (IOException | SecurityException error) {
            Log.e("BlackPawn", "the file could not be saved", error);
            call.reject("not saved");
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }
}
