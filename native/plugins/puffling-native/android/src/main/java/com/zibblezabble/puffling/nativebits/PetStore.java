package com.zibblezabble.puffling.nativebits;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;

/** Small shared store for the widget and the wandering pet: the active pet's name, mood times and pictures. */
final class PetStore {
    static final String PREFS = "puffling_native";
    private PetStore() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static void saveImage(Context c, String name, String b64) {
        if (b64 == null || b64.isEmpty()) return;
        try (FileOutputStream out = new FileOutputStream(new File(c.getFilesDir(), name))) {
            out.write(Base64.decode(b64, Base64.DEFAULT));
        } catch (Exception ignored) { }
    }

    static Bitmap loadImage(Context c, String name) {
        File f = new File(c.getFilesDir(), name);
        return f.exists() ? BitmapFactory.decodeFile(f.getAbsolutePath()) : null;
    }

    /** Pixel art scaled up without blurring. */
    static Bitmap crisp(Bitmap src, int size) {
        return src == null ? null : Bitmap.createScaledBitmap(src, size, size * src.getHeight() / Math.max(1, src.getWidth()), false);
    }

    /** What the pet would say right now, worked out from the times the game predicted. */
    static String line(Context c) {
        SharedPreferences p = prefs(c);
        long now = System.currentTimeMillis();
        long hungry = p.getLong("hungryAt", 0), bored = p.getLong("boredAt", 0);
        if (hungry > 0 && now >= hungry) return "I'm hungry! 🍎";
        if (bored > 0 && now >= bored) return "Come play with me! 🎾";
        String saved = p.getString("line", "");
        return saved.isEmpty() ? "Hi! 👋" : saved;
    }

    static PendingIntent openApp(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i == null) i = new Intent();
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        return PendingIntent.getActivity(c, 7, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent wanderIntent(Context c) {
        Intent i = new Intent(c, WanderReceiver.class);
        return PendingIntent.getBroadcast(c, 8, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Wake the wandering pet every so often (inexact, so it's kind to the battery). */
    static void scheduleWander(Context c) {
        SharedPreferences p = prefs(c);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        am.cancel(wanderIntent(c));
        if (!p.getBoolean("wander", false)) return;
        long every = Math.max(15, p.getInt("wanderMinutes", 60)) * 60_000L;
        am.setInexactRepeating(AlarmManager.RTC, System.currentTimeMillis() + every, every, wanderIntent(c));
    }
}
