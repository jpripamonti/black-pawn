package io.github.jpripamonti.blackpawn;

import android.Manifest;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.ImageView;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;

/**
 * Feedback for js/ui/feedback.js: records one message in the app's cache, plays it, takes a picture of the page when the
 * person asks for one, and hands it all to their own email app (or to the share sheet when there is none). Nothing is sent
 * without the person pressing Send there. Everything runs on the main thread.
 */
@CapacitorPlugin(name = "Feedback", permissions = @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }))
public class Feedback extends Plugin {

    private static final String LOG = "BlackPawn";
    private static final String CHOSEN = "io.github.jpripamonti.blackpawn.APP_CHOSEN";
    private static final long KEEP_SENT_MS = 2L * 24 * 60 * 60 * 1000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private File audio;
    private File picture;
    private File outbox;
    private MediaRecorder recorder;
    private MediaPlayer player;
    private Object focus;
    private ImageView cover;
    private boolean chosen;
    private BroadcastReceiver choice;

    @Override
    public void load() {
        audio = new File(getContext().getCacheDir(), "black-pawn.m4a");
        picture = new File(getContext().getCacheDir(), "black-pawn.jpg");
        outbox = new File(getContext().getCacheDir(), "outbox");
        emptyOutbox();
        choice = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                chosen = true;
            }
        };
        ContextCompat.registerReceiver(getContext(), choice, new IntentFilter(CHOSEN), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnStop() {
        mustEnd();
        if (player != null) played();
    }

    @Override
    protected void handleOnDestroy() {
        finish();
        stopPlayer();
        getContext().unregisterReceiver(choice);
    }

    @PluginMethod
    public void status(PluginCall call) {
        String maker = Build.MANUFACTURER;
        String model = Build.MODEL.toLowerCase().startsWith(maker.toLowerCase()) ? Build.MODEL : maker + " " + Build.MODEL;
        call.resolve(new JSObject()
            .put("mail", !mailScreens(new Intent(Intent.ACTION_SEND_MULTIPLE).setType("*/*")).isEmpty())
            .put("version", BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + "), Android " + Build.VERSION.RELEASE)
            .put("model", model));
    }

    @PluginMethod
    public void settings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    // ---------- Recording ----------

    @PluginMethod
    public void record(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) main.post(() -> start(call));
        else requestPermissionForAlias("microphone", call, "microphoneAnswered");
    }

    @PermissionCallback
    private void microphoneAnswered(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) main.post(() -> start(call));
        else call.resolve(new JSObject().put("error", "denied"));
    }

    private void start(PluginCall call) {
        finish();
        stopPlayer();
        MediaRecorder next = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(getContext()) : new MediaRecorder();
        try {
            if (!holdSound(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)) throw new IOException("another app holds the sound");
            // Speech: about a quarter of a megabyte a minute.
            next.setAudioSource(MediaRecorder.AudioSource.MIC);
            next.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            next.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            next.setAudioSamplingRate(22050);
            next.setAudioChannels(1);
            next.setAudioEncodingBitRate(32000);
            next.setMaxDuration((int) (call.getDouble("seconds", 300.0) * 1000));
            next.setOutputFile(audio.getPath());
            next.setOnInfoListener((which, what, extra) -> {
                if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) mustEnd();
            });
            next.setOnErrorListener((which, what, extra) -> mustEnd());
            next.prepare();
            next.start();
        } catch (IOException | RuntimeException error) {
            Log.e(LOG, "the message could not be recorded", error);
            next.release();
            releaseSound();
            call.resolve(new JSObject().put("error", "failed"));
            return;
        }
        recorder = next;
        ((MainActivity) getActivity()).keepAwake("recording", true); // a locked phone would end the recording
        call.resolve();
    }

    /** Ends the recording, if there is one, and returns the length of the file. */
    private double finish() {
        if (recorder == null) return 0;
        MediaRecorder ending = recorder;
        recorder = null;
        try {
            ending.stop();
        } catch (RuntimeException nothingRecorded) {
            audio.delete();
        }
        ending.release();
        ((MainActivity) getActivity()).keepAwake("recording", false);
        releaseSound();
        return length();
    }

    private double length() {
        if (!audio.exists()) return 0;
        MediaMetadataRetriever file = new MediaMetadataRetriever();
        try {
            file.setDataSource(audio.getPath());
            String ms = file.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            return ms == null ? 0 : Long.parseLong(ms) / 1000.0;
        } catch (RuntimeException unreadable) {
            return 0;
        } finally {
            try {
                file.release();
            } catch (IOException ignored) {
                // Nothing left to free.
            }
        }
    }

    /** The page did not ask for the end: it is told. */
    private void mustEnd() {
        if (recorder == null) return;
        tellPage(new JSObject().put("type", "recorded").put("seconds", finish()));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> call.resolve(new JSObject().put("seconds", finish())));
    }

    @PluginMethod
    public void discard(PluginCall call) {
        main.post(() -> {
            finish();
            stopPlayer();
            audio.delete();
            call.resolve();
        });
    }

    // ---------- Listening ----------

    @PluginMethod
    public void play(PluginCall call) {
        main.post(() -> {
            stopPlayer();
            MediaPlayer next = new MediaPlayer();
            try {
                if (recorder != null) throw new IOException("recording");
                next.setAudioAttributes(sound());
                next.setDataSource(audio.getPath());
                next.setOnCompletionListener((which) -> played());
                next.prepare();
                holdSound(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
                next.start();
                player = next;
                call.resolve();
            } catch (IOException | RuntimeException error) {
                next.release();
                call.resolve(new JSObject().put("error", "failed"));
            }
        });
    }

    @PluginMethod
    public void stopPlaying(PluginCall call) {
        main.post(() -> {
            stopPlayer();
            call.resolve();
        });
    }

    private void stopPlayer() {
        if (player == null) return;
        player.release();
        player = null;
        releaseSound();
    }

    private void played() {
        stopPlayer();
        tellPage(new JSObject().put("type", "played"));
    }

    private static AudioAttributes sound() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }

    private AudioManager audioManager() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    /** Music stops meanwhile; a phone call takes the sound back, and what was under way ends. */
    @SuppressWarnings("deprecation")
    private boolean holdSound(int kind) {
        AudioManager.OnAudioFocusChangeListener lost = (change) -> {
            if (change != AudioManager.AUDIOFOCUS_LOSS && change != AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) return;
            mustEnd();
            if (player != null) played();
        };
        int answer;
        if (Build.VERSION.SDK_INT >= 26) {
            AudioFocusRequest request = new AudioFocusRequest.Builder(kind).setAudioAttributes(sound()).setOnAudioFocusChangeListener(lost, main).build();
            focus = request;
            answer = audioManager().requestAudioFocus(request);
        } else {
            focus = lost;
            answer = audioManager().requestAudioFocus(lost, AudioManager.STREAM_MUSIC, kind);
        }
        return answer == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    @SuppressWarnings("deprecation")
    private void releaseSound() {
        if (focus == null) return;
        if (Build.VERSION.SDK_INT >= 26) audioManager().abandonAudioFocusRequest((AudioFocusRequest) focus);
        else audioManager().abandonAudioFocus((AudioManager.OnAudioFocusChangeListener) focus);
        focus = null;
    }

    // ---------- The picture ----------

    /** Only the page, as it is on the screen: neither the still over it nor anything of the system. */
    private Bitmap drawPage() {
        WebView page = getBridge().getWebView();
        Bitmap still = Bitmap.createBitmap(page.getWidth(), page.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(still);
        canvas.translate(-page.getScrollX(), -page.getScrollY());
        page.draw(canvas);
        return still;
    }

    /** A still over the page, while the page puts its sheet aside. It never stays: the page may fail to ask. */
    @PluginMethod
    public void freeze(PluginCall call) {
        main.post(() -> {
            uncover();
            try {
                ImageView still = new ImageView(getContext());
                still.setImageBitmap(drawPage());
                ((ViewGroup) getBridge().getWebView().getParent()).addView(still, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                cover = still;
                main.postDelayed(() -> { if (cover == still) uncover(); }, 3000);
            } catch (RuntimeException | OutOfMemoryError error) {
                Log.e(LOG, "the page could not be covered", error);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void unfreeze(PluginCall call) {
        main.post(() -> {
            uncover();
            call.resolve();
        });
    }

    private void uncover() {
        if (cover == null) return;
        ((ViewGroup) cover.getParent()).removeView(cover);
        cover = null;
    }

    @PluginMethod
    public void takePicture(PluginCall call) {
        main.post(() -> {
            try {
                Bitmap page = drawPage();
                // Two pixels per page pixel are enough to read it, and keep the email light.
                float scale = Math.min(1, 2 / getContext().getResources().getDisplayMetrics().density);
                Bitmap small = scale == 1 ? page : Bitmap.createScaledBitmap(page, Math.round(page.getWidth() * scale), Math.round(page.getHeight() * scale), true);
                ByteArrayOutputStream jpeg = new ByteArrayOutputStream();
                if (!small.compress(Bitmap.CompressFormat.JPEG, 80, jpeg)) throw new IOException("not compressed");
                try (FileOutputStream out = new FileOutputStream(picture)) {
                    jpeg.writeTo(out);
                }
                call.resolve(new JSObject().put("picture", "data:image/jpeg;base64," + Base64.encodeToString(jpeg.toByteArray(), Base64.NO_WRAP)));
            } catch (IOException | RuntimeException | OutOfMemoryError error) {
                Log.e(LOG, "the picture of the screen could not be taken", error);
                call.resolve(new JSObject().put("error", "failed"));
            }
        });
    }

    @PluginMethod
    public void removePicture(PluginCall call) {
        main.post(() -> {
            picture.delete();
            call.resolve();
        });
    }

    // ---------- Sending ----------

    /** Of the screens that take this message, the ones that write to an email address. */
    private Set<ComponentName> mailScreens(Intent message) {
        Set<ComponentName> screens = screensFor(message);
        screens.retainAll(screensFor(new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))));
        return screens;
    }

    private Set<ComponentName> screensFor(Intent intent) {
        Set<ComponentName> screens = new HashSet<>();
        for (ResolveInfo found : getContext().getPackageManager().queryIntentActivities(intent, 0)) {
            screens.add(new ComponentName(found.activityInfo.packageName, found.activityInfo.name));
        }
        return screens;
    }

    @PluginMethod
    public void send(PluginCall call) {
        main.post(() -> hand(call, true));
    }

    @PluginMethod
    public void share(PluginCall call) {
        main.post(() -> {
            // Not every app takes the recipient: the address is there to paste.
            ClipboardManager clipboard = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            clipboard.setPrimaryClip(ClipData.newPlainText(null, call.getString("to", "")));
            hand(call, false);
        });
    }

    private void hand(PluginCall call, boolean onlyMail) {
        try {
            ArrayList<Uri> files = new ArrayList<>();
            File folder = new File(outbox, String.valueOf(System.currentTimeMillis()));
            if (call.getBoolean("audio", false)) files.add(copyOut(audio, folder));
            if (call.getBoolean("picture", false)) files.add(copyOut(picture, folder));

            Intent mail = new Intent(files.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND)
                .setType(files.isEmpty() ? "text/plain" : files.size() > 1 ? "*/*" : call.getBoolean("audio", false) ? "audio/mp4" : "image/jpeg")
                .putExtra(Intent.EXTRA_EMAIL, new String[] { call.getString("to", "") })
                .putExtra(Intent.EXTRA_SUBJECT, call.getString("subject", ""))
                .putExtra(Intent.EXTRA_TEXT, call.getString("body", ""));
            if (files.size() > 1) mail.putParcelableArrayListExtra(Intent.EXTRA_STREAM, files);
            if (files.size() == 1) mail.putExtra(Intent.EXTRA_STREAM, files.get(0));
            if (!files.isEmpty()) {
                ClipData readable = ClipData.newRawUri(null, files.get(0));
                for (Uri file : files.subList(1, files.size())) readable.addItem(new ClipData.Item(file));
                mail.setClipData(readable);
                mail.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }

            Set<ComponentName> mailScreens = onlyMail ? mailScreens(mail) : new HashSet<>();
            if (onlyMail && mailScreens.isEmpty()) throw new IOException("no email app takes it");
            chosen = mailScreens.size() == 1;
            if (chosen) {
                startActivityForResult(call, mail.setComponent(mailScreens.iterator().next()), "handed");
                return;
            }
            Intent heard = new Intent(CHOSEN).setPackage(getContext().getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent tell = PendingIntent.getBroadcast(getContext(), 0, heard, flags);
            Intent chooser = Intent.createChooser(mail, null, tell.getIntentSender());
            if (onlyMail) {
                Set<ComponentName> others = screensFor(mail);
                others.removeAll(mailScreens);
                chooser.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, others.toArray(new ComponentName[0]));
            }
            startActivityForResult(call, chooser, "handed");
        } catch (IOException | RuntimeException error) {
            Log.e(LOG, "the message could not be handed over", error);
            call.resolve(new JSObject().put("result", "failed"));
        }
    }

    /** Back from the other app. Android does not say whether the email was sent: only whether an app took it. */
    @ActivityCallback
    private void handed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        call.resolve(new JSObject().put("result", chosen ? "shared" : "cancelled"));
    }

    /** The email app may read the file later, when the person has already recorded another one or removed it. */
    private Uri copyOut(File file, File folder) throws IOException {
        folder.mkdirs();
        File copy = new File(folder, file.getName());
        try (FileInputStream in = new FileInputStream(file); FileOutputStream out = new FileOutputStream(copy)) {
            byte[] some = new byte[64 * 1024];
            for (int size = in.read(some); size > 0; size = in.read(some)) out.write(some, 0, size);
        }
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".files", copy);
    }

    private void emptyOutbox() {
        File[] folders = outbox.listFiles();
        if (folders == null) return;
        for (File folder : folders) {
            if (System.currentTimeMillis() - folder.lastModified() < KEEP_SENT_MS) continue;
            File[] files = folder.listFiles();
            for (File file : files == null ? new File[0] : files) file.delete();
            folder.delete();
        }
    }

    private void tellPage(JSObject event) {
        ((MainActivity) getActivity()).tellPage("window.LudusNative && LudusNative.feedback && LudusNative.feedback.emit(" + event + ")");
    }
}
