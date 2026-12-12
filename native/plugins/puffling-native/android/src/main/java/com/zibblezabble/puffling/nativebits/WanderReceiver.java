package com.zibblezabble.puffling.nativebits;

import android.animation.ValueAnimator;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.LinearInterpolator;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.Calendar;

/**
 * The wandering pet: every so often (daytime only, screen on, permission granted) the pet strolls across the
 * screen with a little speech bubble, then leaves. Tapping it opens the game.
 */
public class WanderReceiver extends BroadcastReceiver {
    private static final long WALK_MS = 8000;
    private static boolean walking = false;

    @Override
    public void onReceive(Context c, Intent intent) {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (hour < 8 || hour >= 20) return;                      // quiet hours
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) return;           // nobody is looking
        walk(c.getApplicationContext(), goAsync());
    }

    static void walk(Context c, PendingResult pending) {
        Handler main = new Handler(Looper.getMainLooper());
        main.post(() -> {
            try {
                if (!show(c, () -> { if (pending != null) pending.finish(); }) && pending != null) pending.finish();
            } catch (Exception e) {
                if (pending != null) pending.finish();
            }
        });
    }

    private static boolean show(Context c, Runnable done) {
        if (walking) return false;
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(c)) return false;
        Bitmap strip = PetStore.loadImage(c, "pet_walk.png");
        if (strip == null) return false;
        int n = Math.max(1, strip.getWidth() / Math.max(1, strip.getHeight()));
        DisplayMetrics dm = c.getResources().getDisplayMetrics();
        int size = Math.round(96 * dm.density);
        final Bitmap[] frames = new Bitmap[n];
        int fw = strip.getWidth() / n;
        for (int i = 0; i < n; i++) frames[i] = Bitmap.createScaledBitmap(Bitmap.createBitmap(strip, i * fw, 0, fw, strip.getHeight()), size, size, false);

        LinearLayout box = new LinearLayout(c);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView bubble = new TextView(c);
        bubble.setText(PetStore.line(c));
        bubble.setTextColor(0xFF42263A);
        bubble.setTextSize(13);
        int pad = Math.round(8 * dm.density);
        bubble.setPadding(pad, pad / 2, pad, pad / 2);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFFFFFFFF); bg.setCornerRadius(14 * dm.density); bg.setStroke(Math.round(2 * dm.density), 0xFF42263A);
        bubble.setBackground(bg);
        ImageView pet = new ImageView(c);
        pet.setImageBitmap(frames[0]);
        box.addView(bubble);
        box.addView(pet, new LinearLayout.LayoutParams(size, size));

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = -size * 2;
        lp.y = (int) (dm.heightPixels * (0.45 + Math.random() * 0.25));
        WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return false;
        wm.addView(box, lp);
        walking = true;

        final boolean[] gone = { false };
        Runnable remove = () -> {
            if (gone[0]) return;
            gone[0] = true; walking = false;
            try { wm.removeView(box); } catch (Exception ignored) { }
            done.run();
        };
        box.setOnClickListener((View v) -> {
            try { PetStore.openApp(c).send(); } catch (Exception ignored) { }
            remove.run();
        });
        ValueAnimator a = ValueAnimator.ofInt(-size * 2, dm.widthPixels + size);
        a.setDuration(WALK_MS);
        a.setInterpolator(new LinearInterpolator());
        a.addUpdateListener((ValueAnimator va) -> {
            if (gone[0]) return;
            lp.x = (int) va.getAnimatedValue();
            int f = (int) ((va.getCurrentPlayTime() / 160) % frames.length);
            pet.setImageBitmap(frames[f]);
            try { wm.updateViewLayout(box, lp); } catch (Exception ignored) { }
        });
        a.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator an) { remove.run(); }
        });
        a.start();
        return true;
    }
}
