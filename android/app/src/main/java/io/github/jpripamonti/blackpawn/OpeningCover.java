package io.github.jpripamonti.blackpawn;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.LocaleList;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import androidx.core.content.ContextCompat;

/**
 * What is seen while the page loads. The logo is where Android's own starting screen has it, so the words just appear
 * under it. The iPhone's is in TrainerViewController.swift.
 */
final class OpeningCover extends FrameLayout {

    private static final String LANGUAGE = "opening.language";
    private static final int LOGO = 160; // dp: the circle of Android's starting screen
    private static final int LONGEST = 12_000; // ms

    private final Runnable gone;
    private final Runnable giveUp = this::hide;
    private boolean hiding;

    OpeningCover(Context context, Runnable gone) {
        super(context);
        this.gone = gone;
        setBackgroundColor(ContextCompat.getColor(context, R.color.header));
        setClickable(true); // touches do not reach the page behind

        GradientDrawable circle = new GradientDrawable();
        circle.setShape(GradientDrawable.OVAL);
        circle.setColor(ContextCompat.getColor(context, R.color.icon_background));
        ImageView logo = new ImageView(context);
        logo.setBackground(circle);
        logo.setClipToOutline(true);
        logo.setImageResource(R.drawable.ic_launcher_foreground);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        // The drawing is 108 units wide, of which a launcher shows the 72 in the middle.
        logo.setPadding(-dp(LOGO / 4), -dp(LOGO / 4), -dp(LOGO / 4), -dp(LOGO / 4));
        addView(logo, new LayoutParams(dp(LOGO), dp(LOGO), Gravity.CENTER));

        TextView words = new TextView(context);
        words.setText(text(context));
        words.setTextColor(Color.WHITE);
        words.setTextSize(17);
        words.setTypeface(Typeface.DEFAULT_BOLD);
        words.setGravity(Gravity.CENTER);
        ProgressBar spinner = new ProgressBar(context);
        spinner.setIndeterminateTintList(ColorStateList.valueOf(Color.WHITE));

        LinearLayout below = new LinearLayout(context);
        below.setOrientation(LinearLayout.VERTICAL);
        below.setGravity(Gravity.CENTER_HORIZONTAL);
        below.addView(words);
        LinearLayout.LayoutParams small = new LinearLayout.LayoutParams(dp(28), dp(28));
        small.topMargin = dp(16);
        below.addView(spinner, small);
        // Its top is 24 dp under the logo: the lower half of the screen, moved down.
        LayoutParams place = new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.TOP);
        addView(below, place);
        addOnLayoutChangeListener((view, l, t, r, b, ol, ot, or, ob) -> below.setTranslationY((b - t) / 2f + dp(LOGO / 2 + 24)));

        // A page that never says it is ready must not stay hidden: it may be showing what went wrong.
        postDelayed(giveUp, LONGEST);
    }

    /** In the language of the page or, before the first time, the first one of the phone's that the page has (js/ludus.js). */
    private static String text(Context context) {
        String chosen = text(preferences(context).getString(LANGUAGE, ""));
        if (chosen != null) return chosen;
        LocaleList phone = context.getResources().getConfiguration().getLocales();
        for (int i = 0; i < phone.size(); i++) {
            String text = text(phone.get(i).getLanguage());
            if (text != null) return text;
        }
        return text("en");
    }

    private static String text(String language) {
        switch (language) {
            case "es": return "Abriendo Black Pawn…";
            case "en": return "Opening Black Pawn…";
            case "pt": return "Abrindo o Black Pawn…";
            case "fr": return "Ouverture de Black Pawn…";
            case "de": return "Black Pawn wird geöffnet …";
            case "it": return "Apertura di Black Pawn…";
            case "ru": return "Black Pawn открывается…";
            default: return null;
        }
    }

    /** The language chosen in the page, for the next time; before the first time, the phone's. */
    static void remember(Context context, String language) {
        preferences(context).edit().putString(LANGUAGE, language).apply();
    }

    void hide() {
        if (hiding) return;
        hiding = true;
        removeCallbacks(giveUp);
        gone.run();
        animate().alpha(0).setDuration(200).withEndAction(() -> {
            if (getParent() != null) ((ViewGroup) getParent()).removeView(this);
        });
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("opening", Context.MODE_PRIVATE);
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }
}
