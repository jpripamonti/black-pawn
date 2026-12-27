package io.github.jpripamonti.blackpawn;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;

/** What is seen around the page: one color, and another for the strip at the bottom. */
final class Edges extends Drawable {

    private final Paint around = new Paint();
    private final Paint below = new Paint();
    private int bottom = 0;

    Edges(int aroundColor, int belowColor) {
        around.setColor(aroundColor);
        below.setColor(belowColor);
    }

    void setBottom(int height) {
        bottom = height;
        invalidateSelf();
    }

    @Override
    public void draw(Canvas canvas) {
        Rect all = getBounds();
        canvas.drawRect(all, around);
        canvas.drawRect(all.left, all.bottom - bottom, all.right, all.bottom, below);
    }

    @Override
    public void setAlpha(int alpha) {}

    @Override
    public void setColorFilter(ColorFilter filter) {}

    @Override
    @SuppressWarnings("deprecation")
    public int getOpacity() {
        return PixelFormat.OPAQUE;
    }
}
