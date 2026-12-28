package io.github.jpripamonti.blackpawn;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebView;
import android.window.SplashScreenView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * The trainer's web view plus what the page cannot do alone on Android. The page's side is android/host.js.
 */
public class MainActivity extends BridgeActivity {

    private final Set<String> reasonsToStayAwake = new HashSet<>();
    private OpeningCover opening; // null once the page is ready

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Phone.class);
        registerPlugin(Feedback.class);
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT));
        // Android would fade its starting screen out and the logo would blink: the same one is already drawn behind it.
        if (Build.VERSION.SDK_INT >= 31) getSplashScreen().setOnExitAnimationListener(SplashScreenView::remove);
        super.onCreate(savedInstanceState);
        if (bridge == null) return; // no web view on this device: Capacitor shows its own notice
        opening = new OpeningCover(this, () -> {
            opening = null;
            colorBarIcons();
        });
        ((ViewGroup) getWindow().getDecorView()).addView(opening); // over everything, bars included
        keepClearOfTheEdges();
        followBack();
    }

    /**
     * The page needs no layout of its own for the status bar, the camera hole, the navigation bar or the keyboard: the web
     * view ends where they start. Behind them go the header's blue and, at the bottom, the page's grey.
     */
    private void keepClearOfTheEdges() {
        View content = findViewById(android.R.id.content);
        Edges edges = new Edges(ContextCompat.getColor(this, R.color.header), ContextCompat.getColor(this, R.color.page));
        content.setBackground(edges);
        ViewCompat.setOnApplyWindowInsetsListener(content, (view, insets) -> {
            int types = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
            Insets bars = insets.getInsets(types);
            Insets keyboard = insets.getInsets(WindowInsetsCompat.Type.ime());
            int bottom = Math.max(bars.bottom, keyboard.bottom);
            view.setPadding(bars.left, bars.top, bars.right, bottom);
            edges.setBottom(bottom);
            // Set to zero, not consumed: otherwise the web view may keep the old ones (crbug.com/461332423).
            return new WindowInsetsCompat.Builder(insets)
                .setInsets(types, Insets.NONE)
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .build();
        });
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
        content.post(this::colorBarIcons); // after Capacitor's own style, which gives both bars the same one
    }

    /** White over the blue at the top, dark over the grey at the bottom (blue too while the page opens). */
    private void colorBarIcons() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(opening == null);
    }

    /** Back is the page's own (js/ludus.js keeps its history); with nowhere to go back to, the app steps aside. */
    private void followBack() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView page = bridge.getWebView();
                if (page.canGoBack()) page.goBack();
                else moveTaskToBack(true);
            }
        });
    }

    @Override
    public void onConfigurationChanged(Configuration changed) {
        super.onConfigurationChanged(changed);
        if (bridge == null) return;
        colorBarIcons();
        tellPage(String.format(Locale.US, "window.Ludus && Ludus.Settings && Ludus.Settings.setSystemTextScale(%f)", changed.fontScale));
    }

    /** The page can be seen: what covered it goes away. */
    void pageReady(String language) {
        OpeningCover.remember(this, language);
        runOnUiThread(() -> {
            if (opening != null) opening.hide();
        });
    }

    void tellPage(String script) {
        runOnUiThread(() -> bridge.getWebView().evaluateJavascript(script, null));
    }

    /** The screen stays on while anyone needs it: the page preparing positions, or a recording. */
    void keepAwake(String reason, boolean on) {
        runOnUiThread(() -> {
            if (on) reasonsToStayAwake.add(reason);
            else reasonsToStayAwake.remove(reason);
            if (reasonsToStayAwake.isEmpty()) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }
}
